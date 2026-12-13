import {
  Check,
  ExternalLink,
  FileCode2,
  GitCompareArrows,
  KeyRound,
  SendHorizontal,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import {
  CLAUDE_MODELS,
  runClaudeTurn,
  type ChatMessage,
  type ClaudeModelId,
  type ProposedEdit,
  type ToolTrace,
  type WorkspaceToolHost,
} from '../../ai/claude';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import { IconButton } from '../ui/IconButton';

/** Lightweight, XSS-safe renderer for inline `code` and **bold** in Claude responses. */
function renderInline(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="rounded-[var(--r-xs)] bg-surface px-1 py-0.5 font-[family-name:var(--mono)] text-[length:var(--t-xs)] text-ink">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const KEY_STORAGE = 'mooncode:anthropic-key';
const MODEL_STORAGE = 'mooncode:claude-model';

function readStored(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeStored(key: string, val: string) {
  try {
    if (val) localStorage.setItem(key, val);
    else localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

function buildHost(): WorkspaceToolHost {
  const st = useStore.getState;
  return {
    workspaceName: st().workspace?.name ?? 'Workspace',
    activePath: st().activeTab()?.path ?? null,
    listFiles(dir?: string) {
      const prefix = dir ? `${dir}/` : '';
      return Object.values(st().entries)
        .filter((n) => n.kind === 'file' && (!prefix || n.path.startsWith(prefix)))
        .map((n) => n.path)
        .sort();
    },
    async readFile(path: string) {
      return await st().ensureLoaded(path);
    },
    async searchFiles(query: string) {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const hits: { path: string; line: number; text: string }[] = [];
      const files = Object.values(st().entries).filter((n) => n.kind === 'file');
      for (const f of files) {
        if (hits.length >= 40) break;
        const text = f.content ?? (await st().ensureLoaded(f.path));
        if (!text) continue;
        const lines = text.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].toLowerCase().includes(q)) {
            hits.push({ path: f.path, line: i + 1, text: lines[i].trim().slice(0, 140) });
            if (hits.length >= 40) break;
          }
        }
      }
      return hits;
    },
    getProblems() {
      return st().problems.map((p) => ({
        path: p.path,
        severity: p.severity,
        line: p.line,
        message: p.message,
      }));
    },
  };
}

export function ClaudeView() {
  const activePath = useStore((s) => s.activeTab()?.path ?? null);
  const problemCount = useStore((s) => s.problems.filter((p) => p.severity === 'error').length);
  const st = useStore.getState;

  const [apiKey, setApiKey] = useState(() => readStored(KEY_STORAGE));
  const [keyDraft, setKeyDraft] = useState(() => readStored(KEY_STORAGE));
  const [rememberKey, setRememberKey] = useState(() => !!readStored(KEY_STORAGE));
  const [editingKey, setEditingKey] = useState(() => !readStored(KEY_STORAGE));
  const [model, setModel] = useState<ClaudeModelId>(() => {
    const saved = readStored(MODEL_STORAGE);
    return CLAUDE_MODELS.some((m) => m.id === saved) ? (saved as ClaudeModelId) : CLAUDE_MODELS[0].id;
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [includeActive, setIncludeActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [liveTraces, setLiveTraces] = useState<ToolTrace[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const keyId = useId();
  const modelId = useId();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, liveTraces.length, busy]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const saveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    if (!cleaned) return;
    setApiKey(cleaned);
    writeStored(KEY_STORAGE, rememberKey ? cleaned : '');
    setEditingKey(false);
  };

  const clearKey = () => {
    setApiKey('');
    setKeyDraft('');
    writeStored(KEY_STORAGE, '');
    setEditingKey(true);
  };

  const updateEditStatus = (msgId: string, editId: string, status: ProposedEdit['status']) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId || !m.edits
          ? m
          : { ...m, edits: m.edits.map((ed) => (ed.id === editId ? { ...ed, status } : ed)) },
      ),
    );
  };

  const applyEdit = async (msgId: string, edit: ProposedEdit, openDiff: boolean) => {
    if (edit.isNewFile && !st().entries[edit.path]) {
      const parent = dirname(edit.path);
      const name = basename(edit.path);
      const created = await st().createEntry(parent, name, 'file');
      if (!created) return;
    } else {
      await st().ensureLoaded(edit.path);
    }
    st().setContent(edit.path, edit.proposed);
    updateEditStatus(msgId, edit.id, 'applied');
    await st().openFile(edit.path, openDiff ? { kind: 'diff' } : undefined);
    st().toast('success', `Applied edit to ${basename(edit.path)}`, openDiff ? 'Review in diff view and press Ctrl+S to save.' : 'Press Ctrl+S to save.');
  };

  const undoEdit = (msgId: string, edit: ProposedEdit) => {
    if (!st().entries[edit.path]) return;
    st().setContent(edit.path, edit.original);
    updateEditStatus(msgId, edit.id, 'pending');
    st().toast('info', `Reverted ${basename(edit.path)}`);
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || busy) return;
    if (!apiKey) {
      setEditingKey(true);
      return;
    }

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);
    setLiveTraces([]);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const result = await runClaudeTurn({
        apiKey,
        model,
        history: messages,
        prompt: trimmed,
        includeActiveFile: includeActive,
        host: buildHost(),
        signal: ac.signal,
        onTrace: (t) => setLiveTraces((prev) => [...prev, t]),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.text,
          traces: result.traces,
          edits: result.edits,
        },
      ]);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: 'Stopped.' }]);
      } else {
        const msg = err instanceof Error ? err.message : 'Request failed.';
        setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: '', error: msg }]);
      }
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
        setBusy(false);
        setLiveTraces([]);
      }
    }
  };

  const starters = useMemo(() => {
    const list: { label: string; prompt: string }[] = [];
    if (activePath) {
      list.push({ label: `Explain ${basename(activePath)}`, prompt: `Explain what ${activePath} does and point out any bugs or edge cases.` });
    }
    if (problemCount > 0) {
      list.push({ label: `Fix ${problemCount} problem${problemCount === 1 ? '' : 's'}`, prompt: 'Check get_problems and propose fixes for the current editor errors.' });
    }
    list.push({ label: 'Review workspace', prompt: 'Inspect the workspace structure and suggest the highest-impact improvement.' });
    return list;
  }, [activePath, problemCount]);

  if (editingKey) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pt-1 pb-6">
        <form onSubmit={saveKey} className="flex flex-col gap-3 rounded-[var(--r-md)] bg-nm-concave p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-spark" />
            <span className="font-semibold text-ink">Connect Claude</span>
          </div>
          <p className="hint leading-snug">
            Claude reads your workspace files, inspects editor errors, and proposes diffs you apply with one click.
          </p>
          <div className="field">
            <label htmlFor={keyId}>Anthropic API key</label>
            <input
              id={keyId}
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              autoFocus
            />
            <a
              href="https://console.anthropic.com/settings/keys"
              target="_blank"
              rel="noreferrer"
              className="hint inline-flex items-center gap-1 text-accent!"
            >
              Create a key in Anthropic Console <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <div className="field">
            <label htmlFor={modelId}>Model</label>
            <select
              id={modelId}
              value={model}
              onChange={(e) => {
                const next = e.target.value as ClaudeModelId;
                setModel(next);
                writeStored(MODEL_STORAGE, next);
              }}
            >
              {CLAUDE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <label className="check">
            <input type="checkbox" checked={rememberKey} onChange={(e) => setRememberKey(e.target.checked)} />
            <span>Remember key on this device</span>
          </label>
          <div className="flex items-center gap-2 pt-1">
            <button type="submit" className="btn btn-sm btn-primary flex-1" disabled={!keyDraft.trim()}>
              Start chatting
            </button>
            {apiKey && (
              <button type="button" className="btn btn-sm" onClick={() => setEditingKey(false)}>
                Cancel
              </button>
            )}
          </div>
          {apiKey && (
            <button type="button" className="btn btn-sm btn-danger self-start" onClick={clearKey}>
              Remove saved key
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-1 pb-4">
      <div className="flex items-center gap-2">
        <select
          aria-label="Claude model"
          value={model}
          onChange={(e) => {
            const next = e.target.value as ClaudeModelId;
            setModel(next);
            writeStored(MODEL_STORAGE, next);
          }}
          className="min-h-8! flex-1 py-1! text-[length:var(--t-xs)]!"
        >
          {CLAUDE_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <IconButton label="API key settings" onClick={() => setEditingKey(true)}>
          <KeyRound className="h-4 w-4" />
        </IconButton>
        <IconButton
          label="Clear conversation"
          disabled={busy || messages.length === 0}
          onClick={() => setMessages([])}
        >
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-auto pr-1">
        {messages.length === 0 ? (
          <div className="flex flex-col gap-3 py-2">
            <p className="hint leading-snug">Ask Claude to explain, debug, or edit files in this workspace.</p>
            <div className="flex flex-col gap-1.5">
              {starters.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => void sendPrompt(s.prompt)}
                  className="flex min-h-9 w-full items-center gap-2 rounded-[var(--r-sm)] bg-nm-concave px-3 py-2 text-left text-[length:var(--t-sm)] text-ink hover:bg-fill"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-spark" />
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-2 rounded-[var(--r-md)] p-3 text-[length:var(--t-sm)] ${
                  m.role === 'user' ? 'bg-accent-soft text-ink' : 'bg-nm-concave text-narration'
                }`}
              >
                {m.traces && m.traces.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {m.traces.map((t) => (
                      <span
                        key={t.id}
                        className={`rounded-[var(--r-xs)] px-2 py-0.5 text-[length:var(--t-xs)] ${
                          t.ok ? 'bg-surface text-muted' : 'bg-danger/15 text-danger'
                        }`}
                      >
                        {t.summary}
                      </span>
                    ))}
                  </div>
                )}

                {m.error ? (
                  <p role="alert" className="error-text">
                    {m.error}
                  </p>
                ) : (
                  <div className="whitespace-pre-wrap break-words leading-relaxed">
                    {m.role === 'assistant' ? renderInline(m.text) : m.text}
                  </div>
                )}

                {m.edits && m.edits.length > 0 && (
                  <div className="flex flex-col gap-2 pt-1">
                    {m.edits.map((ed) => (
                      <div key={ed.id} className="flex flex-col gap-2 rounded-[var(--r-sm)] bg-surface p-2.5">
                        <div className="flex items-center gap-2">
                          <FileIcon path={ed.path} className="h-4 w-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate font-medium text-ink" title={ed.path}>
                            {ed.path}
                          </span>
                          <span className="num shrink-0 text-[length:var(--t-xs)] text-ok">+{ed.addedLines}</span>
                          {ed.removedLines > 0 && (
                            <span className="num shrink-0 text-[length:var(--t-xs)] text-danger">−{ed.removedLines}</span>
                          )}
                        </div>
                        <p className="text-[length:var(--t-xs)] text-muted">{ed.explanation}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ed.status === 'applied' ? (
                            <>
                              <span className="inline-flex items-center gap-1 text-[length:var(--t-xs)] font-medium text-ok">
                                <Check className="h-3.5 w-3.5" /> Applied
                              </span>
                              <button type="button" className="btn btn-sm ml-auto" onClick={() => undoEdit(m.id, ed)}>
                                <Undo2 className="h-3.5 w-3.5" /> Undo
                              </button>
                            </>
                          ) : ed.status === 'dismissed' ? (
                            <span className="text-[length:var(--t-xs)] text-muted">Dismissed</span>
                          ) : (
                            <>
                              <button type="button" className="btn btn-sm btn-primary" onClick={() => void applyEdit(m.id, ed, false)}>
                                <Check className="h-3.5 w-3.5" /> Apply
                              </button>
                              <button type="button" className="btn btn-sm" onClick={() => void applyEdit(m.id, ed, true)}>
                                <GitCompareArrows className="h-3.5 w-3.5" /> Diff
                              </button>
                              <IconButton label="Dismiss edit" className="ml-auto" onClick={() => updateEditStatus(m.id, ed.id, 'dismissed')}>
                                <X className="h-3.5 w-3.5" />
                              </IconButton>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <div className="flex flex-col gap-2 rounded-[var(--r-md)] bg-nm-concave p-3" aria-live="polite">
                {liveTraces.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {liveTraces.map((t) => (
                      <span key={t.id} className="rounded-[var(--r-xs)] bg-surface px-2 py-0.5 text-[length:var(--t-xs)] text-muted">
                        {t.summary}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <span className="skeleton h-3 w-4/5" />
                  <span className="skeleton h-3 w-3/5" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
      >
        {activePath && (
          <button
            type="button"
            className="chip self-start gap-1.5"
            aria-pressed={includeActive}
            onClick={() => setIncludeActive(!includeActive)}
            title="Attach the active editor file to your message"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span className="max-w-[180px] truncate">{basename(activePath)}</span>
          </button>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || !e.shiftKey)) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            rows={2}
            placeholder="Ask Claude to fix or explain…"
            aria-label="Message Claude"
            disabled={busy}
            className="min-h-14! flex-1 resize-none py-2!"
          />
          {busy ? (
            <button
              type="button"
              className="btn btn-sm h-10! w-10! shrink-0 p-0!"
              aria-label="Stop"
              title="Stop"
              onClick={() => abortRef.current?.abort()}
            >
              <Square className="h-4 w-4 text-danger" />
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn-primary btn-sm h-10! w-10! shrink-0 p-0!"
              aria-label="Send"
              title="Send (Enter)"
              disabled={!input.trim()}
            >
              <SendHorizontal className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
