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

## Features

- **Workbench:** Activity Bar, collapsible and resizable sidebar (Explorer, Search, Source Control, Extensions, Theme & Flair), split editor groups (right or down), bottom panel (Terminal, Problems, Output), and a status bar showing line/column, encoding, language and theme.
- **Files:** a sample workspace kept in IndexedDB that works on first load, plus **Open Folder** for real local directories (File System Access API, Chrome/Edge). Create, rename, delete and save (`Ctrl/Cmd+S`).
- **Monaco:** bundled locally (no CDN). Cross-file TypeScript/JavaScript IntelliSense, live Problems, bracket pair colorization, minimap, sticky scroll, breadcrumbs, dirty-file dots and a side-by-side or inline diff view.
- **Source Control:** an in-browser baseline. Edits show up as changes, diffs open in the editor, and you can discard changes or commit a new baseline.
- **Command palette:** `Ctrl/Cmd+Shift+P` for commands, `Ctrl/Cmd+P` for fuzzy file search, `:` to go to a line.
- **Theme & Flair:** five presets (Moon Dark, Cyberpunk Neon, Glassmorphic Midnight, Warm Paper, High-Contrast Obsidian). Each one restyles the UI's CSS variables, Monaco's token colors and the terminal together. There are also live controls for glass panels (blur and opacity), ambient glow, editor font and ligatures, smooth caret, cursor trail and animation speed.
- **Motion:** spring animations (`stiffness: 400, damping: 32`, scaled by the speed slider) for the sidebar, panel drawer, modals and toasts. Tab underlines, the Activity Bar indicator and the panel tabs slide using `layoutId`.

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
| `Ctrl/Cmd+Shift+E/F/G/X` | Explorer / Search / Source Control / Extensions |
| `Ctrl/Cmd+Shift+M` | Problems |
| `Shift+Alt+F` | Format document |

## Project layout

```
server/index.ts          Express + ws + node-pty terminal bridge
src/
  store/                 Zustand slices: fs, editor groups, layout, flair, notifications
  fs/                    Memory/IndexedDB provider, File System Access provider, sample workspace
  monaco/                Local Monaco + workers, TS config, model sync, problems, editor registry
  themes/                Presets (UI + Monaco + terminal colors) and the live theme applier
  commands/              Command registry and global keybindings
  terminal/              WebSocket client, readline-style line editor, simulated shell
  components/
    workbench/           Activity Bar, Sidebar, Status Bar, ambient glow, toasts
    editor/              Split groups, tabs, breadcrumbs, code editor, diff view, caret trail
    views/               Explorer, Search, Source Control, Extensions, Theme & Flair
    panel/               Bottom panel, terminal, problems, output
    palette/             cmdk command palette
```
