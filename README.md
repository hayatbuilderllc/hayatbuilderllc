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
assets/js/config.js     public settings: form endpoint, Supabase public keys, analytics IDs, hours, reviews
assets/js/main.js       navigation, mega menu, mobile menu, reveals, gallery + lightbox, helper, consent
assets/css/motion.css  motion + UX layer: page transitions, card spotlight, form polish
assets/css/phone.css   phone layout (820px and below): first screens, menu bar, cards, forms; not loaded into the desktop layout
assets/js/motion.js     motion + UX behaviour: photo slider, mobile action bar (no dependencies, disabled for reduced-motion)
assets/js/home.js       Blueprint-to-Reality (plain JS) + the 3D explorer's markers and side panel
assets/js/house3d.js    the 3D house itself: shapes, textures, light, camera (Three.js); loaded only on request
assets/js/forms.js      estimate builder, consultation booking, quick contact
assets/js/nj-places.js  generated list of real US ZIP codes and New Jersey towns
assets/js/portal.js     client login / dashboard / admin (Supabase when configured)
assets/img/             logo and project photos; the -400/-800/-1200 AVIF and WebP files are generated
assets/fonts/           Manrope and Cormorant Garamond, self-hosted (both SIL Open Font License)
_build/images.py        makes the small photo versions; run it after adding a JPG to assets/img
_build/content.py       ALL company facts, services, projects, FAQs, articles (edit here)
_build/build.py         page templates; run to regenerate every .html, sitemap.xml and robots.txt
api/enquiries.js        Vercel function: stores forms in Supabase, uploads files, emails via Resend
api/admin*.js           admin sign-in, sign-out and the protected /admin page (HTML in api/_admin.html)
supabase/migrations/    database schema, indexes, row-level security, storage buckets, audit log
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

## Turn on the backend
1. Create a Supabase project (staging first). Apply `supabase/migrations/*.sql`.
2. In Vercel env vars set the values from `.env.example` (service-role and Resend keys are server-only).
3. Remove `/api/enquiries.js` from `.vercelignore` (it is not deployed while unused), and allow the Supabase
   address and script in the Content-Security-Policy (`write_csp` in `_build/build.py`), then rebuild.
   Analytics IDs need the same: the policy blocks every outside script until it is allowed there.
   In `assets/js/config.js` set `formEndpoint: "/api/enquiries"`, `supabaseUrl`, `supabaseAnonKey`.
4. Create staff users in Supabase Auth and set `profiles.role` to `admin` or `staff`.
5. Test every form end to end (stored row, company email, customer email) before launch.

## Honest-by-default behaviour
- Forms open WhatsApp with the details filled in; the visitor presses send there, so the page never claims delivery. Email and copy are offered as well.
- Without Supabase, login says the portal is not connected; dashboards show a labelled sample-data preview.
- The "Questions?" helper is pre-written answers, labelled as not AI. No AI key is configured.
- Analytics load only when an ID is set and the visitor accepts the consent banner; leads are tracked only on a real successful submission.
