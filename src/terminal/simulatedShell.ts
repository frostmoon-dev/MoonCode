import type { Terminal } from '@xterm/xterm';
import { useStore } from '../store';
import { setThemePref, useThemeMode, type ThemePref } from '../themes/mode';
import { basename, dirname, isInside, join, normalize } from '../lib/path';
import { LineEditor } from './lineEditor';

const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

const HELP = `${C.bold}MoonCode simulated shell${C.reset} ${C.dim}(start the local bridge for a real shell: npm run server)${C.reset}

  ${C.cyan}ls${C.reset} [path]          list a directory        ${C.cyan}cd${C.reset} [path]        change directory
  ${C.cyan}pwd${C.reset}                print directory         ${C.cyan}tree${C.reset} [path]      show a file tree
  ${C.cyan}cat${C.reset} <file>         print a file            ${C.cyan}open${C.reset} <file[:line]> open in the editor
  ${C.cyan}touch${C.reset} <file>       create a file           ${C.cyan}mkdir${C.reset} <dir>      create a folder
  ${C.cyan}rm${C.reset} [-r] <path>     delete                  ${C.cyan}mv${C.reset} <from> <name> rename
  ${C.cyan}echo${C.reset} text [> file] print or write a file   ${C.cyan}grep${C.reset} <text> [path] search files
  ${C.cyan}theme${C.reset} [mode]       light, dark or system   ${C.cyan}clear${C.reset}, ${C.cyan}date${C.reset}, ${C.cyan}whoami${C.reset}, ${C.cyan}help${C.reset}
`;

/** Splits a command line into words, honouring single and double quotes. */
function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

export class SimulatedShell {
  private cwd = '';
  private editor: LineEditor;

  constructor(private readonly term: Terminal) {
    this.editor = new LineEditor(term, (line) => this.run(line), (buf) => this.complete(buf));
  }

  private get st() {
    return useStore.getState();
  }

  private prompt() {
    const ws = this.st.workspace?.name ?? 'workspace';
    return `${C.magenta}moon${C.reset}@${C.blue}${ws}${C.reset} ${C.cyan}~/${this.cwd}${C.reset} ${C.yellow}❯${C.reset} `;
  }

  start(banner = true) {
    if (banner) {
      this.term.writeln(`${C.dim}Local terminal bridge not reachable; using the built-in simulated shell.${C.reset}`);
      this.term.writeln(`${C.dim}Type ${C.reset}${C.cyan}help${C.reset}${C.dim} for commands. Run ${C.reset}npm run server${C.dim} and reconnect for a real shell.${C.reset}\r\n`);
    }
    this.editor.start(this.prompt());
  }

  input(data: string) {
    this.editor.handle(data);
  }

  private out(text = '') {
    this.term.write(text.replace(/\n/g, '\r\n') + '\r\n');
  }

  private err(text: string) {
    this.out(`${C.red}${text}${C.reset}`);
  }

  private resolve(p = '.') {
    return normalize(p.startsWith('/') || p.startsWith('~') ? p.replace(/^~?\/?/, '') : join(this.cwd, p));
  }

  private complete(buf: string): string[] {
    const words = buf.split(/\s+/);
    const last = words[words.length - 1] ?? '';
    const dir = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '';
    const partial = last.slice(dir.length);
    const base = this.resolve(dir || '.');
    const names = Object.values(this.st.entries)
      .filter((n) => dirname(n.path) === base && basename(n.path).startsWith(partial))
      .map((n) => basename(n.path) + (n.kind === 'dir' ? '/' : ''));
    if (words.length === 1 && !dir) {
      for (const cmd of ['ls', 'cd', 'pwd', 'cat', 'open', 'touch', 'mkdir', 'rm', 'mv', 'echo', 'grep', 'tree', 'theme', 'clear', 'help', 'date', 'whoami']) {
        if (cmd.startsWith(partial)) names.push(cmd + ' ');
      }
    }
    if (names.length === 1) return [names[0].slice(partial.length)];
    return names;
  }

  private async run(line: string) {
    try {
      await this.exec(line.trim());
    } catch (e) {
      this.err(e instanceof Error ? e.message : String(e));
    }
    this.editor.start(this.prompt());
  }

  private async exec(line: string) {
    if (!line) return;
    // echo … > file  /  echo … >> file
    const redirect = line.match(/^(.*?)\s*(>>?)\s*(\S+)$/);
    if (redirect && redirect[1].startsWith('echo')) {
      const text = tokenize(redirect[1]).slice(1).join(' ') + '\n';
      const path = this.resolve(redirect[3]);
      if (!this.st.entries[path] && !(await this.st.createEntry(dirname(path), basename(path), 'file'))) return;
      await this.st.ensureLoaded(path);
      const prev = this.st.entries[path]?.content ?? '';
      this.st.setContent(path, redirect[2] === '>>' ? prev + text : text);
      await this.st.saveFile(path);
      return;
    }

    const [cmd, ...args] = tokenize(line);
    const entries = this.st.entries;
    const node = (p: string) => (p === '' ? { path: '', kind: 'dir' as const } : entries[p]);

    switch (cmd) {
      case 'help':
        return this.out(HELP);
      case 'clear':
        return this.term.write('\x1b[2J\x1b[3J\x1b[H');
      case 'pwd':
        return this.out('/' + this.cwd);
      case 'whoami':
        return this.out('moon');
      case 'date':
        return this.out(new Date().toString());
      case 'cd': {
        const target = this.resolve(args[0] ?? '/');
        if (node(target)?.kind !== 'dir') return this.err(`cd: no such directory: ${args[0]}`);
        this.cwd = target;
        return;
      }
      case 'ls': {
        const showAll = args.includes('-a') || args.includes('-la');
        const target = this.resolve(args.find((a) => !a.startsWith('-')) ?? '.');
        const n = node(target);
        if (!n) return this.err(`ls: cannot access '${args[0]}': No such file or directory`);
        if (n.kind === 'file') return this.out(basename(target));
        const kids = Object.values(entries)
          .filter((e) => dirname(e.path) === target && (showAll || !basename(e.path).startsWith('.')))
          .sort((a, b) => (a.kind === b.kind ? a.path.localeCompare(b.path) : a.kind === 'dir' ? -1 : 1));
        return this.out(kids.map((k) => (k.kind === 'dir' ? `${C.blue}${C.bold}${basename(k.path)}/${C.reset}` : basename(k.path))).join('  '));
      }
      case 'tree': {
        const root = this.resolve(args[0] ?? '.');
        const lines: string[] = [root ? basename(root) : '.'];
        const walk = (dir: string, prefix: string) => {
          const kids = Object.values(entries)
            .filter((e) => dirname(e.path) === dir)
            .sort((a, b) => (a.kind === b.kind ? a.path.localeCompare(b.path) : a.kind === 'dir' ? -1 : 1));
          kids.forEach((k, i) => {
            const last = i === kids.length - 1;
            lines.push(`${prefix}${last ? '└── ' : '├── '}${k.kind === 'dir' ? C.blue + basename(k.path) + C.reset : basename(k.path)}`);
            if (k.kind === 'dir') walk(k.path, prefix + (last ? '    ' : '│   '));
          });
        };
        walk(root, '');
        return this.out(lines.join('\n'));
      }
      case 'cat': {
        if (!args.length) return this.err('cat: missing file operand');
        for (const a of args) {
          const p = this.resolve(a);
          if (node(p)?.kind !== 'file') {
            this.err(`cat: ${a}: No such file`);
            continue;
          }
          const text = await this.st.ensureLoaded(p);
          this.out((text ?? '').replace(/\n$/, ''));
        }
        return;
      }
      case 'open':
      case 'code': {
        if (!args[0]) return this.err(`${cmd}: missing file operand`);
        const [file, lineNo] = args[0].split(':');
        const p = this.resolve(file);
        if (node(p)?.kind !== 'file') return this.err(`${cmd}: ${file}: No such file`);
        await this.st.openAt(p, Number(lineNo) || 1);
        return;
      }
      case 'touch':
        for (const a of args) {
          const p = this.resolve(a);
          if (!entries[p]) await this.st.createEntry(dirname(p), basename(p), 'file');
        }
        return;
      case 'mkdir':
        for (const a of args.filter((x) => !x.startsWith('-'))) {
          const p = this.resolve(a);
          if (!entries[p]) await this.st.createEntry(dirname(p), basename(p), 'dir');
        }
        return;
      case 'rm': {
        const recursive = args.some((a) => /^-\w*r/.test(a));
        for (const a of args.filter((x) => !x.startsWith('-'))) {
          const p = this.resolve(a);
          const n = entries[p];
          if (!n) {
            this.err(`rm: cannot remove '${a}': No such file or directory`);
            continue;
          }
          if (n.kind === 'dir' && !recursive) {
            this.err(`rm: cannot remove '${a}': Is a directory (use rm -r)`);
            continue;
          }
          if (isInside(this.cwd, p)) this.cwd = dirname(p);
          await this.st.deleteEntry(p);
        }
        return;
      }
      case 'mv': {
        if (args.length < 2) return this.err('mv: usage: mv <path> <new-name>');
        const from = this.resolve(args[0]);
        if (!entries[from]) return this.err(`mv: cannot stat '${args[0]}'`);
        const to = this.resolve(args[1]);
        if (dirname(to) !== dirname(from)) return this.err('mv: only renaming within the same folder is supported here');
        await this.st.renameEntry(from, basename(to));
        return;
      }
      case 'echo':
        return this.out(args.join(' '));
      case 'grep': {
        if (!args[0]) return this.err('grep: usage: grep <text> [path]');
        const needle = args[0].toLowerCase();
        const scope = this.resolve(args[1] ?? '.');
        let count = 0;
        for (const n of Object.values(entries)) {
          if (n.kind !== 'file' || !isInside(n.path, scope) || n.content === undefined) continue;
          n.content.split('\n').forEach((l, i) => {
            const idx = l.toLowerCase().indexOf(needle);
            if (idx === -1 || count >= 200) return;
            count++;
            this.out(`${C.magenta}${n.path}${C.reset}:${C.green}${i + 1}${C.reset}: ${l.slice(0, idx)}${C.red}${C.bold}${l.slice(idx, idx + needle.length)}${C.reset}${l.slice(idx + needle.length)}`);
          });
        }
        if (!count) this.out(`${C.dim}no matches${C.reset}`);
        return;
      }
      case 'theme': {
        const modes: ThemePref[] = ['system', 'light', 'dark'];
        if (!args[0]) {
          const { pref, mode } = useThemeMode.getState();
          return this.out(modes.map((m) => `${m === pref ? C.green + '● ' : '  '}${m}${C.reset}`).join('\n') + `\n${C.dim}Showing ${mode} mode${C.reset}`);
        }
        const want = args[0].toLowerCase() as ThemePref;
        if (!modes.includes(want)) return this.err(`theme: use light, dark or system (got '${args[0]}')`);
        setThemePref(want);
        return this.out(`${C.green}Theme set to ${want}${C.reset}`);
      }
      case 'exit':
        return this.out(`${C.dim}There is nowhere to go; the moon is home.${C.reset}`);
      case 'node':
      case 'npm':
      case 'git':
      case 'python':
        return this.err(`${cmd}: not available in the simulated shell. Start the bridge (npm run server) for a real shell.`);
      default:
        return this.err(`${cmd}: command not found (try 'help')`);
    }
  }
}
