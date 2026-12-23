# Hayat Builder LLC website

Static, multipage HTML/CSS/JS site. Vercel builds it with Python 3 (no packages) from `_build/content.py` plus what the owner
published in the admin panel. The pages are not in this repository: they are made in `dist/`, the only folder that is public.

## Structure
```
assets/css/site.css     design system (colours, type, components, motion, reduced-motion)
assets/js/config.js     public settings: form endpoint, analytics IDs; the build adds contact details and hours
assets/js/hours.js      works out open days and times; the server uses the same file
assets/js/main.js       navigation, mega menu, mobile menu, reveals, gallery + lightbox, helper, consent
assets/css/motion.css  motion + UX layer: page transitions, card spotlight, form polish
assets/css/phone.css   phone layout (820px and below): first screens, menu bar, cards, forms; not loaded into the desktop layout
assets/js/motion.js     motion + UX behaviour: photo slider, mobile action bar (no dependencies, disabled for reduced-motion)
assets/js/home.js       Blueprint-to-Reality (plain JS) + the 3D explorer's markers and side panel
assets/js/house3d.js    the 3D house itself: shapes, textures, light, camera (Three.js); loaded only on request
assets/js/forms.js      estimate builder, consultation booking, quick contact
assets/js/nj-places.js  generated list of real US ZIP codes and New Jersey towns
assets/js/editor.js     website editor in the admin panel (styles in assets/css/editor.css)
assets/js/sheet.js      "Google Sheets" section of the admin panel
assets/js/portal.js     admin panel; client login and dashboard (preview only, not built yet)
assets/img/             logo and project photos; the -400/-800/-1200 AVIF and WebP files are generated
assets/img/build-stage-* computer pictures for the Blueprint to Reality section; same viewpoint as build-finished.jpg
assets/fonts/           Manrope and Cormorant Garamond, self-hosted (both SIL Open Font License)
_build/images.py        makes the small photo versions; run it after adding a JPG to assets/img
_build/content.py       starting content: company facts, services, projects, FAQs, articles, hours
_build/schema.py        what the website editor can change, with every starting text
_build/build.py         page templates; makes dist/, api/_admin.html, api/_content.json and the policy in vercel.json
api/enquiries.js        checks and saves the website's forms; lists confirmed consultation times
api/admin-data.js       enquiries and bookings for the signed-in admin panel
api/admin-sheet.js      "Google Sheets" in the admin panel: connect the owner's sheet, bring it up to date (logic in api/_sheet.js)
api/_lead-sheet.gs      the script the owner pastes into their own Google account; it makes the sheet and writes the rows
api/backup.js           daily copy of all enquiries to the private Vercel Blob store (cron in vercel.json)
api/admin-content.js    website editor: save, preview, publish, bring back a version (checks in api/_content.js)
api/site_preview.py     draft pages for the editor's preview
api/_db.js              connection from these functions to Supabase
api/admin*.js           admin sign-in, sign-out and the protected /admin page (HTML in api/_admin.html)
supabase/migrations/    database tables, access rules and the private file bucket
supabase/functions/     site-api, the Edge Function that is the only way into the database
vercel.json             clean URLs, caching, security headers, redirects
```

## Edit content
The owner edits the site in the admin panel under "Edit website". In code:
1. Change `_build/content.py`, `_build/schema.py` or the templates in `_build/build.py`.
2. Run `python3 _build/build.py` from the site root and commit `api/_admin.html`, `api/_content.json` and `vercel.json` if they changed.
   A deployment with an old copy of these stops with a message.
3. Preview with `npx serve dist`.

## Website editor
- Drafts and published versions are in the Supabase tables `site_drafts` and `site_versions`. They hold only what differs from the
  starting content, so a change in code still shows wherever the owner has not edited that part.
- Publish saves a version, then calls a Vercel Deploy Hook. The build reads the newest version and makes static pages, so visitors and
  Google never depend on the database. If the database or the build fails, the live site stays as it was.
- The Deploy Hook link is pasted once in the panel ("Connect publishing") and kept in the private Blob store (`admin/publish-link-production.json`).
- New photos are made small in the browser and kept in the public `site-photos` bucket. The build copies the used ones into `dist/`.
- Preview deployments have their own drafts and versions, and never change the live site.
- Everything typed is stored as plain text, checked in `api/_content.js` and escaped by the build.
- Like customer details, the editor is locked until the starting password has been changed.
- To add an editable text: add a field in `_build/schema.py` and use it in the template as `TX["section"]["key"]`.
- Not editable there: legal pages, colours, fonts, and the fixed wording of the forms.

ZIP codes and New Jersey towns come from `assets/js/nj-places.js`. Refresh them about once a year with
`pip install zipcodes && python3 _build/nj_places.py`, then run the build.

Write internal links with `.html` in the templates: the build turns them into the clean URLs Vercel serves.

## Deploy (staging first)
1. Push this folder to a new branch of the Hayat repository (keep the current site as a backup).
2. Import into Vercel as a preview deployment. The build command and output folder are in `vercel.json`.
3. Set the production domain in `_build/content.py` (`base_url`, currently `https://www.njhomerenovation.com`), rebuild, redeploy.
4. Submit `sitemap.xml` in Google Search Console.

## Admin panel
`/admin` is served by `api/admin.js` only to a signed-in browser; everyone else is sent to `/admin-portal`.
Set `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in Vercel, then redeploy. Without them nobody can sign in.
`ADMIN_PASSWORD` is only the starting password. "Change password" in the panel stores a salted hash in the project's private
Vercel Blob store (`admin/password-production.json`), which replaces it at once and stays through redeploys.
Forgotten password: set a strong `ADMIN_PASSWORD`, delete that file in Vercel under Storage, then redeploy.
After 5 wrong passwords from one address in 15 minutes, sign-in is refused. The count is in the `login_attempts` table, so all server copies
share it; if the database cannot be reached, each copy counts for itself. New passwords that are easy to guess are refused.
Never put an `admin.html` in the site root (`.vercelignore` blocks it as a safeguard).

## Backend
Supabase project `hayat-builder` (`xiqdfcmnftkczchhbknw`, free plan). Forms go browser → `api/enquiries.js` → `site-api` Edge Function → database.
- The tables have row-level security and no policies, so the public Supabase key opens nothing. `site-api` only answers calls with
  `SITE_API_KEY` (a Vercel variable). To replace it: add the SHA-256 of a new key to `site_keys`, change it in Vercel, redeploy, delete the old hash.
- Every row has an `environment`. Preview deployments save and show only `preview` rows, never live ones.
- WhatsApp opens whether or not saving works. At most 5 requests per visitor in 10 minutes and 300 a day are saved.
- Photos and plans go from the browser into the private `enquiry-files` bucket through one-time links. The panel opens them with links that last 10 minutes.
- A consultation time is taken once a booking is set to Confirmed in the panel. The database refuses two confirmed bookings at the same time.
- The panel shows customer details only after the starting password has been changed.
- Backups: `backups/production/` in the Vercel Blob store, one file a day, last 14 kept. Photos are not included.
- After changing `supabase/functions/site-api`, deploy it to Supabase. After changing the Supabase project, update `SUPABASE_URL` in `_build/build.py` and rebuild.
- Analytics IDs need their address allowed in the Content-Security-Policy (`write_csp` in `_build/build.py`).

## Google Sheet of leads
- The database stays the main store. After a lead is saved, `api/_sheet.js` sends it to a Google Apps Script web app in the owner's
  account, which writes one row in a private sheet it made there. No Google password or key is kept here.
- The owner connects it once in the panel. The script's link and its private key are in the private Blob store (`admin/google-sheet-production.json`).
- `sheet_state` on `enquiries` and `bookings` marks what still has to be sent. If Google cannot be reached, rows go with the next lead,
  the next time the panel is opened, or the daily backup. Visitors never wait for it.
- Contacted / Not contacted works both ways for enquiries. Bookings only go from the panel to the sheet. Notes stay in the sheet.
- Visitors' text is written as plain text, so it cannot run as a formula.
- After changing `api/_lead-sheet.gs`, the owner has to paste it again and deploy a new version.

## Honest-by-default behaviour
- Forms open WhatsApp with the details filled in; the visitor presses send there, so the page never claims delivery. Email and copy are offered as well.
- The client login says the portal is not connected; its dashboard is a labelled sample-data preview.
- The "Questions?" helper is pre-written answers, labelled as not AI. No AI key is configured.
- Analytics load only when an ID is set and the visitor accepts the consent banner; leads are tracked only when a request was really saved.
