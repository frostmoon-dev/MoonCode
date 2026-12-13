/**
 * Native Claude Coding Agent runtime for MoonCode.
 *
 * Runs an Anthropic Messages tool-use loop against MoonCode's live workspace
 * (list_files, read_file, search_files, get_problems, propose_edit, create_file)
 * so Claude can inspect code, read TypeScript errors, and propose exact diffs
 * that the user reviews and applies with one click.
 */

export const CLAUDE_MODELS = [
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { id: 'claude-opus-4-6', label: 'Claude Opus 4.6' },
  { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
] as const;

export type ClaudeModelId = (typeof CLAUDE_MODELS)[number]['id'];

export interface ProposedEdit {
  id: string;
  path: string;
  explanation: string;
  original: string;
  proposed: string;
  isNewFile: boolean;
  addedLines: number;
  removedLines: number;
  status: 'pending' | 'applied' | 'dismissed';
}

export interface ToolTrace {
  id: string;
  name: string;
  summary: string;
  ok: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  traces?: ToolTrace[];
  edits?: ProposedEdit[];
  error?: string;
}

export interface WorkspaceToolHost {
  workspaceName: string;
  activePath: string | null;
  listFiles: (dir?: string) => string[];
  readFile: (path: string) => Promise<string | undefined>;
  searchFiles: (query: string) => Promise<{ path: string; line: number; text: string }[]>;
  getProblems: () => { path: string; severity: string; line: number; message: string }[];
}

interface TextBlock {
  type: 'text';
  text: string;
}

interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

interface ApiMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

interface MessagesResponse {
  content?: ContentBlock[];
  stop_reason?: string;
  error?: { message?: string };
}

/** Counts changed lines cleanly for concise +N / -M badges on edit proposals. */
export function countLineDiff(before: string, after: string): { added: number; removed: number } {
  const a = before ? before.split('\n') : [];
  const b = after ? after.split('\n') : [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  return {
    removed: Math.max(0, endA - start + 1),
    added: Math.max(0, endB - start + 1),
  };
}

/** Deterministic exact-match search & replace used by Claude's propose_edit tool. */
export function applySearchReplace(
  content: string,
  search: string,
  replace: string,
): { ok: true; next: string } | { ok: false; error: string } {
  if (!search) return { ok: false, error: 'search text cannot be empty.' };
  const first = content.indexOf(search);
  if (first === -1) return { ok: false, error: 'Could not find the exact search snippet in the file.' };
  const second = content.indexOf(search, first + search.length);
  if (second !== -1) {
    return { ok: false, error: 'The search snippet matched multiple places. Include more surrounding lines so it is unique.' };
  }
  return { ok: true, next: content.slice(0, first) + replace + content.slice(first + search.length) };
}

const TOOLS = [
  {
    name: 'list_files',
    description: 'List files in the current MoonCode workspace, optionally filtered to a subdirectory prefix.',
    input_schema: {
      type: 'object',
      properties: {
        dir: { type: 'string', description: 'Optional directory prefix, e.g. "src/components".' },
      },
    },
  },
  {
    name: 'read_file',
    description: 'Read a file from the workspace with 1-indexed line numbers.',
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Workspace-relative file path.' },
        start_line: { type: 'integer', description: 'Optional 1-based start line.' },
        end_line: { type: 'integer', description: 'Optional 1-based end line (max 400 lines per call).' },
      },
      required: ['path'],
    },
  },
  {
    name: 'search_files',
    description: 'Case-insensitive text search across workspace files. Returns up to 40 matching lines.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text to search for.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_problems',
    description: 'List current TypeScript/CSS/JSON diagnostics (errors and warnings) from the editor.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'propose_edit',
    description:
      'Propose a targeted edit to an existing file using an exact, unique search block and its replacement. The user reviews the diff and clicks Apply.',
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Workspace-relative file path.' },
        search: { type: 'string', description: 'Exact existing lines to match uniquely in the file.' },
        replace: { type: 'string', description: 'Replacement lines.' },
        explanation: { type: 'string', description: 'Short 1-sentence reason for the edit.' },
      },
      required: ['path', 'search', 'replace', 'explanation'],
    },
  },
  {
    name: 'create_file',
    description: 'Propose creating a new file in the workspace. The user reviews and clicks Apply.',
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'New workspace-relative file path.' },
        content: { type: 'string', description: 'Complete file contents.' },
        explanation: { type: 'string', description: 'Short 1-sentence description of the new file.' },
      },
      required: ['path', 'content', 'explanation'],
    },
  },
];

function formatNumbered(text: string, startLine?: number, endLine?: number): string {
  const lines = text.split('\n');
  const start = Math.max(1, startLine ?? 1);
  const end = Math.min(lines.length, endLine ?? start + 399);
  const body = lines
    .slice(start - 1, end)
    .map((line, i) => `${start + i}: ${line}`)
    .join('\n');
  const suffix = end < lines.length ? `\n… (${lines.length - end} more lines)` : '';
  return body + suffix;
}

async function callAnthropic(
  payload: Record<string, unknown>,
  apiKey: string,
  signal?: AbortSignal,
): Promise<MessagesResponse> {
  // Prefer MoonCode's same-origin proxy (/api/claude); fall back to Anthropic direct browser header in static previews.
  const endpoints: { url: string; headers: Record<string, string> }[] = [
    {
      url: '/api/claude',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
    },
    {
      url: 'https://api.anthropic.com/v1/messages',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
    },
  ];

  let lastError = 'Could not reach Claude.';
  for (let i = 0; i < endpoints.length; i++) {
    const ep = endpoints[i];
    try {
      const res = await fetch(ep.url, {
        method: 'POST',
        headers: ep.headers,
        body: JSON.stringify(payload),
        signal,
      });
      // If /api/claude is not mounted (e.g. static vite preview returns 404/405), fall back to direct API.
      if (i === 0 && (res.status === 404 || res.status === 405)) continue;
      const data = (await res.json().catch(() => ({}))) as MessagesResponse;
      if (!res.ok) {
        throw new Error(data.error?.message || `Anthropic API error (${res.status}).`);
      }
      return data;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') throw err;
      lastError = err instanceof Error ? err.message : String(err);
      // Only fall back when the proxy route itself is unreachable, not on API key / rate-limit errors.
      if (i === 0 && !/404|405|Failed to fetch|NetworkError/i.test(lastError)) throw err;
    }
  }
  throw new Error(lastError);
}

export async function runClaudeTurn(opts: {
  apiKey: string;
  model: ClaudeModelId;
  history: ChatMessage[];
  prompt: string;
  includeActiveFile: boolean;
  host: WorkspaceToolHost;
  signal?: AbortSignal;
  onTrace?: (trace: ToolTrace) => void;
  onEdit?: (edit: ProposedEdit) => void;
}): Promise<{ text: string; traces: ToolTrace[]; edits: ProposedEdit[] }> {
  const { apiKey, model, history, prompt, includeActiveFile, host, signal, onTrace, onEdit } = opts;

  const files = host.listFiles();
  const problems = host.getProblems();
  let activeContext = '';
  if (includeActiveFile && host.activePath) {
    const content = await host.readFile(host.activePath);
    if (content !== undefined) {
      activeContext = `\n\nActive file (${host.activePath}):\n\`\`\`\n${formatNumbered(content, 1, 250)}\n\`\`\``;
    }
  }

  const system = [
    `You are Claude inside MoonCode, a browser code editor. Workspace: "${host.workspaceName}" (${files.length} files, ${problems.length} editor problems).`,
    'Be concise and direct. Inspect real files with tools before editing. Always use propose_edit or create_file to suggest code changes so the user can review and apply them in the diff viewer. Never invent file paths or APIs.',
    files.length <= 80 ? `Workspace files:\n${files.join('\n')}` : `Top files:\n${files.slice(0, 60).join('\n')}\n… (${files.length - 60} more)`,
  ].join('\n\n');

  const messages: ApiMessage[] = history
    .filter((m) => !m.error && m.text.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.text }));
  messages.push({ role: 'user', content: prompt + activeContext });

  const traces: ToolTrace[] = [];
  const edits: ProposedEdit[] = [];
  const pendingDrafts = new Map<string, string>();
  const finalTexts: string[] = [];

  for (let step = 0; step < 8; step++) {
    const res = await callAnthropic(
      {
        model,
        max_tokens: 4096,
        system,
        tools: TOOLS,
        messages,
      },
      apiKey,
      signal,
    );

    const blocks = res.content ?? [];
    for (const b of blocks) {
      if (b.type === 'text' && b.text.trim()) finalTexts.push(b.text.trim());
    }

    const toolUses = blocks.filter((b): b is ToolUseBlock => b.type === 'tool_use');
    if (toolUses.length === 0 || res.stop_reason !== 'tool_use') break;

    messages.push({ role: 'assistant', content: blocks });
    const results: ToolResultBlock[] = [];

    for (const tu of toolUses) {
      let output = '';
      let isError = false;
      let summary = tu.name;

      try {
        if (tu.name === 'list_files') {
          const dir = typeof tu.input.dir === 'string' ? tu.input.dir.replace(/^\/+|\/+$/g, '') : '';
          const matched = host.listFiles(dir);
          summary = dir ? `Listed ${dir} (${matched.length})` : `Listed workspace (${matched.length} files)`;
          output = matched.slice(0, 200).join('\n') || '(empty)';
        } else if (tu.name === 'read_file') {
          const p = String(tu.input.path ?? '').replace(/^\/+/, '');
          const text = pendingDrafts.get(p) ?? (await host.readFile(p));
          if (text === undefined) {
            isError = true;
            summary = `Missing ${p}`;
            output = `File not found: ${p}`;
          } else {
            const start = typeof tu.input.start_line === 'number' ? tu.input.start_line : undefined;
            const end = typeof tu.input.end_line === 'number' ? tu.input.end_line : undefined;
            summary = `Read ${p}`;
            output = formatNumbered(text, start, end);
          }
        } else if (tu.name === 'search_files') {
          const q = String(tu.input.query ?? '');
          const hits = await host.searchFiles(q);
          summary = `Searched "${q}" (${hits.length})`;
          output = hits.length
            ? hits.slice(0, 40).map((h) => `${h.path}:${h.line}: ${h.text}`).join('\n')
            : 'No matches.';
        } else if (tu.name === 'get_problems') {
          const probs = host.getProblems();
          summary = `Checked problems (${probs.length})`;
          output = probs.length
            ? probs.slice(0, 40).map((p) => `${p.path}:${p.line} [${p.severity}] ${p.message}`).join('\n')
            : 'No editor problems.';
        } else if (tu.name === 'propose_edit') {
          const p = String(tu.input.path ?? '').replace(/^\/+/, '');
          const search = String(tu.input.search ?? '');
          const replace = String(tu.input.replace ?? '');
          const explanation = String(tu.input.explanation ?? 'Proposed change');
          const current = pendingDrafts.get(p) ?? (await host.readFile(p));
          if (current === undefined) {
            isError = true;
            summary = `Edit failed (${p})`;
            output = `File not found: ${p}`;
          } else {
            const applied = applySearchReplace(current, search, replace);
            if (!applied.ok) {
              isError = true;
              summary = `Edit mismatch (${p})`;
              output = applied.error;
            } else {
              pendingDrafts.set(p, applied.next);
              const { added, removed } = countLineDiff(current, applied.next);
              const edit: ProposedEdit = {
                id: `${Date.now()}-${edits.length}`,
                path: p,
                explanation,
                original: current,
                proposed: applied.next,
                isNewFile: false,
                addedLines: added,
                removedLines: removed,
                status: 'pending',
              };
              edits.push(edit);
              onEdit?.(edit);
              summary = `Proposed edit to ${p} (+${added} −${removed})`;
              output = `Edit staged for user review (+${added} / -${removed} lines).`;
            }
          }
        } else if (tu.name === 'create_file') {
          const p = String(tu.input.path ?? '').replace(/^\/+/, '');
          const content = String(tu.input.content ?? '');
          const explanation = String(tu.input.explanation ?? 'New file');
          pendingDrafts.set(p, content);
          const { added } = countLineDiff('', content);
          const edit: ProposedEdit = {
            id: `${Date.now()}-${edits.length}`,
            path: p,
            explanation,
            original: '',
            proposed: content,
            isNewFile: true,
            addedLines: added,
            removedLines: 0,
            status: 'pending',
          };
          edits.push(edit);
          onEdit?.(edit);
          summary = `Proposed new file ${p} (+${added})`;
          output = `New file staged for user review (${added} lines).`;
        } else {
          isError = true;
          output = `Unknown tool: ${tu.name}`;
        }
      } catch (err) {
        isError = true;
        output = err instanceof Error ? err.message : String(err);
      }

      const trace: ToolTrace = { id: tu.id, name: tu.name, summary, ok: !isError };
      traces.push(trace);
      onTrace?.(trace);
      results.push({ type: 'tool_result', tool_use_id: tu.id, content: output, is_error: isError });
    }

    messages.push({ role: 'user', content: results });
  }

  return {
    text: finalTexts.join('\n\n') || (edits.length ? 'Prepared edits for your review below.' : 'Done.'),
    traces,
    edits,
  };
}
