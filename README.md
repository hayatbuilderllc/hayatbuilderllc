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
assets/css/motion.css  motion + UX layer: page transitions, card spotlight, mobile action bar, form polish
assets/js/motion.js     motion + UX behaviour (no dependencies, disabled for reduced-motion)
assets/js/home.js       Blueprint-to-Reality (GSAP ScrollTrigger) + 3D house explorer (Three.js, lazy)
assets/js/forms.js      estimate builder, consultation booking, quick contact
assets/js/portal.js     client login / dashboard / admin (Supabase when configured)
assets/img/             original Hayat Builder logo and project photos (JPG + WebP)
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
3. Preview: `python3 -m http.server` and open http://localhost:8000.

Reviews and before/after pairs are added in `assets/js/config.js` (`testimonials`, `beforeAfter`).
Those sections stay hidden or show a "coming soon" state while the lists are empty.

## Deploy (staging first)
1. Push this folder to a new branch of the Hayat repository (keep the current site as a backup).
2. Import into Vercel as a preview deployment. No build command; output directory is the root.
3. Set the production domain in `_build/content.py` (`base_url`, currently assumed `https://hayatbuilderllc.com`), rebuild, redeploy.
4. Submit `sitemap.xml` in Google Search Console.

## Admin panel
`/admin` is served by `api/admin.js` only to a signed-in browser; everyone else is sent to `/admin-portal`.
Set `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in Vercel, then redeploy. Without them nobody can sign in.
Never put an `admin.html` in the site root (`.vercelignore` blocks it as a safeguard).

## Turn on the backend
1. Create a Supabase project (staging first). Apply `supabase/migrations/*.sql`.
2. In Vercel env vars set the values from `.env.example` (service-role and Resend keys are server-only).
3. In `assets/js/config.js` set `formEndpoint: "/api/enquiries"`, `supabaseUrl`, `supabaseAnonKey`.
4. Create staff users in Supabase Auth and set `profiles.role` to `admin` or `staff`.
5. Test every form end to end (stored row, company email, customer email) before launch.

## Honest-by-default behaviour
- Without a form endpoint, forms never claim success: they give a reference and offer email / WhatsApp / copy.
- Without Supabase, login says the portal is not connected; dashboards show a labelled sample-data preview.
- The "Questions?" helper is pre-written answers, labelled as not AI. No AI key is configured.
- Analytics load only when an ID is set and the visitor accepts the consent banner; leads are tracked only on a real successful submission.
