# Browser IDE: Foundations

> **Visual style is replaced by `docs/design-system.md` (Nightshade).** Where the two differ on palette, fonts, corners, density or depth, follow the design system. The architecture, security and quality sections here still apply.

Design principles, design system, architecture, security architecture and quality rules for a new browser IDE. Everything here comes from what we built and tested on MoonPaper, adapted to an IDE.

How to read the tags:
- **[Proven]**: shipped and tested on MoonPaper. Copy it as it is.
- **[IDE]**: a change or addition because an IDE is not a chat app. Most of these are about running untrusted code safely.

Paste this whole file into a new chat to start the project, or keep it in the repo as `docs/foundations.md`.

---

## 1. Design principles

1. **Calm, not loud.** [Proven] Quiet surfaces, one accent colour and a small touch of a second colour. No glows, no neon, no decorative gradients, and no emoji used as icons. An IDE is somewhere people stare for hours, so calm matters even more here.
2. **Plain words.** [Proven] Use short sentences in sentence case. An error message says what happened and what to do next ("Could not reach the API. Check the base URL."), never just "Error 502".
3. **Local-first.** [Proven] Everything works without an account and without a network. An account adds sync, and it is never a gate.
4. **The user owns their data.** [Proven] Back up, export and delete are always one click away. Deleting cloud data never touches local data unless the user asks.
5. **Defaults that work.** [Proven] A new user gets a good result without touching settings. Settings exist for people who want them, and they live in the address (`#/settings/appearance`) so a link can share them.
6. **Accessible by default, enforced by tests.** [Proven] Contrast, focus, hit areas and reduced motion are checked by the test suite, not by memory.
7. **Content is untrusted.** [Proven] Anything that came from a user, a file, a model or another site is data, never code or HTML. For an IDE this is the main rule: the user's code runs, but never with the app's powers (section 7).
8. **Motion explains, never decorates.** [Proven] Things move to show where they came from or that something changed. Everything respects `prefers-reduced-motion` and stops while the tab is hidden.
9. **Density fits the job.** [IDE] MoonPaper is spacious because it is for reading. An IDE is dense because it is for working: compact rows, small corners, more on screen. Keep the same tokens, and change the density level (section 3.6).

---

## 2. Visual identity

- **Character:** [Proven] literary and tactile. Warm paper or dusk-violet surfaces, a deep primary band, one accent, and a small "spark" second colour.
- **60-30-10:** [Proven] about 60% page and surfaces, 30% the deep `--primary` (the header band in light mode, main buttons), 10% accent and spark.
- **Light and dark from day one:** [Proven] follow `prefers-color-scheme`, offer a toggle, save the choice, and set it **before first paint** (section 3.8).
- **Palettes are data:** [Proven] each palette sets about 18 core colours. Everything else (lines, tints, shadows, header) is mixed from those with `color-mix()`, so a palette can never leak colours into another one.

---

## 3. Design system

### 3.1 Switches on `<html>` [Proven]

| Attribute | Values | What it changes |
|---|---|---|
| `data-theme` | `light` / `dark` | Light or dark mode |
| `data-palette` | `nightshade` (default), `frostmoon`, `avalon`, `storm`, `sith`, `mono`, or a custom palette | Core colours |
| `data-corners` | base (sharp), `soft`, `round` | Corner radii |
| `data-surface` | `soft` (default, subtle depth), `flat` | Shadows on or off |
| `data-density` | `comfortable`, `compact` (default) | [IDE] Row heights and padding |

Each setting changes one thing only: a colour theme never changes fonts or corners, and a font never changes colours.

### 3.2 Fonts

| Token | MoonPaper [Proven] | Browser IDE [IDE] |
|---|---|---|
| `--font` (interface) | Atkinson Hyperlegible Next | Keep it. It is very legible at small sizes. |
| `--font-display` (headings) | Instrument Serif, weight 400 only (it has no bold, so never fake one) | Use it only on welcome, empty and settings pages. Panels use `--font` at weight 600. |
| `--chat-font` (long reading) | Source Serif 4 | Docs and Markdown preview |
| `--mono` | Courier Prime | **Change to a coding mono:** JetBrains Mono or IBM Plex Mono, with ligatures as a setting (off by default). Courier Prime suits a typewriter look, not code. |

Load fonts with `display=swap` and preload the defaults. Let the user pick the editor font and size separately from the interface font.

### 3.3 Type scale [Proven]

Sizes are in rem, so the browser's text-size setting scales everything.

```css
--t-xs: .75rem;      /* 12px: labels, status bar */
--t-sm: .8125rem;    /* 13px: tree rows, tabs (IDE default UI size) */
--t-ui: .875rem;     /* 14px: buttons, menus */
--t-base: .9375rem;  /* 15px: body */
--t-md: 1.0625rem;   /* 17px */
--t-lg: 1.25rem;     /* 20px */
--t-xl: 1.625rem;    /* 26px */
--t-2xl: 2.375rem;   /* 38px */
--lh-tight: 1.15; --lh-ui: 1.5; --lh-read: 1.72;
--lh-code: 1.55;     /* [IDE] editor line height */
```

Use `font-variant-numeric: tabular-nums` for anything that should line up (line numbers, timers, sizes).

### 3.4 Spacing [Proven]

Use 4px steps only: `--s1: 4px` · `--s2: 8px` · `--s3: 12px` · `--s4: 16px` · `--s5: 24px` · `--s6: 32px` · `--s7: 48px` · `--s8: 64px` · `--s9: 96px`.

### 3.5 Corners [Proven]

| Setting | `--r-sm` | `--r-md` | `--r-lg` | `--r-pill` |
|---|---|---|---|---|
| Sharp (base) | 4px | 6px | 8px | 6px |
| Soft | 6px | 10px | 14px | 10px |
| Round | 16px | 20px | 28px | 999px |

A nested corner = outer corner − padding (MoonPaper's `--r-pill-inner`), so curves stay concentric.

[IDE] Default to **Sharp**. Editor panes, tabs and the terminal have no rounding where they meet each other. Only floating things (menus, dialogs, toasts, the command palette) get `--r-lg`.

### 3.6 Density [IDE]

| Token | Compact (default) | Comfortable |
|---|---|---|
| `--row-h` (tree, list, menu rows) | 24px | 32px |
| `--tab-h` (editor tabs) | 32px | 36px |
| `--ctl-h` (buttons, inputs) | 28px | 36px |
| `--bar-h` (status bar) | 22px | 26px |

Hit areas still follow section 4: on touch screens (`@media (pointer: coarse)`) every control grows to 44px, whatever the density.

### 3.7 Colour tokens [Proven]

Every palette sets only these core tokens:

```css
--bg --surface --raised --fill --fill-strong
--ink --narration --muted
--primary --primary-hover --on-primary
--accent --accent-hover --on-accent
--danger --ok
--spark --spark-tint      /* second colour: the 10% */
--scrim                   /* behind dialogs */
```

**Nightshade, the default palette:**

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#efebf2` | `#16131f` |
| `--surface` | `#f8f5f9` | `#1f1b29` |
| `--raised` | `#ffffff` | `#251f2f` |
| `--fill` | `#e6e0eb` | `#221d2c` |
| `--fill-strong` | `#dad2e1` | `#2c2638` |
| `--ink` | `#1e1828` | `#f3dce7` |
| `--narration` | `#3d3448` | `#e3cad6` |
| `--muted` | `#5f5469` | `#cdb7c5` |
| `--primary` | `#2a2238` | `#f0d9e4` |
| `--primary-hover` | `#3a3050` | `#f8e8ef` |
| `--on-primary` | `#f8f5f9` | `#241e2e` |
| `--accent` | `#8c3d6a` | `#f4c3da` |
| `--accent-hover` | `#73305a` | `color-mix(in srgb, var(--accent) 70%, var(--ink))` |
| `--on-accent` | `#ffffff` | `#241e2e` |
| `--danger` | `#9b2c3e` | `#fda2ae` |
| `--ok` | `#2f6646` | `#93c9a8` |
| `--spark` | `#6e4a0a` | `#ebc98a` |
| `--spark-tint` | `#f6ead6` | `#30271a` |
| `--scrim` | `rgba(18, 12, 28, .5)` | `rgba(8, 6, 14, .7)` |

**Derived tokens** use the same formulas in every palette:

```css
:root {
  --line-quiet: color-mix(in srgb, var(--ink) 8%, transparent);
  --line:       color-mix(in srgb, var(--ink) 14%, transparent);
  --line-strong:color-mix(in srgb, var(--ink) 32%, transparent);
  --line-hover: color-mix(in srgb, var(--ink) 45%, transparent);
  --line-control:       color-mix(in srgb, var(--ink) 50%, transparent); /* button outlines: ≥ 3:1 on the page */
  --line-control-hover: color-mix(in srgb, var(--ink) 72%, transparent);
  --accent-soft: color-mix(in srgb, var(--accent) 13%, var(--surface)); /* 18% in dark */
  --bg-desk: color-mix(in srgb, var(--bg) 93%, var(--ink));             /* dark: 82% bg + #000 */
  --shadow-ink: var(--ink);                                             /* dark: #000 */
  --shadow-1: 0 1px 2px color-mix(in srgb, var(--shadow-ink) 5%, transparent),
              0 4px 12px color-mix(in srgb, var(--shadow-ink) 5%, transparent);
  --shadow-2: 0 6px 14px color-mix(in srgb, var(--shadow-ink) 7%, transparent),
              0 20px 44px color-mix(in srgb, var(--shadow-ink) 13%, transparent);
  /* Header: the deep --primary band in light mode; one accent-tinted step above the page in dark mode */
  --nav-bg: var(--primary); --nav-ink: var(--on-primary);
  --nav-muted: color-mix(in srgb, var(--on-primary) 74%, var(--primary));
  --sidebar-bg: color-mix(in srgb, var(--surface) 50%, var(--bg));
}
:root[data-theme="dark"] {
  --nav-bg: color-mix(in srgb, var(--accent) 9%, var(--surface));
  --nav-ink: var(--ink); --nav-muted: var(--muted);
}
```

**[IDE] Where the surfaces go:**

| Area | Token |
|---|---|
| Title / menu bar | `--nav-bg` |
| Activity bar and sidebar (file tree, search, git) | `--sidebar-bg` |
| Editor background | `--surface` |
| Active editor tab | `--surface`, with a 2px `--accent` top edge |
| Inactive tabs and the tab strip | `--bg` |
| Panels (terminal, problems, output) | `--bg-desk` |
| Status bar | `--primary` / `--on-primary` (light); `--nav-bg` (dark) |
| Selection | `color-mix(in srgb, var(--accent) 28%, transparent)` |
| Current line | `color-mix(in srgb, var(--ink) 4%, transparent)` |
| Find matches | `--spark-tint`, with the current match outlined in `--spark` |
| Diff added / removed | `color-mix()` 14% of `--ok` / `--danger` into `--surface` |
| Errors / warnings (squiggles, gutter) | `--danger` / `--spark` |

**[IDE] Syntax colours are derived, not hand-picked.** Every token is a hue shift of `--accent` or `--spark`, and is checked against `--surface` by the contrast helper (section 3.9). That way every palette, including custom ones, gets a syntax theme that matches and is readable.

| Syntax role | Source |
|---|---|
| Keywords | `--accent` |
| Strings | `--spark` |
| Numbers, constants | `--accent` rotated about 120° |
| Functions | `--spark` rotated about 120° |
| Types, classes | `--accent` rotated about 240° |
| Comments | `--muted`, italic |
| Punctuation, operators | `--narration` |
| Plain text, variables | `--ink` |

### 3.8 Theme before first paint [Proven]

Put an inline script in `<head>`. If the CSP has no `'unsafe-inline'`, serve it as a tiny blocking file (MoonPaper uses `/js/theme-init.js`):

```js
// One localStorage key per setting, as MoonPaper does. Wrapped in try, because private mode can block storage.
(function () {
  var d = document.documentElement;
  var get = function (k, def) { try { return localStorage.getItem(k) ?? def; } catch (e) { return def; } };
  var t = get("theme", null);
  var dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  d.dataset.theme = dark ? "dark" : "light";
  d.dataset.palette = get("palette", "nightshade");
  var corners = get("corners", "sharp");          // MoonPaper defaults to "round"; the IDE defaults to sharp
  if (corners !== "sharp") d.dataset.corners = corners;
  d.dataset.surface = get("surfaceStyle", "soft");
  d.dataset.density = get("density", "compact");
})();
```

The theme toggle shows the mode it will switch to (a moon while light, a sun while dark), and is labelled `aria-label="Switch to dark mode"`.

### 3.9 Contrast is computed, not guessed [Proven]

MoonPaper's `contrast.js` keeps a colour's hue and moves only its lightness (in OKLCH) until it passes on every surface it sits on. It checks both the WCAG 2 ratio (the legal floor) and APCA Lc (how readable the text actually looks; APCA catches weak light-on-dark text that WCAG lets through).

| Role | APCA Lc | WCAG ratio |
|---|---|---|
| ink | 85 | 7:1 |
| narration (reading text) | 75 | 4.5:1 |
| spark | 70 | 4.5:1 |
| muted, accent, status | 63 | 4.5:1 |
| Control outlines | — | 3:1 against the page |

The helper has no DOM or storage access, so the theme code, build scripts and tests all share it. Custom palettes and syntax colours go through it.

### 3.10 Components [Proven, with IDE notes]

- **Buttons:** default (`--line-control` outline), primary (`--primary` fill, **at most one per area**), quiet (no border), danger (only the label is red), small. A destructive confirm in a dialog is `.btn .btn-danger`, never primary. Cancel goes on the left and confirm on the right.
- **Inputs:** recessed (`--bg` mixed into `--surface`, inset shadow). Focus ring: `2px solid var(--accent)`, offset 1–2px. Field errors show as text under the field, with `aria-invalid="true"` on the field.
- **Segmented control:** a recessed track with a raised selected option.
- **Dialogs:** a native `<dialog>`, `--scrim` behind it, `--r-lg` corners, width `min(520px, 100vw − 32px)`. It grows from the button that opened it.
- **Toasts:** bottom-right, `aria-live="polite"`. Info and success hide after 4s; errors stay until closed. Every toast has a close button. Full width on phones.
- **Command palette:** [Proven] `Ctrl/⌘ K`. Views register commands (`registerCommands(fn)`), and each command has keywords. [IDE] This becomes the main way around the app: `Ctrl/⌘ P` for files, `Ctrl/⌘ Shift P` for commands, `>` to switch between them.
- **Empty states:** a short heading, one muted sentence and one button. Hide it with the `hidden` attribute when there is data.
- **Icons:** line icons on a 24px grid, `stroke="currentColor"`, 1.75–2 stroke, round caps (the Lucide style), 16px in dense IDE chrome.
- **Loading:** a quiet line of muted text or a small spinner. Skeleton blocks use `--fill`. No full-screen spinners.
- **Never use colour alone:** pair it with text or an icon (errors, git status letters M/A/D, test results).

[IDE] Additional components to build from the same tokens:
- Split panes with 4px drag handles that are keyboard-resizable (arrow keys).
- A tab strip with an unsaved dot, middle-click to close, and drag to reorder.
- A tree view (`role="tree"`, arrow-key navigation, type-ahead).
- A status bar, a breadcrumbs bar and a minimap.
- A terminal (xterm.js, themed from tokens).
- Diff and merge views.

### 3.11 Motion [Proven]

```css
--ease: cubic-bezier(.22, 1, .36, 1);
--dur: 160ms;
--spring: cubic-bezier(.34, 1.3, .64, 1); /* use linear() for a real spring where supported */
```

- Use the Web Animations API through one small helper (`motion.js`). Every helper does nothing when `prefers-reduced-motion` is on or the tab is hidden, and returns the Animation or null, so no code waits on it.
- Menus and dialogs grow from their button. Lists stagger in (35ms per step, at most 10 items). Saved things lift with a soft accent ring.
- [IDE] Keep motion to panels opening and closing, and to the palette. **Never animate the editor text, the cursor position or scrolling during typing.**

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

---

## 4. Accessibility rules [Proven]

1. Text contrast follows section 3.9. Large text and icons are ≥ 3:1.
2. A visible focus ring on everything (`:focus-visible`). Inside the header band, use `--nav-ink` so it shows.
3. Hit areas: main controls ≥ 40px, compact ones ≥ 32px (IDE compact: 24–28px is allowed on pointer devices), and **everything ≥ 44px on touch**.
4. A skip link is the first Tab stop on page load (tested).
5. Real elements: `<button>`, `<label>`, `<dialog>`, `<nav>`. `aria-current="page"` marks the current link.
6. Every screen sets its own browser tab title (tested).
7. No sideways scroll from 360px to wide desktop (tested).
8. [IDE] Editor accessibility: use an editor with a screen-reader mode (CodeMirror 6 or Monaco). Tab inserts a tab by default; `Ctrl/⌘ M` (or Esc then Tab) lets Tab move focus out. Announce errors and test results through a live region.

---

## 5. Application architecture

### 5.1 What MoonPaper does [Proven]

- **No framework, no bundler:** vanilla ES modules. `scripts/build.js` only stamps versions. A hash router (`#/settings/appearance`). Each view exports `render(main)`.
- **Local store:** IndexedDB through a tiny key-value wrapper (`db.getKV / setKV`, one object store per kind), with `onWrite(fn)` listeners so sync and the UI hear every change.
- **Offline:** a service worker, **network-first** with a versioned cache (`moonpaper-vNN`). The cache is only the fallback when offline. API calls and other sites are never cached. Bump the cache name whenever a shell file changes, and bump `style.css?v=N` whenever CSS changes.
- **Server:** small Vercel functions in the Web `fetch` shape (`export default { fetch }`), with shared code in `lib/`. The same handlers run in `dev.js` locally.
- **Sync:** one table of records `(user_id, store, record_id, data, updated_at, deleted_at)`. The client pulls with `?since=<ms>` and pushes batches (at most 200 records, about 4 MB). Deletes are tombstones, so they sync too.
- **Settings in the address:** settings tabs are routes, so the back button and shared links work.

### 5.2 What changes for a browser IDE [IDE]

- **Stay framework-free for the shell if you like, but use a real editor component:** CodeMirror 6 (smaller, modular, accessible) or Monaco (VS Code's editor, heavier). Load it with dynamic `import()` so the first paint stays fast.
- **Files:** store projects in **OPFS** (Origin Private File System) for speed and size, and keep metadata (open tabs, settings, recent projects) in IndexedDB. Offer the File System Access API ("Open folder") where the browser supports it, behind a clear permission prompt.
- **Heavy work goes to Web Workers:** language servers, formatters, search, git (isomorphic-git) and zip import/export. The main thread only draws.
- **Running code:** see section 7.3. Choose one engine per language:
  - JS/TS: run in a sandboxed iframe, with esbuild-wasm for bundling.
  - Python: Pyodide in a worker.
  - Node projects: WebContainers (this needs cross-origin isolation; see 7.2).
- **Sync:** reuse the MoonPaper record model per file (`store = "files"`, `record_id = project/path`), plus content hashes so unchanged files are not re-sent. Large binary files go to object storage, not the records table.
- **Offline:** the same network-first service worker, plus precaching the editor and the language workers.

---

## 6. Security architecture: what MoonPaper does [Proven]

### 6.1 HTTP headers (`vercel.json`)

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: DENY
Cross-Origin-Opener-Policy: same-origin-allow-popups
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Resource-Policy: same-origin   (cross-origin only for public icons and the og image)
Content-Security-Policy:
  default-src 'self'; script-src 'self';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src https://fonts.gstatic.com;
  img-src 'self' data: blob: <listed avatar hosts>;
  media-src 'self' blob:; object-src 'none'; connect-src *;
  frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

`connect-src *` exists because users call model APIs directly. Every other directive is locked down. JS, CSS and `sw.js` are served `no-cache`, so updates land on the next visit.

### 6.2 Every mutating API route

Every route runs these in order (`lib/security.js`, `lib/rate-limit.js`):

1. **CSRF:** `Sec-Fetch-Site` must be `same-origin` or `none`. Then `Origin` (or else `Referer`) must equal the site's own origin.
2. **Rate limit:** a sliding window per IP, or per user once signed in (relay: 120/min; sync: 90/min). Over the limit returns 429 with `Retry-After`.
3. **Body parsing:** reject anything that is not `application/json` (415). Enforce a hard byte cap while streaming (413), not just the declared length. Strip `__proto__`, `constructor` and `prototype` keys recursively (prototype-pollution guard).
4. **Validation:** strict UUIDs, search terms with metacharacters removed and capped at 80 characters, and an allow-list for enums (stores, OAuth providers).
5. **Responses:** `Cache-Control: no-store`, `nosniff`, and a forced safe `Content-Type` (only JSON or event-stream is passed through).

### 6.3 The relay (server-side proxy to third-party APIs)

The relay lets the browser reach APIs that block CORS. It is the riskiest piece, so it has these guards:

- **SSRF guard:** the URL must be https, with no credentials in it. Hostnames like `localhost`, `*.local`, `*.internal` and the cloud metadata host are blocked. A **real DNS lookup** blocks any name that resolves to loopback, RFC 1918, CGNAT, link-local/metadata (169.254/16), multicast, or private and IPv4-mapped IPv6 addresses. This defeats DNS rebinding.
- **`redirect: "manual"`:** a redirect could point somewhere private, so the relay reports it instead of following it.
- **Header allow-list:** at most 20 extra headers, names matching `^[\w-]+$`, no CR/LF/NUL, at most 2 KB each. Hop-by-hop headers and cookies are never forwarded.
- **The user's key comes with each request and is never stored or logged.** The owner's own key works on a deployed site only with an access code, compared in constant time.
- **A timeout of 290s,** and the request is cancelled when the browser disconnects.
- A "Direct" mode exists for local endpoints (for example Ollama) that the relay will not touch.

### 6.4 Authentication

- Supabase Auth with **PKCE OAuth** (Google, Discord, GitHub) plus email and password. Google uses a direct flow with a **nonce**: Google gets its SHA-256 hash, Supabase gets the nonce itself.
- **The session lives in an HttpOnly, Secure, SameSite=Lax cookie**, never in localStorage. Access tokens refresh server-side.
- **Cookies are encrypted with AES-256-GCM**, using a key derived per purpose from `AUTH_SECRET`. Production refuses to run without a secret of at least 32 characters.
- **OAuth `state` is checked in constant time** against the encrypted pending cookie.
- **Open-redirect guard:** the `next` target must start with `/`, must not start with `//`, and must have no CR/LF. Otherwise it falls back to `/account`.
- **Errors in plain words** (`friendlyAuthError`), without saying whether an email exists.
- Password rules: 8–128 characters. Reset and confirm links turn into the cookie session through a POST (`adopt_session`), so tokens never stay in the address.

### 6.5 Database

- **Row-Level Security on every table.** The server talks to Postgres with the anon key **plus the user's own JWT**, so the database itself enforces "only your own rows". The service-role key is not used for user requests.
- Policy pattern: `using (auth.uid() = user_id) with check (auth.uid() = user_id)`. Public read access is a separate, explicit policy.
- `check` constraints on sizes and enums (for example `char_length(record_id) between 1 and 160`, `pg_column_size(data) <= 4500000`, and `store in (...)`).
- **Keys the user chooses to sync are sealed server-side** (`enc:` + AES-GCM) before storage. Syncing keys is opt-in.

### 6.6 In the browser

- **Escape first, then format:** the Markdown renderer escapes all HTML before adding its few tags, so cards and model output can never inject markup.
- **Image URLs:** only raster `data:` images (never SVG) or clean https URLs without quote, bracket or backslash characters are allowed. This blocks `javascript:`, SVG XSS and CSS `url()` injection.
- **Imports** (cards, presets, backups) are validated, clamped and size-limited (for example 500 KB for presets), then copied field by field. They are never spread wholesale.
- **No `eval`, no `new Function`, no `innerHTML` with raw content.**
- **Secrets never go into the repo, chat, logs or URLs.** They live in the hosting dashboard's environment variables only.

---

## 7. Security architecture: what a browser IDE adds [IDE]

An IDE's job is to run code the app did not write. So the core rule is: **user code never runs on the app's origin.**

### 7.1 Two origins

| Origin | Example | Holds |
|---|---|---|
| App | `ide.example.com` | The shell, editor, files, settings, session cookie |
| Sandbox | `*.example-usercontent.com` (a **different registrable domain**, not a subdomain of the app) | Previews, run output, user HTML, Markdown preview, extensions |

A different registrable domain means the sandbox cannot read the app's cookies, storage or OPFS, even through a browser bug in cookie scoping. Use a random subdomain per project or session (`p-<random>.example-usercontent.com`) so projects cannot read each other.

### 7.2 Headers

**App origin:**

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'wasm-unsafe-eval';          # WASM tools (esbuild-wasm, Pyodide); still no 'unsafe-eval'
  worker-src 'self' blob:;
  style-src 'self' 'unsafe-inline';               # editors inject styles; tighten with nonces if possible
  img-src 'self' data: blob:;
  font-src 'self';                                # self-host fonts: no third-party request on every load
  connect-src 'self' <API, git and package hosts you allow>;
  frame-src https://*.example-usercontent.com;
  object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp        # or 'credentialless'; needed for SharedArrayBuffer (WebContainers, threaded WASM)
Cross-Origin-Resource-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=(self)
```

Notes:
- Keep HSTS, nosniff, Referrer-Policy and `frame-ancestors 'none'` exactly as in 6.1.
- **COOP `same-origin` breaks OAuth popups.** MoonPaper uses `same-origin-allow-popups`. MoonPaper already signs in by **redirect**, which still works under `same-origin`. Keep sign-in on redirects.
- With COEP `require-corp`, every cross-origin resource (fonts, images, the sandbox iframe) must send CORP/CORS headers. Self-host fonts, and set `Cross-Origin-Resource-Policy: cross-origin` on sandbox responses that the app embeds.
- `connect-src` is narrower than MoonPaper's `*`. Route everything else through the relay (7.5).

**Sandbox origin:**

```
Content-Security-Policy: default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: https:; frame-ancestors https://ide.example.com
Cross-Origin-Resource-Policy: cross-origin
```

User code may do what it likes inside its box, and only the app may frame the box.

### 7.3 The iframe

```html
<iframe
  src="https://p-8f3k2.example-usercontent.com/run"
  sandbox="allow-scripts allow-forms allow-modals allow-popups"
  allow="clipboard-write"
  referrerpolicy="no-referrer"
  credentialless>
</iframe>
```

- **Never `allow-same-origin` together with `allow-scripts`** on a frame that shares the app's origin; that combination removes the sandbox. On the separate sandbox domain, leave `allow-same-origin` out anyway unless the preview truly needs its own storage.
- No `allow-top-navigation`: user code must not be able to navigate the IDE away.
- Kill and recreate the iframe on every run, so there is no state across runs, and give it a time limit (for example, warn after 10s of a busy main thread).

### 7.4 Messages between app and sandbox

```js
// App side
frame.contentWindow.postMessage({ type: "run", files }, SANDBOX_ORIGIN); // never "*"
addEventListener("message", (e) => {
  if (e.origin !== SANDBOX_ORIGIN || e.source !== frame.contentWindow) return;
  const msg = parseRunMessage(e.data); // allow-list of types, sizes capped, unknown keys dropped
  if (!msg) return;
  // ...
});
```

- One small message schema, validated on both sides. **Every message from the sandbox is untrusted data**: render console output as text, never as HTML.
- Prefer a `MessageChannel` created per run, so old runs cannot talk to new ones.

### 7.5 The relay, reused

Use MoonPaper's relay (6.3) unchanged for git over HTTPS, package registry metadata and AI APIs. Add:
- An **allow-list of hosts** per feature (git hosts, the npm registry, AI providers) on top of the SSRF guard.
- Response size caps (for example 50 MB for git packs) and streaming, so large responses never buffer whole.
- Separate rate limits per feature.

### 7.6 Secrets in the IDE

- Git tokens and AI keys live **in the browser only** by default (IndexedDB, never localStorage). Syncing them is opt-in and sealed server-side, as in 6.5.
- **Never put a token where user code can read it.** Git operations happen in the app's worker, never inside the sandbox. AI calls go through the relay from the app, not from the preview.
- Redact anything that looks like a token in logs, error reports, and the "copy diagnostics" output.
- Detect secrets in files before sync or share (`.env`, private keys, tokens matching common patterns), and warn the user.

### 7.7 Untrusted files and projects

- **Zip and git imports:** normalise every path, then reject absolute paths, `..`, drive letters, NUL characters and duplicate names (zip slip). Cap the file count and total size, and count bytes while unpacking, not from the header (zip bombs).
- **Never run anything automatically on open.** That covers npm `postinstall`, `.vscode/tasks.json` and project scripts. Opening a project from a link shows a "Trust this project?" prompt before any run, task or extension activates (as VS Code's Restricted Mode does).
- **SVG and HTML files** show in the sandbox origin, or as text. They are never inlined into the app DOM.
- **Markdown preview:** escape first, as MoonPaper does, or use DOMPurify with a strict profile, and render it in the sandbox.
- **Terminal output:** parse ANSI into styled text spans, and never pass it through `innerHTML`. Treat OSC 8 hyperlinks as untrusted (show the URL before opening).

### 7.8 Extensions (if you ever add them)

- Run them in a worker or the sandbox origin, never in the app's main thread.
- Use a capability API: an extension declares what it needs (read the files of this project, add a command), and the user approves. No raw DOM, no network unless granted, no access to secrets.

### 7.9 Supply chain

- Keep dependencies few, as MoonPaper's server has none beyond Node. Use a lockfile, pinned versions, and `npm ci` in CI.
- Self-host the editor, fonts and WASM files, with Subresource Integrity if any come from a CDN.
- Packages the **user** installs for their project run only in the sandbox or WebContainer, never in the app.

---

## 8. Copy and voice [Proven]

- Use sentence case everywhere: "Save changes", not "Save Changes".
- Buttons say what they do: "Delete project", not "OK".
- Errors say what happened and what to do next. Server errors are reworded for people (MoonPaper's relay: "Could not reach the API (it took too long to answer). Check the base URL.").
- Avoid jargon in the interface. Where a technical word is needed (a commit, a branch), say it plainly once in help text.
- Avoid exclamation marks, and never blame the user.

---

## 9. Quality gates

### 9.1 Automated tests that run on every change [Proven]

Use a Playwright suite (`npm test`) that starts a local server. Checks to copy:

- Every screen loads **without page errors** and **without sideways scroll at phone width**.
- Every screen sets its own **tab title**.
- **Control outlines reach 3:1 in every palette, in both modes** (loop over all palettes × light/dark).
- The **first Tab** reaches the skip link.
- Settings tabs live in the address.
- A components page uses only the site's own styles and loads cleanly.
- A focused test for each behaviour fix (one test per bug, named as a sentence).

[IDE] Add:
- **Sandbox isolation:** code in the preview tries to read `parent.document`, the app's cookies, IndexedDB and OPFS, and every attempt fails.
- **postMessage:** a message from a wrong origin or with a wrong shape is ignored.
- **Zip import:** `../evil`, absolute paths and an oversized archive are all rejected.
- **CSP:** load the app and assert that no CSP violation reports appear in the console.
- **Typing latency:** typing 1,000 characters into a 10,000-line file stays under 16ms per keystroke.
- **Contrast:** syntax colours reach their targets in every palette.

### 9.2 Before each release

- Check light and dark, every palette, and widths of 360, 768 and 1440px.
- Confirm reduced motion stops all animation.
- Run the keyboard-only path: open a project, edit, run, commit.
- Bump the service worker cache whenever a shell file changes.
- Check the live site after deploy: fetch `sw.js` for the new cache name, then run a quick browser check.

---

## 10. Review checklists

Run these before every merge. Each item is a yes/no check, so a person or an AI reviewer can tick it off. Paste section 10.6 into a chat to have an AI run the whole review.

### 10.1 Bugs

**Logic and state**
- [ ] Every user action has an end state: success, an error toast, or a visible change. No silent failures.
- [ ] Double-clicking a button does not run the action twice (disable while busy, or make it idempotent).
- [ ] Async results that arrive late cannot overwrite newer ones (for example, a search for "ab" landing after "abc"). Cancel or ignore stale requests with `AbortController` or a request id.
- [ ] Every event listener, observer, interval and worker started by a view is removed when the view leaves (MoonPaper's `on…` helpers return an unsubscribe function).
- [ ] No `catch {}` that swallows an error the user needs to know about. Every catch either recovers, tells the user, or has a comment saying why ignoring is safe.
- [ ] Data saved in an old format still loads after the change (migration, or defaults filled in, as MoonPaper's `getPresets()` does).
- [ ] Undo or confirm exists for anything destructive.

**Edge cases**
- [ ] Empty state: zero files, zero results, a brand-new user.
- [ ] Huge state: 10,000 files, a 5 MB file, a 100,000-line log, a very long file name.
- [ ] Odd text: emoji, right-to-left text, CJK, a name with `<script>` in it, spaces at the ends.
- [ ] Offline, slow 3G, and a request that never answers (timeout shown, retry offered).
- [ ] Two tabs open at once: no corrupted data, and the later save wins predictably.
- [ ] Browser back and forward, reload in the middle of a task, and a deep link opened cold.
- [ ] Private mode, where `localStorage` and IndexedDB can throw.

**[IDE] Editor specific**
- [ ] Unsaved changes survive a reload or crash (autosave to OPFS or IndexedDB).
- [ ] Closing a tab with unsaved changes asks first.
- [ ] Renaming or moving a file updates its open tab, breadcrumbs and search results.
- [ ] Line endings (LF/CRLF), tabs vs spaces and file encoding are kept as they were.
- [ ] A running preview is stopped when its project closes.

**Console and network**
- [ ] No errors or warnings in the console on any screen (tested, section 9.1).
- [ ] No CSP violations.
- [ ] No request fires twice when one would do, and nothing polls while the tab is hidden.

### 10.2 Spacing and margins

**Rules**
- [ ] Every margin, padding and gap is a spacing token (`--s1` … `--s9`). Search the diff for raw `px` values in `margin`, `padding` and `gap`; each one needs a reason (for example, a 1px border offset).
- [ ] **Space shows grouping:** the gap inside a group is smaller than the gap between groups. A label sits closer to its own field than to the field above it.
- [ ] Sibling elements are spaced by the **parent** (`gap`, or `> * + *`), not by each child's own margin. That avoids doubled or collapsing margins.
- [ ] No element has both a bottom margin and a following element with a top margin.
- [ ] Equal things get equal space: every card in a grid has the same padding, and every row in a list has the same height.
- [ ] Nested corners are concentric: the inner radius = the outer radius − the padding.

**Alignment**
- [ ] Text in neighbouring panels lines up on the same left edge (headings, list text and inputs).
- [ ] Icons and text are vertically centred with each other (`align-items: center`), and icons inside buttons are optically centred.
- [ ] Numbers that sit in columns use `tabular-nums` and are right-aligned.
- [ ] Content max width: 1080px for pages, 680px for reading text. [IDE] The editor uses the full width; settings and docs pages use the limits.

**Check at these widths:** 360, 390, 768, 1024, 1440 and 1920px, and with the browser text size at 200%.
- [ ] No sideways scroll and nothing clipped.
- [ ] No orphan words in headings or buttons; long words and paths break (`overflow-wrap: anywhere` for file paths).
- [ ] Truncated text (`text-overflow: ellipsis`) shows the full text in a tooltip or `title`.

**How to check fast:** temporarily add `* { outline: 1px solid color-mix(in srgb, red 30%, transparent) }` to see every box, or use the browser's grid and flex overlays.

### 10.3 UI and UX

**Clarity**
- [ ] Within 5 seconds, a new user can tell what this screen is for and what to do first.
- [ ] One primary button per area, and it is the action most people want.
- [ ] Labels use the user's words, not the code's ("Project", not "Workspace entity").
- [ ] Every icon-only button has an `aria-label` and a tooltip.

**Feedback and states**
- [ ] Every control has all its states styled: default, hover, focus, active, disabled, loading, error, and selected where relevant.
- [ ] Anything that takes longer than 300ms shows progress. Anything longer than 10s says what it is doing and lets the user cancel.
- [ ] Errors appear next to their cause (field errors under the field, not only in a toast), and say how to fix them.
- [ ] Success is confirmed quietly (a toast, a lift, a check icon), never with a blocking dialog.

**Forms**
- [ ] Correct `type`, `autocomplete` and `inputmode` on every input, so phones show the right keyboard and password managers work.
- [ ] Enter submits; Escape closes dialogs and menus.
- [ ] Values are validated on blur or submit, not on every keystroke while the user is still typing.
- [ ] Nothing the user typed is lost after an error.

**Keyboard and focus**
- [ ] The whole task can be done with the keyboard alone, in a logical Tab order.
- [ ] Opening a dialog moves focus into it; closing it returns focus to the button that opened it.
- [ ] [IDE] Every common action has a shortcut, and the shortcuts are listed in the command palette next to each command.

**Consistency**
- [ ] The same action has the same name, icon and position everywhere.
- [ ] Destructive actions look the same everywhere (default button, red label), and always confirm or offer undo.

**Touch and mobile**
- [ ] Targets ≥ 44px on touch, and no hover-only features.
- [ ] The on-screen keyboard does not cover the field being typed in.

### 10.4 Anti AI slop: design

"AI slop" is the generic look and wording that AI tools produce when nobody gives them a direction. It makes a product feel cheap and interchangeable. Check for these and remove them.

**Visual**
- [ ] **No default purple-to-blue gradients**, glows, neon, glassmorphism or blurred colour blobs behind content.
- [ ] **No emoji used as icons** or as bullet points in the interface.
- [ ] No random icons decorating every heading. An icon appears only when it helps someone find or recognise something.
- [ ] Not everything is a card. Do not wrap every section in a rounded box with a shadow; use space and hairlines to group things too.
- [ ] No identical "three features in a row, each with an icon, a title and one line" layout unless it truly fits the content.
- [ ] One corner radius scale, one shadow scale and one accent. No colours from outside the tokens.
- [ ] Type has hierarchy: a heading clearly bigger than its body, muted text clearly muted. Not everything at the same size and weight.
- [ ] No stock "dashboard" filler: fake charts, sparklines or stats that show nothing real.
- [ ] Animation has a purpose (section 3.11). No elements fading or sliding in on scroll just because they can.

**Words**
- [ ] **No hype phrases:** "unlock", "unleash", "supercharge", "seamless", "effortless", "powerful", "revolutionize", "next-level", "elevate", "game-changer", "dive in", "in today's fast-paced world".
- [ ] No vague benefit claims ("Boost your productivity"). Say what the thing actually does ("Runs your Python file in the browser, no install").
- [ ] **No em-dashes (—) used as a habit** in interface text; use a full stop, comma or colon. (MoonPaper's own writing prompt bans them for the same reason.)
- [ ] No "It's not just X, it's Y" sentences, no groups of three adjectives, and no rhetorical questions in headings.
- [ ] No exclamation marks in normal interface text.
- [ ] No placeholder text left in: "Lorem ipsum", "John Doe", "Acme", "Your text here", `example@example.com`, fake testimonials or fake user counts.
- [ ] Empty states and errors are specific to this screen, not a generic "Oops! Something went wrong".
- [ ] Headings are sentence case and say what is on the page ("Recent projects"), not marketing ("Your creative hub").

### 10.5 Anti AI slop: code

AI-written code has its own tells. Check the diff for:

- [ ] **APIs that do not exist.** Every imported function, option and CSS property is checked against the real docs or the installed package. (Hallucinated options fail silently.)
- [ ] **Dead code:** unused functions, variables, CSS rules and files. MoonPaper's CSS clean-up found hundreds of unused rules; delete them, don't comment them out.
- [ ] **Duplicate code:** the same logic or CSS rule written twice. Reuse the existing helper or token instead.
- [ ] **Patches on patches:** a later CSS rule that only undoes an earlier one. Fold it into the original rule.
- [ ] **Comments that repeat the code** ("// increment i"). Comments explain *why*, not *what*.
- [ ] **Needless abstraction:** a class, factory or config layer that has exactly one use.
- [ ] **Defensive noise:** `?.` and `|| []` on values that can never be missing, and try/catch around code that cannot throw. They hide real bugs.
- [ ] **Swallowed errors:** `catch (e) { console.log(e) }` with nothing shown to the user.
- [ ] **Magic numbers:** a raw `16px`, `#333` or `300` where a token or named constant exists.
- [ ] **`!important`** anywhere except the reduced-motion and `[hidden]` rules.
- [ ] **New dependencies** that a few lines of code could replace. Each new package needs a reason.
- [ ] **Tests that test nothing:** a test that passes even when the feature is removed. Break the feature once to see the test fail.
- [ ] **Unasked changes:** the diff touches only what the task needed. Reformatting, renames and "improvements" go in their own change.
- [ ] **Security shortcuts:** `innerHTML` with outside data, `eval`, `postMessage(…, "*")`, a missing origin check, a secret in code. Any one of these blocks the merge.

### 10.6 Review prompt (paste into a chat with the diff or the page)

```
Review this change against my project's foundations doc, sections 10.1 to 10.5
(bugs, spacing and margins, UI and UX, anti AI slop in design, anti AI slop in code).

For each problem you find, give:
1. Where: file and line, or the screen and element.
2. What is wrong, in one sentence.
3. The fix, as exact code or exact CSS.

Order the problems from most to least serious. Security and data-loss problems
come first. Do not list things that are fine. Do not suggest changes outside
the scope of this diff unless they are bugs. If you are not sure something is a
problem, say so and explain how to check.
```

---

## 11. Audit prompts (paste into a new chat)

These prompts are built from the audits and checks used on MoonPaper. Each one is a complete prompt: copy the whole block into a chat that can see the IDE's code.

**How to use them**
1. Paste **11.1 (working rules)** once at the start of the session.
2. Then paste **one** audit per turn. An audit only reports; nothing is changed until you pick a phase.
3. Fix phase by phase, then run the same audit again to confirm the problems are gone.
4. Suggested order before a launch: 11.9 bug hunt → 11.10 security → 11.2 full design → 11.3 slop → 11.4 spacing → 11.5 colour → 11.6 new users → 11.7 phone → 11.8 sign-in → 11.11 cleanup (last, so it also tidies up after the other fixes).
5. 11.2 covers everything at once. 11.3–11.5 go deeper on one part each: use them when 11.2 finds a lot in that area, or for a quick check after a change.

### 11.1 Working rules (paste first)

```
How I want you to work in this session:

1. Test like a real person, from scratch. Open the app cold and click through every
   main screen. Don't replay a path you already know and call it tested.
2. When comparing two versions, compare them blind: the judge doesn't know which is which.
3. For every claim, say whether it is PROVEN (you checked it) or GUESSED, and how sure
   you are. "No data" is better than a guess. Say exactly what you did not check.
4. Count things. Say how many times something happened and where. Seen once is an
   observation, not a rule. No "always" or "never" unless it is really true.
5. No AI slop in anything people will see or use: UI, copy, code, docs. Before calling
   anything done, ask "is this AI slop?" and redo it if it is.
6. Try every fix before saying it works. Compare before and after with a test or a
   screenshot. Don't lose quality anywhere.
7. Perfect one small slice first (one screen, one flow). Fix the cause, not the output,
   with the smallest general change. No special cases for one example.
8. Ask all your questions up front, in one batch, then keep working on everything that
   doesn't depend on the answers. Check with me before anything risky or external:
   sending things to people, deleting things, spending money.
9. Talk to me in plain English. The first sentence sums up the whole thing. Then numbered
   points, one idea each. If you use a technical word, explain it first and put the
   word in brackets. Use real numbers and quotes from the project. No filler.
10. When you give me a list to react to, number every item so I can answer "1. yes 2. drop".
```

### 11.2 Full design audit (the big one)

```
Act as three specialists auditing this browser IDE together:
1. A demanding Creative Director: anti-slop, visual quality, typography, a cohesive feel.
2. A veteran VS Code theme author and colour-system designer: colour harmony, neutral
   ramps, colour roles, syntax colours and contrast maths.
3. A strict Swiss-grid art director: 4px/8px spacing, margins, alignment, symmetry,
   concentric corners and equal stroke widths.

Inspect the frontend source (HTML entry, all stylesheets, theme and font code, every
view and panel: menu bar, activity bar, sidebar/file tree, tabs, editor, terminal and
panels, status bar, command palette, dialogs, settings, welcome page).
DO NOT modify any files in this turn. This is an evidence-backed audit only.

Do not open with compliments or buzzwords ("clean", "modern", "sleek"). Treat
"close enough" as broken.

Where it helps, run a temporary Node script (delete it afterwards) to check maths
instead of guessing: undefined CSS variables, off-grid pixel values, duplicate or
fighting selectors, and WCAG 2.1 / APCA contrast ratios.

Audit across these six areas:

1. ANTI-SLOP AND CRAFT
- AI/SaaS tells: thick coloured left-border stripes, card grids everywhere, emoji as
  icons, badge and pill clutter, glossy gradients, glows, buzzword or em-dash-heavy copy.
- Stacked decoration: textures, watermarks and overlays fighting in the same frame.
- Box cages: 3-4 nested bordered containers where space or a tone change should separate.
- List what should be REMOVED rather than added.

2. SURFACES AND TYPOGRAPHY
- One lighting model: borders, shadows and elevation agree everywhere. Flag elevation
  inversions (a side panel casting a heavier shadow than a dialog).
- Fonts: check every font-weight and font-style used against the weights actually
  loaded. Flag fake bold or fake italic.
- Scale: headings, panel titles, tree rows, tab labels, code and status text have clear,
  consistent steps.
- The editor and terminal use a real coding font, with tabular figures in line numbers.

3. COLOUR HARMONY AND THEMES (all themes, light and dark)
- Token leakage: a base colour that a theme forgot to override and that leaks into it.
- Neutral ramp: desk, page, sidebar, surface, raised, fill, ink and muted share one
  undertone with smooth, stepped lightness. Flag pure #000/#fff and muddy midtones.
- 60/30/10 and roles: primary (solid actions) and accent (links, focus, selection,
  active tab) do not blur into one loud colour. The menu bar and status bar sit in
  harmony with the editor.
- Contrast targets, in every theme:
  - ink on page and surface ≥ 10:1 (≥ 8:1 for soft paper themes)
  - reading text ≥ 7:1
  - muted text on page, surface, raised and fill ≥ 4.8:1
  - accent, danger and ok on surface and raised ≥ 4.5:1
  - every syntax colour on the editor background ≥ 4.5:1
  - on-primary/primary, on-accent/accent, menu-bar text/menu bar,
    active-tab text/active tab ≥ 4.5:1
  - control outlines ≥ 3:1 against the page
  - Flag danger or ok colours that clash in temperature or saturation with their theme.
- Selection, find matches, current line and diff colours are readable in every theme.

4. SPACING AND PROXIMITY
- Flag off-grid padding, margin, gap and height values (3, 5, 7, 10, 11, 13, 14px…).
- Grouping: padding inside a group is smaller than the gap between groups. A heading
  sits closer to its own content than to the section before it.
- Sticky and edge tension: sticky headers, tab strips and toolbars with 1-4px
  scroll-through cracks, cramped mobile insets, things nearly touching an edge.

5. SYMMETRY, ALIGNMENT AND GEOMETRY
- Plumb lines: the file tree, tabs, breadcrumbs, editor gutter, panels and status bar
  line up, including when panels open, close or resize.
- Optical balance: icon-to-text baselines, uneven button groups, toolbar clusters,
  checked at 1440px and 390px.
- Concentric corners: for every nested rounded box, outer radius ≈ inner radius +
  padding, in every corner setting.
- Stroke parity: no 1px next to 1.5px or 2px, no doubled borders, one divider style.
- Control heights: one scale per density (compact 24/28/32, comfortable 32/36/40) and
  44×44px targets on touch screens without breaking the layout.

6. CASCADE HYGIENE AND SCANNABILITY
- Dead or fighting CSS: undefined variables, duplicate rules in different places,
  specificity wars, !important outside reduced-motion and [hidden].
- Scannability: useful controls that look too faint to be clickable, collapsed sections
  with no clear way to open them, overflow risks at 390px.

OUTPUT, with no intro or outro:
1. The gut read: 2-3 blunt sentences.
2. Automated check summary: exact counts and tables from your script (contrast fails,
   undefined variables, off-grid values, duplicate selectors).
3. Glaring offences.
4. Colour, surface and typography shifts.
5. Micro-irritations (1-4px drifts, corner maths, stroke parity, sticky cracks).

For every finding in 3-5 use exactly:
- Where: file:line and the selector or component
- Category: Anti-slop | Visuals | Colour | Spacing | Symmetry | Cascade/UX
- Problem: the exact diagnosis, quoting the real CSS values or contrast ratios
- Fix: the exact replacement values or rule change
- Proven or guessed

6. Phased plan: group every fix into 3-4 small phases (for example 1: broken tokens and
   cascade, 2: colour and anti-slop, 3: spacing, symmetry and corners,
   4: responsive and browser QA).

Stop and ask which phase to do first. When editing, change existing rules in place.
Never append an override section to the bottom of the stylesheet.
```

### 11.3 AI slop audit (look, words and code)

```
Audit this browser IDE for AI slop: the generic look, wording and code that AI tools
produce when nobody gives them taste. Research what AI slop looks like in 2026 for
developer tools first, and cite what you found.

Do not change anything yet. Check the running app (screenshots at 1440px and 390px,
light and dark) and the source.

Count how many of these signs the app has, and where:
Visual:
1. Purple/blue gradients, glows, neon, glassmorphism, blurred colour blobs
2. Emoji or sparkle symbols used as icons or bullets
3. Decorative icons on every heading
4. Everything wrapped in a rounded card with a shadow
5. Containers with borders inside containers with borders
6. Pills and tags used for things that are not tags
7. Very round "squircle" corners on everything
8. Thick coloured left-border stripes on notices or cards
9. The default "three features in a row, icon + title + one line" layout
10. Fake charts, stats or activity that show nothing real
11. Fade/slide-in-on-scroll animations with no purpose
12. Colours or radii from outside the design tokens

Words:
13. Hype words: unlock, unleash, supercharge, seamless, effortless, powerful,
    revolutionize, next-level, elevate, game-changer, dive in
14. Vague benefits ("Boost your productivity") instead of what it actually does
15. Em-dashes used as a habit, "It's not just X, it's Y", groups of three adjectives
16. Exclamation marks, "Oops! Something went wrong", generic empty states
17. Placeholder content: Lorem ipsum, John Doe, Acme, fake testimonials or user counts
18. Title Case headings and marketing headings ("Your creative hub")

Code:
19. Functions, options or CSS properties that don't exist (check each against real docs)
20. Dead code, duplicate code, CSS rules that only undo earlier ones
21. Comments that repeat the code; abstractions with one use
22. Defensive noise (?. and || [] on values that can't be missing) and swallowed errors
23. New dependencies a few lines could replace

Output:
1. A table: sign number, YES / A LITTLE / NO, where (file:line or screen), proven or guessed.
2. The total: X of 23 clearly, Y a little.
3. For each YES: the fix, as exact code, CSS or replacement wording.
4. What should be removed outright rather than restyled.
Then stop and ask before fixing.
```

### 11.4 Spacing, margins and alignment audit

```
Audit spacing, margins and alignment in this browser IDE. Do not change anything yet.

Measure, don't eyeball: use the browser (Playwright) to read real box sizes at 360, 390,
768, 1024, 1440 and 1920px, and with the browser text size at 200%.

Check:
1. Every margin, padding and gap is a spacing token (4px steps). List every raw px value
   with file:line.
2. Grouping: space inside a group < space between groups. Labels sit closer to their
   own field than to the one above.
3. Siblings are spaced by the parent (gap or > * + *), not by their own margins. Flag
   doubled margins (a bottom margin followed by a top margin).
4. Equal things get equal space: tree rows, tabs, list rows, cards, menu items.
5. Hover and selected states keep the same padding as the resting state, so text does
   not sit too close to the left edge on hover.
6. Left edges line up across the file tree, tabs, breadcrumbs, editor and panels.
7. Icons and text are centred with each other; icons in buttons look optically centred.
8. Nothing touches or nearly touches a screen or panel edge, especially on phones.
9. Nothing is cut off or causes sideways scrolling at any width. Long file paths break
   or truncate with the full path in a tooltip.
10. Nested corners are concentric (outer = inner + padding).

Output: a numbered list of findings, each with where (file:line, selector, screen and
width), the measured values, the fix, and proven or guessed. Add before/after
screenshots for the top 5. Then stop and ask before fixing.
```

### 11.5 Colour and theme audit

```
Audit colour harmony and readability in this browser IDE, in every built-in theme, in
both light and dark. Do not change anything yet. Research how good VS Code themes
build their colour ramps first.

Check:
1. The menu bar, activity bar, sidebar, tab strip, editor, panels and status bar each
   have a distinct but related tone. On a phone, the screen must not be one flat colour:
   use the theme's second and third colours (60/30/10).
2. One undertone across the neutral ramp, with even lightness steps.
3. Contrast, computed (WCAG 2.1 ratio and APCA Lc), for all text roles, all syntax
   colours on the editor background, selection, find matches, diff lines, error and
   warning squiggles, and control outlines (≥ 3:1).
4. Any texture or pattern behind text: it must not reduce readability, especially in
   light mode.
5. Colours leaking from one theme into another (a token a theme forgot to override).
6. Danger and ok colours that clash with their theme.

Output: a contrast table (theme × mode × pair: ratio, APCA, pass/fail), then findings
with where, problem, exact new hex values, and proven or guessed. Then stop and ask.
```

### 11.6 New-user and first-run audit

```
Audit the first-run experience of this browser IDE as three different new people, each
starting cold in a fresh browser profile with no account and no saved data:
A. Someone who just wants to try code in the browser for 2 minutes.
B. A beginner who has never used an IDE.
C. An experienced developer importing an existing project from a zip or GitHub.

For each person, click through from the first page load and record every step:
what they see, what they would try, where they get stuck or confused, and how long
until they run their first piece of code.

Check:
1. Within 5 seconds, it is clear what the app is and what to do first.
2. There is a clear sign-in or sign-up prompt, but the app is usable without an account.
3. Signed-out users do not see account-only things (a profile, sync status, settings
   that need an account).
4. Nothing needs setup they can't do yet (an API key, a model list, a git token)
   before they can do the basic task. Manual options are shown first.
5. Empty states explain the next step and offer one button.
6. Help exists exactly where people get stuck (for example, a short guide for getting
   an API key, with a dropdown per provider).
7. Not every user is a power user: the default screen is not crowded with features
   only experts need.

Output: for each person, a numbered step-by-step log, the time to first run, and every
friction point marked proven (you hit it) or guessed. Then a ranked list of fixes.
Stop and ask before changing anything.
```

### 11.7 Phone and tablet audit

```
Audit this browser IDE on a phone and a tablet. Use Playwright device emulation for
iPhone 15, a small Android phone (360px) and iPad, in portrait and landscape, in light
and dark.

Check every main screen for:
1. Anything cut off, overlapping or causing sideways scroll.
2. Touch targets smaller than 44×44px.
3. Hover-only features that touch users can't reach.
4. The on-screen keyboard covering the field or editor line being typed in.
5. Panels and the file tree: can they be opened and closed comfortably with a thumb?
6. Text that is too small to read without zooming.
7. Safe areas (the notch and home indicator) respected.

Output: a numbered list with device, screen, a screenshot, the problem and the fix,
each marked proven or guessed. Then stop and ask.
```

### 11.8 Sign-in and account audit

```
Audit sign-in, sign-up, password reset and sign-out in this browser IDE against
current best practice (research NIST SP 800-63B and the OWASP Authentication Cheat
Sheet, and cite them). Do not change anything yet.

Check:
1. Every OAuth redirect stays on the app's own domain. No third-party address is
   visible to the user where it doesn't need to be.
2. Email + password works as an alternative to OAuth.
3. Forms: correct autocomplete attributes, a show-password button, paste allowed,
   no arbitrary character rules, 8-128 characters.
4. Errors are clear and don't reveal whether an email exists.
5. Forgot password and resend confirmation both exist and work end to end.
6. Emails come from the app's own domain, look like the app, and their links point to
   the live domain (not a preview URL).
7. The session is in an HttpOnly, Secure cookie, and sign-out really ends it.
8. Rate limits on sign-in, sign-up and reset.
9. Redirect targets after sign-in can't send users to another site.

Output: a pass/fail table with evidence for each item, proven or guessed, then fixes.
Stop and ask before changing anything.
```

### 11.9 Bug hunt (end to end)

```
Hunt for bugs in this browser IDE by using it like a real person, end to end, from a
fresh browser profile. If you can, run separate fresh agents with no context, each
taking a different path, and compare what they find.

Do these tasks and record everything that breaks:
1. Create a project, add files and folders, rename, move and delete them.
2. Edit a file, reload in the middle, and check unsaved work survives.
3. Close a tab with unsaved changes.
4. Run code; run it again; stop a run that never ends.
5. Import a zip and a GitHub repo; export a zip.
6. Use search, find-and-replace, the command palette and every keyboard shortcut.
7. Open the app in two tabs and edit the same file in both.
8. Go offline in the middle of a task, then come back online.
9. Use emoji, right-to-left text, a 5 MB file and a 10,000-line file.
10. Press buttons twice quickly; go back and forward in the browser; open a deep link cold.
11. Try private mode.
12. Watch the console and network tabs the whole time: errors, warnings, CSP violations,
    duplicate requests, polling while the tab is hidden.

Output: a numbered bug list. For each bug: steps to reproduce, expected vs actual, how
often it happened (for example 3 of 3 tries), severity (data loss / broken / annoying),
and the likely cause with file:line if found. Proven or guessed for each.
Then stop and ask which to fix first.
```

### 11.10 Security audit (before launch)

```
Audit the security of this browser IDE before a public launch. Do not change anything
yet. Mark every finding proven (you demonstrated it) or guessed.

Check:
1. User code never runs on the app's origin. The run/preview frame is on a separate
   registrable domain, sandboxed without allow-same-origin and allow-top-navigation.
   Prove it: from inside the preview, try to read parent.document, the app's cookies,
   localStorage, IndexedDB and OPFS, and to navigate the top window.
2. postMessage: always sends a specific target origin (never "*"), checks e.origin and
   e.source, and validates message shape. Send malformed and wrong-origin messages and
   show they are ignored.
3. Headers on both origins: CSP (no unsafe-eval on the app), HSTS, nosniff,
   frame-ancestors, COOP/COEP, CORP, Permissions-Policy. List each one actually served.
4. Secrets: API keys and git tokens are never readable from user code, never logged,
   never in URLs, and synced only if the user opts in (encrypted server-side).
5. Server routes: CSRF check, rate limit, body size limit, JSON-only, prototype-pollution
   guard and input validation on every mutating route.
6. The proxy/relay: blocks private and local addresses after a real DNS lookup, does not
   follow redirects, allow-lists headers and hosts, and has timeouts and size caps.
7. Imports: zip slip (../, absolute paths), zip bombs, oversized files, SVG/HTML never
   rendered in the app's own page.
8. Nothing runs automatically when a project is opened (install scripts, tasks): a
   "Trust this project?" prompt comes first.
9. Rendering: no innerHTML with outside data; Markdown and terminal output are escaped.
10. Auth: see the sign-in audit; database rules (row-level security) on every table.
11. Dependencies: list them, flag any unnecessary or unmaintained ones, and run
    npm audit.

Output: a table of each check: pass / fail / not checked, evidence, severity, the fix.
List exactly what you could not check. Then stop and ask before changing anything.
```

### 11.11 CSS and code cleanup audit

```
Audit the code quality of this browser IDE's frontend for slop and rot. Do not change
anything yet.

Run a script to count:
1. CSS rules that match nothing in any view (dead rules).
2. Duplicate selectors and rules defined in more than one place.
3. Later rules that only undo an earlier rule (patches on patches).
4. Undefined or unused CSS variables.
5. Raw colours, radii and spacing values outside the tokens.
6. !important uses.
7. Unused JS exports, functions and files.
8. Duplicate logic that an existing helper already does.
9. Empty or log-only catch blocks.
10. Comments that only repeat the code.

Output: the counts (before), a list of each item with file:line, and a plan to fold
fixes into the existing rules (never a new override section), with the expected counts
after. Run the tests and a visual check before and after, and show nothing changed
visually. Then stop and ask before editing.
```

---

## 12. Way of working [Proven]

- One change per branch, opened as a draft pull request, with tests passing before merge. Merge with squash.
- Version the shell: the service worker cache name and `style.css?v=N`.
- Get explicit approval before anything that is risky, external or costly: sending things to people, deleting data, spending money.
- Never commit secrets, backups or personal data. Environment variables live only in the hosting dashboard.

---

## 13. Starter checklist for the IDE

1. [ ] Copy the tokens (3.3–3.7), the theme script (3.8), `contrast.js` and `motion.js`.
2. [ ] Set `data-density="compact"` and `data-corners` base as defaults; switch `--mono` to a coding font.
3. [ ] Register the second domain for the sandbox, and set up both origins' headers (7.1–7.2).
4. [ ] Copy `lib/security.js`, `lib/rate-limit.js` and `lib/relay.js`, then add host allow-lists (7.5).
5. [ ] Copy the auth design (6.4) and RLS patterns (6.5) if you add accounts.
6. [ ] Build the shell layout from 3.7's surface map: menu bar, activity bar, sidebar, tabs, editor, panel, status bar.
7. [ ] Write the isolation tests (9.1) **before** the first "Run" button ships.
8. [ ] Run the review checklists (section 10) on every pull request, using the prompt in 10.6.
9. [ ] Before launch, run the audit prompts in section 11, in the suggested order.
