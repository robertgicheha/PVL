# Design direction

## References
1. **Construction landing page (supplied):** rounded static hero with a house and large headline, bento "about" cards (navy, blue, light statistic card), a facts strip, and soft service cards with a side introduction.
2. **Gradient product cards (supplied, iconly.pro):** dark-to-colour gradient tiles with oversized artwork and a small arrow link. Used for the four planning tools.

The references guide layout and mood. Their text, images, artwork, prices and figures are not reused. The second reference's 3D artwork is replaced with our own line icons.
The pricing-package row in reference 1 is deliberately left out, because Pawil has not published package prices.

Pinterest itself could not be searched directly. General 2026 construction-design roundups support the same direction: large imagery, clear calls to action and modular layouts.

## System
| Token | Value | Use |
|---|---|---|
| brand-500 | `#0B9EE1` | Pawil blue from the current site: decoration and focus rings |
| brand-700 | `#076D9E` | Buttons, links and text. The brighter blue is too light for small text on white (WCAG AA) |
| ink | `#0F1B2D` | Headings, dark cards, footer |
| mist | `#F4F6FA` | Card background |

- Type: Manrope, self-hosted (no request to Google Fonts).
- Corners: 24 px cards, 12 px buttons.
- Imagery: Pawil's own project photos and visuals, converted to WebP at 640 and 1280 px.
- Mobile: sticky Call and Quote bar, floating WhatsApp button.
- Every figure on the home page is counted from the database.
