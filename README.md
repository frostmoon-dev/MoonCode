# MoonCode 🌙

A browser-based, VS Code-style IDE with a fluid, customizable UI. It is built with Vite, React, TypeScript, Monaco and xterm.js, and comes with a small Node bridge that runs a real local shell in the integrated terminal.

## Quick start

```bash
npm install
```

```bash
npm run dev:all
```

Then open http://localhost:5173. `dev:all` starts the frontend and the terminal bridge together. To run them separately:

```bash
npm run dev      # frontend only (terminal falls back to a simulated shell)
```

```bash
npm run server   # terminal bridge on ws://127.0.0.1:4317/pty
```

Other scripts: `npm run typecheck`, `npm run build`, `npm run preview`.

### Terminal bridge options

| Variable | Default | Purpose |
| --- | --- | --- |
| `MOONCODE_PTY_PORT` | `4317` | Bridge port (also read by `vite.config.ts` for the dev proxy) |
| `MOONCODE_CWD` | current directory | Directory the shell starts in |
| `MOONCODE_HOST` | `127.0.0.1` | Interface to bind |
| `MOONCODE_ALLOWED_ORIGINS` | none | Extra comma-separated origins allowed to connect |

`node-pty` is an optional dependency. If it can't be built on your machine, the bridge falls back to plain pipes (line mode, no full-screen apps). If the bridge isn't running at all, the terminal uses a built-in simulated shell (`ls`, `cd`, `cat`, `open`, `echo > file`, `grep`, `theme`, …) that works on the workspace files.

> **Security:** the bridge gives whoever connects a shell as you. It binds to loopback only and refuses WebSocket connections from non-local origins.

## Cloning repositories

Clone a repository, edit it, commit and push, all in the browser. This works on an iPad or a phone with no computer.

1. Open **Clone a repository** (Welcome page, the Explorer's clone button, or the command palette).
2. Paste an address: `owner/repo`, `https://github.com/owner/repo` or `git@github.com:owner/repo.git`.
3. Edit and save files. Changed files show up in **Source control**.
4. Fill in your name and email once, write a message and **Commit**.
5. **Push**. MoonCode asks for an access token the first time.

Each repository is kept in this browser (IndexedDB), so it is still there after a reload. Switch between repositories, the sample and a local folder from the workspace name in the title bar. Deleting a repository there removes it from this device only.

**Access tokens.** For GitHub, make a [fine-grained token](https://github.com/settings/personal-access-tokens/new) for just the repositories you need, with **Contents: Read and write**. Public repositories clone without one. A token is used for that request and never saved. You can choose to keep it until the tab closes.

**Limits.**

- Clones are shallow (latest commit only) unless you tick **Download the full history**.
- **Pull** only fast-forwards, and only when you have no uncommitted changes.
- Very large repositories can hit the hosted relay's 60-second limit, and a single push is limited to about 4 MB.
- There is no real shell on the hosted site. The terminal is the simulated one.

**iPad and iPhone.** Use the hosted site in Safari. Tap **Share → Add to Home Screen** to open MoonCode full screen like an app. Safari can clear a website's storage if it isn't used for a few weeks, so push your work when you finish. MoonCode asks the browser to keep its storage, but Safari decides.

### How it works

Browsers can't talk to git hosts directly, so git traffic goes through a small relay at `/git-proxy`:

- **Hosted site (Vercel):** `api/git-proxy.ts`. Only pages from the same site may use it.
- **Local:** the terminal bridge (`npm run server`) serves the same relay for `npm run dev`.

Both share `server/gitRelay.ts`: only well-known git hosts (add more with `MOONCODE_GIT_HOSTS`), only git's clone, fetch and push endpoints, and an access token is forwarded for that one request and never stored or logged. The git work itself runs in the browser with [isomorphic-git](https://isomorphic-git.org) (`src/git/client.ts`, loaded only when you use git).

## Features

- **Workbench:** a title bar with search and a light/dark switch, a rail of views, a resizable sidebar (Explorer, Search, Source control, Extensions, Appearance), split editor groups (right or down), a bottom panel (Terminal, Problems, Output) and a status bar. On phones the sidebar opens over the editor.
- **Files:** cloned repositories and a sample workspace, kept in IndexedDB, plus **Open Folder** for real local directories (File System Access API, Chrome/Edge on a computer). Create, rename, delete and save (`Ctrl/Cmd+S`). On touch screens, press and hold a file for its menu.
- **Monaco:** bundled locally (no CDN). Cross-file TypeScript/JavaScript IntelliSense, live Problems, bracket pair colorization, minimap, sticky scroll, breadcrumbs, dirty-file dots and a side-by-side or inline diff view.
- **Source Control:** real git for cloned repositories (commit, pull, push, diff against the last commit, discard). For the sample and local folders, an in-browser baseline instead.
- **Command palette:** `Ctrl/Cmd+Shift+P` for commands, `Ctrl/Cmd+P` for fuzzy file search, `:` to go to a line.
- **Look:** the Nightshade design system (`docs/design-system.md`): soft neomorphic panes on a lavender-grey page, plum and gold accents, rounded corners. Light and dark modes follow your device unless you pick one. The editor's syntax colours and the terminal's colours are worked out from the same tokens and checked for contrast, so they change with the mode.
- **Appearance:** colour mode (system, light, dark), editor font, text size, ligatures (off by default) and the editor options. Also `theme light|dark|system` in the simulated shell.
- **Motion:** short fades and colour changes only (160 ms), and none when your device asks for reduced motion. The caret and scrolling are never animated.

## Keybindings

| Keys | Command |
| --- | --- |
| `Ctrl/Cmd+Shift+P` | Show all commands |
| `Ctrl/Cmd+P` | Go to file |
| `Ctrl/Cmd+S` / `Ctrl/Cmd+Alt+S` | Save / Save all |
| `Ctrl/Cmd+B` | Toggle sidebar |
| `` Ctrl/Cmd+` `` / `Ctrl/Cmd+J` | Toggle terminal / panel |
| `Ctrl/Cmd+\` / `Ctrl/Cmd+Alt+\` | Split editor right / down |
| `Alt+N` | New file |
| `Alt+W` | Close editor |
| `Alt+[` / `Alt+]` | Previous / next editor |
| `Ctrl/Cmd+Shift+E/F/G/X` | Explorer / Search / Source control / Extensions |
| `Ctrl/Cmd+Shift+M` | Problems |
| `Ctrl/Cmd+,` | Appearance settings |
| `Shift+Alt+F` | Format document |

## Project layout

```
server/index.ts          Express + ws + node-pty terminal bridge
src/
  store/                 Zustand slices: fs, editor groups, layout, editor settings, notifications
  fs/                    Memory/IndexedDB provider, File System Access provider, sample workspace
  monaco/                Local Monaco + workers, TS config, model sync, problems, editor registry
  themes/                Light/dark mode, colour maths, Monaco and terminal themes built from the tokens
  commands/              Command registry and global keybindings
  terminal/              WebSocket client, readline-style line editor, simulated shell
  components/
    workbench/           Title bar, view rail, sidebar, status bar, toasts
    editor/              Split groups, tabs, breadcrumbs, code editor, diff view
    views/               Explorer, Search, Source control, Extensions, Appearance
    panel/               Bottom panel, terminal, problems, output
    palette/             cmdk command palette
```
