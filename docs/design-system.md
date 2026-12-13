# Design system: Nightshade

MoonCode uses the **Nightshade** design system below. It takes precedence over `docs/foundations.md` for everything visual (palette, fonts, shapes, depth). Do not invent another palette, font set or component style. If something is not covered here, derive it from these tokens and rules.

Implementation: the tokens and components live in `src/index.css`; the theme script is inline in `index.html`. Fonts are self-hosted with Fontsource instead of the Google Fonts link (same families), so the IDE works offline.

## 1. Character

Calm, literary and tactile: dusk violet surfaces, rose-pale ink, one pale rose accent and a small touch of antique gold. Elegant condensed serif headings, a clean humanist sans for controls. Rounded, soft "neomorphic" depth: surfaces look gently raised out of the page, inputs look gently pressed in, buttons sink when clicked. Quiet, never loud: no decorative gradients (the faint page ruling in section 5 is the one exception), no glows, no neon, no emoji as icons.

## 2. Non-negotiable rules

1. **Colors only from the tokens** in section 4. Never hard-code another hex, pure `#000` or pure `#fff` for text or surfaces. (The black/white rgba values inside the shadow tokens are part of the system; leave them.)
2. **60-30-10:** ~60% page and card surfaces, ~30% the deep `--primary` (light-mode header band, main buttons), ~10% accent. The gold `--spark` is a tiny highlight only (a key number, an active tag, a streak, a "you" marker), never a large fill.
3. **Both modes:** support light and dark. Default to the visitor's system setting (`prefers-color-scheme`), offer a sun/moon toggle, remember the choice in `localStorage` (key `theme`), and set it on `<html data-theme="dark|light">` **before first paint** (inline script in `<head>`).
4. **Headings use Instrument Serif at weight 400** (it has no bold; never fake bold). UI text uses Source Sans 3. Long reading text may use Newsreader. Numbers and code use Courier Prime.
5. **Layout spacing only in the scale** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 px (margins, gaps, section and card padding). The small inner paddings written into the components in section 5 (e.g. 18px, 20px, 14px) are part of those components; keep them. Content max width 1080px; reading text max 680px.
6. **Shapes:** cards 28px corners, inputs 20px, small items 16px, buttons and chips fully pill-shaped (999px). Avatars are circles.
7. **Accessibility:** body text ≥ 4.5:1 contrast, large text and icons ≥ 3:1 (the tokens already pass; keep text on the surfaces they were made for). Visible focus ring (`2px solid var(--accent)`, offset 2px) on every interactive element; inside the header use `var(--nav-ink)` instead, so it shows on the light-mode band. Hit areas: main controls ≥ 40px tall, compact controls (chips, `.btn-sm`, segmented options) ≥ 32px, and everything ≥ 44px on touch screens (`@media (pointer: coarse)`). Respect `prefers-reduced-motion`. Use real `<button>`, `<label>`, `<dialog>` elements.
8. **Responsive:** must work from 360px phones to wide desktops with no sideways scrolling.
9. **Motion:** 160ms, `cubic-bezier(.22, 1, .36, 1)`. Only color, shadow and tiny press movement; no bouncing or sliding page elements.

## 3. Fonts

Courier Prime (400, 700), Instrument Serif (regular and italic), Newsreader (400–600, with italics), Source Sans 3 (400–700, italic 400–600). The original link:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=Instrument+Serif:ital@0;1&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&family=Source+Sans+3:ital,wght@0,400..700;1,400..600&display=swap" rel="stylesheet">
```

## 4. Tokens (copy exactly; this is the source of truth)

See the first blocks of `src/index.css`, copied exactly from the system: fonts, type scale, spacing, shape, motion, light and dark colors, header (`--nav-*`), neomorphic shadow colors (`--nm-*`), derived lines, and elevation (`--raise-xs` to `--raise-lg`, `--recess`, `--recess-sm`, `--primary-shadow`, `--primary-shadow-hover`, `--primary-press`).

## 5. Base and components (adapt, but keep these values)

In `src/index.css`: base element styles (body with the faint page ruling, headings, links, focus ring, selection, inputs pressed in, range slider, `kbd`, `dialog`) and the components `.lead`, `.section-label`, `.card`, `.btn` (`-primary`, `-ghost`, `-accent-text`, `-quiet`, `-danger`, `-sm`), `.check`, `.hint`, `.field`, `.error-text`, `.chip`, `.segmented`, `.dialog-actions`, `.list`, `.toasts` / `.toast`, `.avatar`, `.spark`, `.spark-pill`, `.progress`, `.stat`, `.num`.

**Theme script** (inline in `<head>`, before the stylesheet renders):

```html
<script>
  (function () {
    var t = null; try { t = localStorage.getItem("theme"); } catch (e) {}
    var dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  })();
</script>
```

The toggle flips `data-theme` and saves `"dark"` or `"light"` to `localStorage.theme`.

## 6. Layout and patterns

- **Header:** sticky bar in `--nav-bg`, 64px tall. Site name (`.brand`) on the left in Instrument Serif; nav links on the right; the light/dark toggle as a `.nav-icon`. On phones (≤600px) the links move into a dropdown panel opened by a `.nav-icon` menu button.
- **Page head (`.page-head`):** an h1, then an italic `.lead` line in Newsreader. A page-level action on the right is optional.
- **Sections:** each starts with a `.section-label` (small caps + hairline), 24px above its content; 64px between sections stacked vertically (48px on phones).
- **Use the width on desktop:** put related cards side by side; never leave one narrow card beside a big empty area. On phones, everything stacks in one column.
- **Primary buttons:** at most one per card or task area. Page-level and destructive actions (Delete, Clear history, Reset) are default `.btn` + `.btn-danger` and always ask for confirmation in a `<dialog>`.
- **Icons:** simple line icons on a 24px grid, `stroke="currentColor"`, stroke-width 1.75–2, round caps and joins, 17–20px in buttons (Lucide matches). No filled or multicolor icons, no emoji.
- **Empty states:** a short serif heading, one muted sentence, one button; `hidden` whenever there is data.
- **Theme toggle:** the icon shows the mode you will switch to (moon while light, sun while dark), with `aria-label="Switch to dark mode"` / `"Switch to light mode"`.
- **Navigation:** the current link has `aria-current="page"`; in-page section links use `aria-current="location"`.
- **Feedback:** success and errors as toasts; field errors as `.error-text` under the field, with `aria-invalid="true"`. Never use color alone.
- **Loading:** a quiet line of `--muted` text or a small spinner in `--accent`; skeleton blocks use `--fill`. No full-screen spinners.

## 7. Adapting to other kinds of projects

- **Tailwind:** keep the CSS variables and map them in the theme (colors, `borderRadius: { sm: 16px, md: 20px, lg: 28px }`, `boxShadow: { raise: var(--raise-md), recess: var(--recess) }`, fonts). Use `[data-theme="dark"]` as the dark variant.
- **Canvas:** resolve tokens to real colors with a probe element and redraw when `data-theme` changes.
- **Charts:** series colors in order `--accent`, `--spark`, `--ok`, `--muted`, `--danger`; gridlines `--line-quiet`; axis text `--muted` at `--t-xs`; tooltips styled like `.toast`.
- **Numbers:** `.num` (Courier Prime, tabular figures).

## 8. Before you finish, check

- Page, cards and controls look right in **both** light and dark mode, with no stray color that isn't a token.
- Headings are Instrument Serif at weight 400, and the fonts actually load.
- At 360px, 768px and 1440px wide: no sideways scroll, nothing clipped, buttons ≥ 40px tall.
- Every interactive element shows the accent focus ring when tabbed to.
- Gold appears only as small highlights; at most one primary button per card or task area.
- On desktop the width is used well.
