# MoonCode Design System

Single source of truth for MoonCode's visual tokens and layout rules ([`src/index.css`](../src/index.css)).

## Palette

| Role | Dark (`data-theme="dark"`) | Light (`data-theme="light"`) |
| --- | --- | --- |
| Page canvas (`--bg`) | `#171719` (Black Diamond) | `#e8fdff` (Milky Quartz) |
| Pane surface (`--surface`) | `#1f252c` | `#f5feff` |
| Raised control (`--raised`) | `#28333e` | `#ffffff` |
| Quiet fill (`--fill`) | `#242d37` | `#d8ecef` |
| Header / Status band (`--nav-bg`) | `#23303b` | `#364958` (Odyssey) |
| Primary action (`--primary`) | `#e7cb9c` (Electrum) | `#364958` (Odyssey) |
| Accent / Focus (`--accent`) | `#89a6b8` (Pewter Blue) | `#2c5670` |
| Highlight (`--spark`) | `#e7cb9c` (Electrum) | `#745c4e` (Criollo Cacao) |

## Typography

- **UI:** `Source Sans 3` (self-hosted, weights 400–700). Sentence-case section headers, no negative kerning, no decorative serif headings.
- **Code & aligned numbers:** `JetBrains Mono` (self-hosted variable font) for editor text, terminal, line/column readouts, and diff counts.

## Grid, Radii & Controls

- **Spacing:** 4px / 8px Swiss grid (`--s1: 4px` through `--s9: 96px`).
- **Concentric radii:** `--r-lg: 12px` (panes/dialogs), `--r-md: 8px` (cards/segmented controls), `--r-sm: 6px` (buttons/inputs/tabs), `--r-xs: 4px` (nested items/badges).
- **Control heights:** 32px (`--ctl-h`) / 40px on desktop; at least 44×44px under `@media (pointer: coarse)`.
- **Borders & contrast:** 1px borders everywhere (2px focus rings only); `--line-control` meets `>= 3:1` contrast against surfaces in both modes.
- **Motion:** 150ms ease-out transitions, shared-element active indicators (`layoutId`), skeleton loading placeholders, and full `prefers-reduced-motion` support.
