# Testing report — 21 December 2026

Tested on a local static server with headless Chrome (Puppeteer) and Lighthouse 12 (mobile emulation).

## Passed
| Check | Result |
|---|---|
| All 26 HTML pages load at 1440px and 375px | No page errors, no broken assets |
| Horizontal overflow at 375px and 1440px | None on any page |
| Internal links (27 unique targets) | All return 200 |
| One H1 per page | Yes (admin hidden panels use H2) |
| Estimate builder, 10 steps | Required choices, ZIP format, non-NJ ZIP warning, min-length details, email/phone validation, consent, review summary, reference number, service pre-filled from `?service=` |
| Estimate / contact with a form endpoint (mock server) | POST sent; first attempt failed (500) and automatic retry succeeded; success message shown; `generate_lead` event fired only after success |
| Forms without an endpoint | Show "not sent yet" with reference, email, WhatsApp and copy options; no lead event |
| Booking | Calendar limits days to configured hours and horizon, Eastern Time labels, validation, request hand-off |
| Gallery | Category filter, empty-category state, search, lightbox open / arrow keys / Escape / swipe |
| Mega menu | Opens on click and hover, closes on Escape and outside click |
| Mobile menu | Opens, traps focus, closes on Escape |
| Blueprint-to-Reality | Scrubs forward and back with scroll, ends on a real project photo labelled as such; static fallback for reduced motion |
| 3D explorer | Loads only on click, rotate / zoom / reset, each of the 6 hotspots moves the camera to its part and links to its service page; an up or down swipe on a phone still scrolls the page |
| Client login without backend | Clear "not connected" message; password reset explains the same |
| Admin preview | Status filter, search, status change (labelled not saved), Copy CSV |
| Database migration | Parses as valid PostgreSQL (93 statements) |

## Lighthouse (mobile emulation, local server)
| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 93 | 100 | 96* | 100 |
| Free estimate | 92 | 100 | 100 | 100 |
| Projects | 90 | 100 | 100 | 100 |
| Concrete driveways | 92 | 100 | 100 | 100 |
| About | 91 | 100 | 100 | 100 |
| Book consultation | 92 | 100 | 100 | 100 |

\* Only because the test sandbox blocks the GSAP CDN; not expected in production. Scores after fixes; re-run on the real deployment.

## Not tested (needs credentials or live services)
- `api/enquiries.js` against real Supabase, Storage and Resend (written, not executed).
- Real email delivery, database storage, double-booking constraint, login, password recovery, row-level security.
- Google Analytics / GTM / Meta Pixel (no IDs supplied).
- Real-device Safari / iOS testing.
