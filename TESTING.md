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
| Saving a request (23 December 2026, real functions, in-memory database) | Contact, home, estimate and booking forms open WhatsApp and save; a file upload is confirmed; with the database down WhatsApp still opens and nothing false is claimed; `generate_lead` fires only after a save |
| Server checks | Unknown ZIP, short phone, missing consent, wrong file type, Sunday, Christmas, today, 5 PM and off-hour times are refused |
| Booking | Calendar limits days to configured hours and horizon, Eastern Time labels, validation, request hand-off |
| Gallery | Category filter, empty-category state, search, lightbox open / arrow keys / Escape / swipe |
| Mega menu | Opens on click and hover, closes on Escape and outside click |
| Mobile menu | Opens, traps focus, closes on Escape |
| Blueprint-to-Reality | Scrubs forward and back with scroll, ends on a real project photo labelled as such; static fallback for reduced motion |
| 3D explorer | Loads only on click, rotate / zoom / reset, each of the 6 hotspots moves the camera to its part and links to its service page; an up or down swipe on a phone still scrolls the page |
| Client login without backend | Clear "not connected" message; password reset explains the same |
| Admin panel | Locked with the starting password and when signed out; search, status, notes, files, delete, Copy CSV; a second confirmed booking at the same time is refused and the time shows as booked on the calendar |
| Website editor (23 December 2026, phone size, real functions, in-memory database) | Locked with the starting password; edit, add a service, upload a photo, reorder, preview, publish, bring back an earlier version; unfinished entries and a wrong Vercel link are refused; edits from two devices do not overwrite each other; typed HTML shows as text; 40 random bad inputs build without errors |
| Website editor on the Vercel preview (real database and photo storage) | Sign-in lock, draft save, photo upload, draft preview, publish, and the next build showing the published text and photo; the live site's content is untouched |
| Google Sheet of leads (23 December 2026, real functions, real Postgres, Google's side imitated) | Locked when signed out; wrong link, wrong script and no access are explained; each form adds one row, never two; `=`, `+` and `-` stay text; status follows both ways; with Google down the visitor notices nothing and the row arrives later; a deleted sheet is made again with every lead |
| Full check (23 December 2026) | Every page of the live site at desktop and phone size: no script errors, broken images, dead links or sideways scrolling. On a local copy with a real Postgres: 96 server checks (sign-in, forged sessions, forms, bookings, files, editor, wrong links) and every form plus the admin panel in a browser |
| Sign-in limit | 20 sign-in tries at once from one address: at most 5 passwords are checked; works across server copies; with the database down the owner can still sign in |
| Starting content | The built pages show the same as before the editor was added |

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
- Client login and password recovery (the client portal is not built yet).
- Google Analytics / GTM / Meta Pixel (no IDs supplied).
- The Google Sheet script inside a real Google account (needs the owner to connect it).
- Real-device Safari / iOS testing.
