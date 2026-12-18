# arlint brand assets

The mark is an **Arabic comma (،) whose tail turns into a checkmark**: the Latin-to-Arabic punctuation fix that arlint is best known for, and "lint passed" in one stroke.

## Files

| Folder                                                          | What                                                                                            | Use it for                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `logo/arlint-icon.svg`                                          | Rounded emerald tile with the white mark                                                        | The default logo                                             |
| `logo/arlint-icon-square.svg`                                   | Same, square corners                                                                            | Avatars (GitHub, npm, X), anything that applies its own mask |
| `logo/arlint-icon-small.svg`                                    | Bigger mark, tighter corners                                                                    | 16–48 px (favicons)                                          |
| `logo/arlint-logo-light.svg` / `-dark.svg`                      | Icon + "arlint" wordmark                                                                        | Light and dark backgrounds                                   |
| `logo/arlint-mark*.svg`                                         | Mark only: emerald, white, black                                                                | Embossing, one-colour print, overlays                        |
| `logo/png/`                                                     | Every logo as PNG: icons 16–1024, marks 256–1024, lockups @1x/@2x/@4x, `arlint-icon-512.webp`   | Places that don't take SVG                                   |
| `favicon/`                                                      | `favicon.ico` (16/32/48), `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | A docs site, if there is one later                           |
| `banner/arlint-header-light.svg` / `-dark.svg` (+ PNG/WebP @2x) | 1280×400 README header with a real before/after fix                                             | Top of the README                                            |
| `banner/arlint-social-preview.svg` (+ PNG/WebP)                 | 1280×640                                                                                        | GitHub _Settings → Social preview_, link cards               |

All SVG text is converted to outlines, so the files render the same everywhere with no fonts installed.

## Colours

| Name         | Hex       | Role                                   |
| ------------ | --------- | -------------------------------------- |
| Emerald 700  | `#0B6E4F` | Primary: the tile, the mark            |
| Emerald 900  | `#063D2C` | Wordmark and text on light backgrounds |
| Emerald 950  | `#04241A` | Dark backgrounds                       |
| Green 500    | `#12A150` | Accent on light                        |
| Mint 300     | `#7FE0A8` | Accent on dark                         |
| Mint 50      | `#EEFBF3` | Light surfaces                         |
| Text on dark | `#E9F7EF` | Wordmark on dark backgrounds           |

## Type

- **Wordmark and English:** [Geist](https://vercel.com/font) SemiBold/Regular, letter-spacing -2%
- **Code:** Geist Mono
- **Arabic:** [IBM Plex Sans Arabic](https://github.com/IBM/plex)

All are SIL Open Font License.

## Rules

- Keep clear space around the logo of at least half the tile's height.
- Don't recolour the mark outside the palette, add gradients, shadows or outlines, stretch it, or rotate it.
- The wordmark is always lowercase: **arlint**.
- Below 48 px use `arlint-icon-small` (the favicon files already do).

## README snippet

Put this folder in the repo as `.github/assets/` (or `assets/brand/`; it's not published to npm because `files` is `["dist"]`). Use absolute URLs so the image also shows on npmjs.com, which renders the README outside the repo:

```html
<p align="center">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="
        https://raw.githubusercontent.com/Mohammadabouali-svg/arlint/main/.github/assets/banner/png/arlint-header-dark.png
      "
    />
    <img
      alt="arlint: a linter for Arabic text in locale files and Markdown"
      src="https://raw.githubusercontent.com/Mohammadabouali-svg/arlint/main/.github/assets/banner/png/arlint-header-light.png"
      width="100%"
    />
  </picture>
</p>
```

GitHub switches between the light and dark headers automatically. npm ignores `<source>` and shows the light one.
