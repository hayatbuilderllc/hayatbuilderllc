# Hayat Builder LLC website

Static, multipage HTML/CSS/JS site, generated from one content file, ready to deploy on Vercel.
No framework or build step is needed to serve it; Python 3 is only needed to regenerate pages.

## Structure
```
index.html, about.html, services.html, services/*.html, projects.html, projects/*.html,
process.html, testimonials.html, service-areas.html, blog.html, blog/*.html, contact.html,
free-estimate.html, book-consultation.html, client-login.html, client-dashboard.html,
admin-portal.html, privacy-policy.html, terms-of-use.html, 404.html
assets/css/site.css     design system (colours, type, components, motion, reduced-motion)
assets/js/config.js     public settings: form endpoint, analytics IDs, consultation hours, reviews
assets/js/hours.js      works out open days and times from config.js; the server uses the same file
assets/js/main.js       navigation, mega menu, mobile menu, reveals, gallery + lightbox, helper, consent
assets/css/motion.css  motion + UX layer: page transitions, card spotlight, form polish
assets/css/phone.css   phone layout (820px and below): first screens, menu bar, cards, forms; not loaded into the desktop layout
assets/js/motion.js     motion + UX behaviour: photo slider, mobile action bar (no dependencies, disabled for reduced-motion)
assets/js/home.js       Blueprint-to-Reality (plain JS) + the 3D explorer's markers and side panel
assets/js/house3d.js    the 3D house itself: shapes, textures, light, camera (Three.js); loaded only on request
assets/js/forms.js      estimate builder, consultation booking, quick contact
assets/js/nj-places.js  generated list of real US ZIP codes and New Jersey towns
assets/js/portal.js     admin panel; client login and dashboard (preview only, not built yet)
assets/img/             logo and project photos; the -400/-800/-1200 AVIF and WebP files are generated
assets/fonts/           Manrope and Cormorant Garamond, self-hosted (both SIL Open Font License)
_build/images.py        makes the small photo versions; run it after adding a JPG to assets/img
_build/content.py       ALL company facts, services, projects, FAQs, articles (edit here)
_build/build.py         page templates; run to regenerate every .html, sitemap.xml and robots.txt
api/enquiries.js        checks and saves the website's forms; lists confirmed consultation times
api/admin-data.js       enquiries and bookings for the signed-in admin panel
api/backup.js           daily copy of all enquiries to the private Vercel Blob store (cron in vercel.json)
api/_db.js              connection from these functions to Supabase
api/admin*.js           admin sign-in, sign-out and the protected /admin page (HTML in api/_admin.html)
supabase/migrations/    database tables, access rules and the private file bucket
supabase/functions/     site-api, the Edge Function that is the only way into the database
vercel.json             clean URLs, caching, security headers, redirects
```

## Edit content
1. Change `_build/content.py` (or templates in `_build/build.py`).
2. Run `python3 _build/build.py` from the site root.
3. Preview with clean URLs: `npx serve` and open the address it prints.

Reviews and before/after pairs are added in `assets/js/config.js` (`testimonials`, `beforeAfter`).
Those sections, and the links to them, are left out while the lists are empty. Run the build after changing them.

Consultation hours, holidays and other closed dates are in `consultationHours` in `assets/js/config.js`.
No rebuild is needed for these.

ZIP codes and New Jersey towns come from `assets/js/nj-places.js`. Refresh them about once a year with
`pip install zipcodes && python3 _build/nj_places.py`, then run the build.

Write internal links with `.html` in the templates: the build turns them into the clean URLs Vercel serves.

## Deploy (staging first)
1. Push this folder to a new branch of the Hayat repository (keep the current site as a backup).
2. Import into Vercel as a preview deployment. No build command; output directory is the root.
3. Set the production domain in `_build/content.py` (`base_url`, currently `https://www.njhomerenovation.com`), rebuild, redeploy.
4. Submit `sitemap.xml` in Google Search Console.

## Admin panel
`/admin` is served by `api/admin.js` only to a signed-in browser; everyone else is sent to `/admin-portal`.
Set `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in Vercel, then redeploy. Without them nobody can sign in.
`ADMIN_PASSWORD` is only the starting password. "Change password" in the panel stores a salted hash in the project's private
Vercel Blob store (`admin/password-production.json`), which replaces it at once and stays through redeploys.
Forgotten password: set a strong `ADMIN_PASSWORD`, delete that file in Vercel under Storage, then redeploy.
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

## Honest-by-default behaviour
- Forms open WhatsApp with the details filled in; the visitor presses send there, so the page never claims delivery. Email and copy are offered as well.
- The client login says the portal is not connected; its dashboard is a labelled sample-data preview.
- The "Questions?" helper is pre-written answers, labelled as not AI. No AI key is configured.
- Analytics load only when an ID is set and the visitor accepts the consent banner; leads are tracked only when a request was really saved.
