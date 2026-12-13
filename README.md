# MoonCode

A fast browser IDE built with React, TypeScript, Monaco Editor, and xterm.js. Clone GitHub repositories directly in the browser, edit with real TypeScript IntelliSense, install browser-compatible Open VSX extensions, and work with a built-in Claude Coding Agent.

## Highlights

- **GitHub & Git in the browser:** Pick public or private repositories from your GitHub account (or paste any Git URL), inspect diffs, commit, pull, and push via `isomorphic-git` + `/api/git-proxy`.
- **Native Claude Coding Agent:** Built-in Claude sidebar (`Ctrl/Cmd+Shift+A`) powered by `/api/claude` that lists, reads, and searches workspace files, checks Monaco problems, and proposes exact edits for one-click review in MoonCode's diff viewer.
- **Open VSX Marketplace:** Search and install VS Code **Color Themes**, **File Icon Themes** (such as Material Icon Theme), **Snippets**, and **Language definitions / bracket & comment configs** directly in the browser with IndexedDB persistence and automatic guards against desktop-only native binaries.
- **Real TypeScript IntelliSense:** Workspace `.ts`/`.tsx` files preload into Monaco models automatically so relative imports resolve cleanly across cloned repositories.
- **Responsive Black Diamond & Odyssey UI:** Strict 4px/8px grid, dark & light themes, 44×44px touch targets on phones/tablets, and optional local real-shell bridge (`npm run server`).

## Quick Start

```bash
npm install
npm run dev          # browser IDE at http://localhost:5173
npm run dev:all      # browser IDE + local PTY, git relay, and /api/claude proxy
```

## Scripts

- `npm run typecheck` — strict TypeScript check (`tsc -b`)
- `npm test` — unit tests (`tests/extensions.test.ts`, `tests/claude.test.ts`, `tests/git.test.ts`, `tests/github.test.ts`)
- `npm run build` — production Vite build

## Design System

See [`docs/design-system.md`](docs/design-system.md) for palette tokens, typography, spacing, and accessibility rules.
