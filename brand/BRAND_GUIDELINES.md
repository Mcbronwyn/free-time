# Free Time — Brand & Logo Guidelines

## 1. The logo

- **Idea:** Two pill-rounded schedule blocks and a circular friend-avatar dot click together into a playful uppercase **F** — echoing how friends drop into shared free time on the weekly board.
- **Versions:**
  - **Horizontal lockup** (primary): `brand/logo/free-time-horizontal-color.svg` · `free-time-horizontal-on-dark.svg`
  - **Stacked lockup:** `brand/logo/free-time-stacked-color.svg` · `free-time-stacked-on-dark.svg`
  - **Symbol only:** `brand/logo/free-time-symbol-color.svg` · `free-time-symbol-on-dark.svg` · `free-time-symbol-white-thinned.svg`
  - **Small-size cut (16–24 px):** `brand/logo/free-time-symbol-small.svg` (wider 22-unit channels and bolder primitives for tiny tabs)
  - **Wordmark only:** `brand/logo/free-time-wordmark-ink.svg` · `free-time-wordmark-white.svg`
- **Web & PWA icons:** Deployed directly in `public/` (`favicon.svg`, `favicon.ico`, `favicon-16.png`, `favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest`).
- **One-colour & PNG exports:** `brand/logo/variants/`

## 2. Clear space

Keep a clear zone of **1 × D** around all four sides of the logo, where **D** is the diameter of the circular friend dot in the symbol (60 units on the 256-unit symbol canvas, or ~25% of the symbol's height). This zone scales proportionally with the logo.

## 3. Minimum size

| Version | Screen | Print |
|---|---|---|
| Horizontal lockup | 112 px wide | 28 mm wide |
| Stacked lockup | 72 px wide | 18 mm wide |
| Symbol only | 24 px (use `free-time-symbol-small.svg` or `favicon.svg` at 16–23 px) | 6 mm |

## 4. Colour palette

### Primary

| Name | HEX | RGB | CMYK (approx.) | Pantone (approx.) | Role |
|---|---|---|---|---|---|
| **Hangout Violet** | `#7C3AED` | `124, 58, 237` | `66, 76, 0, 0` | `2665 C` | Schedule pills, app-icon tile, primary UI actions |
| **Friend Coral** | `#E8455A` | `232, 69, 90` | `0, 84, 54, 0` | `1787 C` | Circular friend dot on light surfaces, warm accent |
| **Deep Ink** | `#0F172A` | `15, 23, 42` | `86, 74, 53, 66` | `532 C` | Wordmark, headings, one-colour dark mark |

### Supporting surfaces & dark mode

| Name | HEX | RGB | Role |
|---|---|---|---|
| **Lavender Mist** | `#F3F0FA` | `243, 240, 250` | App canvas background |
| **Night Plum** | `#1E1038` | `30, 16, 56` | Dark-mode surfaces & social banners |
| **Coral Glow** | `#FB7185` | `251, 113, 133` | Circular friend dot on dark surfaces (`6.58 : 1` on Night Plum) |

### Contrast & approved logo/background pairs

- **Light surfaces (`#FFFFFF` / `#F3F0FA`):** Full-colour lockup/symbol (Hangout Violet `5.70 : 1` / `5.06 : 1`, Friend Coral `3.87 : 1` on white, Deep Ink `17.85 : 1`), or one-colour Hangout Violet / Black.
- **Hangout Violet (`#7C3AED`) tiles (navbar badge, app icon, favicon):** Use the **reversed all-white thinned symbol** (`5.70 : 1`). Do **not** place Friend Coral directly on Hangout Violet (`1.47 : 1` contrast — vibrates).
- **Dark surfaces (`#1E1038` / `#0F172A`):** Use `*-on-dark.svg` (white pills + Coral Glow dot) or one-colour white.

*(Pantone and CMYK matches are visual approximations — verify against a physical swatch book before commercial print runs.)*

## 5. Typography

- **Logo wordmark:** Custom-constructed geometric sans vector paths (no live `<text>` dependency; never recreate by typing).
- **UI & headlines:** **Inter** (Regular 400, Medium 500, SemiBold 600, Bold 700 — open SIL OFL licence via Google Fonts).
- **System fallback stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`.

## 6. Usage don'ts

- Don't stretch, squash, tilt, or rearrange the three primitives or lockup spacing.
- Don't place Friend Coral (`#E8455A`) directly on Hangout Violet (`#7C3AED`).
- Don't add drop shadows, outer strokes, glows, or gradients to the mark.
- Don't type "Free Time" next to the symbol in a substitute font when a lockup master exists.
- Don't place the full-colour mark on busy photos without a solid white, Lavender Mist, or Night Plum container.

## 7. Notes & clearance

- All master SVGs are 100% vector paths with zero embedded fonts, rasters, or filters (`svg_audit.py`: 99–100/100).
- Reversed white symbols are optically thinned by 3% (`1.5` units on a `256` canvas) to prevent irradiation bloom on dark/violet tiles.
- Before any public commercial launch, perform a formal trademark database search and reverse-image search (automated design tools cannot provide legal clearance).
