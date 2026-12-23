#!/usr/bin/env python3
"""Generates the Hayat Builder site into dist/ from content.py plus what the owner published in the admin panel.
Run:  python3 _build/build.py   (from the site root). Vercel runs the same command for every deployment.
Also refreshes api/_admin.html, api/_content.json and the policy in vercel.json: commit those when they change."""
import base64, copy, datetime, glob, hashlib, html, json, os, re, shutil, sys, time, urllib.request
import content as start
import schema
from content import IMG, CATEGORIES

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
SUPABASE_URL = "https://xiqdfcmnftkczchhbknw.supabase.co"
PHOTO_URL = SUPABASE_URL + "/storage/v1/object/public/site-photos/"  # where photos added in the editor are kept
E = html.escape

def rich(text):
    """A heading typed in the editor: always escaped, then *stars* become the accent style."""
    return re.sub(r"\*([^*\n]+)\*", r"<em>\1</em>", E(text, quote=False))
def paragraphs(text):
    return [t.strip() for t in re.split(r"\n\s*\n", text) if t.strip()]
def rows(text):
    return [t.strip() for t in text.split("\n") if t.strip()]

# ---------- content: the starting values with the owner's changes on top ----------
def defaults(fields):
    return {f["key"]: copy.deepcopy(f["default"]) for f in fields}

def merged(changes):
    """Every section of the editor with its current value. Parts that no longer exist are ignored."""
    out = {}
    for sec in schema.SECTIONS:
        out[sec["key"]] = defaults(sec["fields"])
        for k, v in (changes.get(sec["key"]) or {}).items():
            if k in out[sec["key"]]: out[sec["key"]][k] = v
    return out

def tel(phone):
    d = re.sub(r"\D", "", phone)
    return "1" + d if len(d) == 10 else d

def apply(changes, preview=None):
    """Load the content the pages are made from. preview: the ending for links when the pages are a draft preview."""
    global SITE, TX, SERVICES, SHOWN, PROJECTS, POSTS, GALLERY, REVIEWS, COMPARE, WHY, PROCESS, ORDER, UPLOADS, SWAPS, HOURS, PREVIEW, PAGES, ONLY, FILES
    PREVIEW, PAGES, ONLY, FILES = preview, [], None, {}
    c = merged(changes)
    UPLOADS = {k: v for k, v in (changes.get("photos") or {}).items() if re.fullmatch(r"u_[0-9a-f]{16}", k)}
    TX = c

    SITE = dict(start.SITE)
    new = c["contact"]
    old_tel, lic = tel(SITE["phone"]), "13VH13817900"
    # Contact details also appear inside texts and page descriptions, so finish() swaps them in every page.
    SWAPS = []
    if new["phone"] != SITE["phone"]: SWAPS += [(E(SITE["phone"]), E(new["phone"])), ("+" + old_tel, "+" + tel(new["phone"])), ("+1-732-642-9879", "+" + tel(new["phone"]))]
    if new["email"] != SITE["email"]: SWAPS.append((E(SITE["email"]), E(new["email"])))
    if new["license"] != lic: SWAPS.append((lic, E(new["license"])))
    SITE.update(area=new["area"])

    original = {s["slug"]: s for s in start.SERVICES}
    for sec in ("services", "projects", "posts"):  # new entries get their address when they are published
        for i, it in enumerate(c[sec]["items"]): it["slug"] = it.get("slug") or f"new-{i + 1}"
    SERVICES = []
    for it in c["services"]["items"]:
        o = original.get(it["slug"], {})
        s = {**o, "slug": it["slug"], "name": it["name"], "h1": it["name"], "icon": it["icon"], "short": it["short"], "intro": it["intro"], "show": it["show"],
             "img": it["img"], "card": it["card"], "fig": it["side"], "wide": "fig" in o, "img2": o.get("img2", it["side"]), "figcap": it["figcap"], "cat": o.get("cat"),
             "body": paragraphs(it["body"]), "benefits": rows(it["benefits"]), "faqs": [(q["q"], q["a"]) for q in it["faqs"]]}
        if it["name"] != o.get("name"): s["title"] = f'{it["name"]} in New Jersey | Hayat Builder LLC'
        if it["short"] != o.get("short") or "desc" not in s: s["desc"] = it["short"]
        SERVICES.append(s)
    # The original pages are linked from the 3D house, so they always exist.
    SERVICES += [{**s, "show": False, "fig": s.get("fig", s["img2"]), "wide": "fig" in s, "card": s.get("card", s["img"]), "figcap": s.get("figcap", "")}
                 for k, s in original.items() if k not in {x["slug"] for x in SERVICES}]
    SHOWN = [s for s in SERVICES if s["show"]]

    PROJECTS = [{**p, "category": (p["tags"] or ["Project"])[0], "description": paragraphs(p["description"]), "scope": rows(p["scope"])} for p in c["projects"]["items"] if p["show"]]
    GALLERY = c["gallery"]["items"]
    REVIEWS, COMPARE = c["reviews"]["items"], c["compare"]["items"]
    WHY = [(ic, i["title"], i["text"]) for (ic, _, _), i in zip(start.WHY, c["why"]["items"])]
    PROCESS = [(ic, i["title"], i["text"], i["photo"]) for (ic, _, _), i in zip(start.PROCESS, c["process"]["items"])]
    POSTS = [p for p in c["posts"]["items"] if p["show"]]
    ids = [i for i, _ in schema.LAYOUT]
    ORDER = [x["id"] for x in c["layout"]["home"] if x["show"] and x["id"] in ids]
    ORDER += [i for i in ids if i not in {x["id"] for x in c["layout"]["home"]}]  # parts added to the site later
    h = c["hours"]
    HOURS = {**h, **{k: int(h[k]) for k in ("slotMinutes", "leadDays", "horizonDays")}}

def photo(key):
    """(file name, description, width, height). A photo that is gone falls back to the main house photo."""
    if key in UPLOADS:
        u = UPLOADS[key]
        return key, u["alt"], u["w"], u["h"]
    return IMG.get(key) or IMG["front_wide"]
def photo_dir(key, R):
    return PHOTO_URL if PREVIEW is not None and key in UPLOADS else R + "assets/img/"

def finish(doc, R):
    """Link straight to the final URLs (vercel.json has cleanUrls), and version CSS/JS because they are cached for a year."""
    def link(m):
        path = m[1] if m[1] != "index" else ""
        if PREVIEW is not None:
            q, _, frag = (m[2] or "").partition("#")
            return f'href="/preview/{path}{q}{"&" if q else "?"}{PREVIEW}{"#" + frag if frag else ""}"'
        return f'href="{R}{path}{m[2]}"' if R + path else f'href="./{m[2]}"'
    doc = re.sub(rf'href="{re.escape(R)}([\w/-]+)\.html([?#][^"]*)?"', lambda m: link([m[0], m[1], m[2] or ""]), doc)
    for a, b in SWAPS: doc = doc.replace(a, b)
    def ver(m):
        if m[2] == "js/config.js": return m[0]  # not cached, because every publish can change it
        h = hashlib.sha256(open(os.path.join(ROOT, "assets", m[2]), "rb").read()).hexdigest()[:8]
        return f'{m[1]}assets/{m[2]}?v={h}"'
    return re.sub(rf'((?:href|src)="{re.escape(R)})assets/((?:css|js)/[\w.-]+)"', ver, doc)

def config_js():
    """config.js with the contact details and hours added. Read by the pages."""
    c = TX["contact"]
    extra = {"phone": c["phone"], "tel": "+" + tel(c["phone"]), "email": c["email"], "license": c["license"], "whatsapp": tel(c["whatsapp"]), "consultationHours": HOURS}
    return open(os.path.join(ROOT, "assets/js/config.js")).read() + "Object.assign(window.HB_CONFIG, " + json.dumps(extra, indent=2) + ");\n"

# ---------- icons (custom line icons, 24px grid) ----------
ICONS = {
 "house": '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/>',
 "extend": '<path d="M3 20V9l6-4 6 4v11"/><path d="M15 12h6v8h-6"/><path d="M3 20h18"/><path d="M18 12V9"/>',
 "drive": '<path d="M8 21 10 3M16 21 14 3"/><path d="M12 6v2M12 11v2M12 16v2"/>',
 "walk": '<rect x="4" y="3" width="16" height="18"/><path d="M4 9h16M4 15h16M12 3v6M9 9v6M15 15v6"/>',
 "tools": '<path d="M14.5 6.5 18 3l3 3-3.5 3.5"/><path d="M16 8 6 18l-2 3-1-1 3-2L16 8"/><path d="M5 4l4 4M3 6l2-2"/>',
 "shield": '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 "chat": '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
 "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 "build": '<path d="M3 21V9l6-4v16"/><path d="M9 21v-9l12 3v6"/><path d="M3 21h18"/>',
 "receipt": '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
 "eye": '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 "plan": '<rect x="3" y="4" width="18" height="16"/><path d="M3 10h8v10M11 14h10"/><path d="M7 4v3"/>',
 "crane": '<path d="M6 21V4h1l12 3"/><path d="M6 7h13"/><path d="M17 7v5"/><rect x="15" y="12" width="4" height="3"/><path d="M3 21h8"/>',
 "key": '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M18 5l2 2"/>',
 "phone": '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
 "mail": '<rect x="3" y="5" width="18" height="14"/><path d="m3 7 9 6 9-6"/>',
 "pin": '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 "badge": '<circle cx="12" cy="9" r="6"/><path d="m9 14-2 7 5-3 5 3-2-7"/>',
 "cal": '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 "lock": '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 "search": '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
 "wa": '<path d="M3.5 20.5l1.300-4.300a8.500 8.500 0 1 1 3.200 3.100z"/><path d="M9.200 8c-1 2.600 3.900 7.700 6.800 6.700l.4-1.800-2-1-1 1c-1-.5-1.900-1.400-2.300-2.300l1-1-.9-2z"/>',
 "spark": '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
}
def icon(name, cls="ic draw", label=None):
    a = f' role="img" aria-label="{E(label)}"' if label else ' aria-hidden="true"'
    return f'<svg class="{cls}" viewBox="0 0 24 24"{a}>{ICONS[name]}</svg>'

SIZES = {
    "full": "100vw",                                             # full-bleed heroes
    "half": "(max-width: 900px) 92vw, 46vw",                     # split layouts and wide cards
    "card": "(max-width: 640px) 84vw, (max-width: 980px) 46vw, 380px",  # card grids and galleries
    "thumb": "200px",                                            # mega menu
}

def variants(base, R, ext):
    """srcset from the files _build/images.py generated, smallest first."""
    if base in UPLOADS:  # WebP, or JPEG from browsers that cannot make WebP
        return ", ".join(f"{photo_dir(base, R)}{base}-{w}.{ext} {w}w" for w in UPLOADS[base]["sizes"]) if ext == UPLOADS[base]["ext"] else ""
    found = glob.glob(os.path.join(ROOT, "assets/img", f"{base}-[0-9]*.{ext}"))
    ws = sorted(int(f.rsplit("-", 1)[1].split(".")[0]) for f in found)
    return ", ".join(f"{R}assets/img/{base}-{w}.{ext} {w}w" for w in ws)

def sources(key, R, size, media=""):
    base = photo(key)[0]
    m = f' media="{media}"' if media else ''
    return "".join(f'<source{m} type="image/{ext.replace("jpg", "jpeg")}" srcset="{variants(base, R, ext)}" sizes="{SIZES[size]}">' for ext in ("avif", "webp", "jpg") if variants(base, R, ext))

def pic(key, R, cls="", loading="lazy", alt=None, prio=False, size="half", phone=None):
    """phone: another photo to show instead on narrow screens."""
    base, a, w, h = photo(key)
    alt = a if alt is None else alt
    fp = ' fetchpriority="high"' if prio else ''
    c = f' class="{cls}"' if cls else ''
    ph = sources(phone, R, size, "(max-width: 760px)") if phone else ''
    return (f'<picture>{ph}{sources(key, R, size)}'
            f'<img{c} src="{photo_dir(key, R)}{base}.jpg" alt="{E(alt)}" width="{w}" height="{h}" loading="{loading}" decoding="async"{fp}></picture>')

def ar():
    return '<span class="ar" aria-hidden="true">→</span>'

# ---------- structured data ----------
def org_schema():
    return {
        "@context": "https://schema.org", "@type": "GeneralContractor",
        "@id": SITE["base_url"] + "/#business",
        "name": SITE["name"], "url": SITE["base_url"] + "/",
        "telephone": "+1-732-642-9879", "email": SITE["email"],
        "logo": SITE["base_url"] + "/assets/img/logo.jpg",
        "image": SITE["base_url"] + "/assets/img/og-image.jpg",
        "slogan": SITE["tagline"],
        "areaServed": {"@type": "State", "name": "New Jersey"},
        "address": {"@type": "PostalAddress", "addressRegion": "NJ", "addressCountry": "US"},
        "hasOfferCatalog": {"@type": "OfferCatalog", "name": "Construction services",
            "itemListElement": [{"@type": "Offer", "itemOffered": {"@type": "Service", "name": s["name"]}} for s in SHOWN]},
    }

def crumbs_schema(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE["base_url"] + "/" + u} for i, (n, u) in enumerate(items)]}

# ---------- chrome ----------
NAV = [("Home", "index.html"), ("About", "about.html"), ("Services", "services.html"), ("Projects", "projects.html"), ("Our Process", "process.html"), ("Contact", "contact.html")]

def header(R, cur, light=False):
    links = []
    for name, href in NAV:
        if name == "Services":
            c = ' cur' if cur == "services" else ''
            links.append(f'<button class="mm-btn{c}" type="button" aria-expanded="false" aria-controls="mega">Services <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>')
        else:
            ac = ' aria-current="page"' if cur == href else ''
            links.append(f'<a href="{R}{href}"{ac}>{name}</a>')
    mega = "".join(f'<a href="{R}services/{s["slug"]}.html">{pic(s["img"], R, alt="", size="thumb")}<b>{E(s["name"])}</b><small>{E(s["short"])}</small></a>' for s in SHOWN)
    tiles = "".join(f'<a href="{R}services/{s["slug"]}.html">{pic(s.get("card", s["img"]), R, alt="", size="thumb")}<b>{E(s["name"])}</b></a>' for s in SHOWN)
    more = [("Service Areas", "service-areas.html"), ("Blog & Insights", "blog.html"), ("Book a Consultation", "book-consultation.html")]
    mob = "".join(f'<a href="{R}{h}"{" aria-current=page" if cur == h or (n == "Services" and cur == "services") else ""}>{E(n)}</a>' for n, h in NAV + more)
    return f'''<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"></div>
<header class="hdr{' light' if light else ''}" id="hdr">
 <div class="wrap bar">
  <a class="brand" href="{R}index.html" aria-label="Hayat Builder LLC, home"><img src="{R}assets/img/logo-168.webp" alt="Hayat Builder LLC logo" width="54" height="54"><span>Hayat Builder<small>General Contractor · NJ</small></span></a>
  <nav class="nav" aria-label="Main">{"".join(links)}</nav>
  <a class="call" href="tel:{SITE["tel"]}" data-track="phone_click">{icon("phone","")}{SITE["phone"]}</a>
  <a class="btn btn-gold cta" href="{R}free-estimate.html">Get a Free Estimate</a>
  <button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mnav"><span></span></button>
 </div>
 <div class="mega" id="mega" role="region" aria-label="Services menu">
  <div class="wrap">
   <div class="intro"><p class="kicker">Our services</p><h3>Comprehensive Construction Services</h3><p class="muted">Residential and commercial construction across New Jersey.</p><a class="link" href="{R}services.html">View all services {ar()}</a></div>
   <div class="grid">{mega}</div>
  </div>
 </div>
</header>
<div class="mnav" id="mnav" role="dialog" aria-modal="true" aria-label="Menu">
 <div class="top"><a class="brand" href="{R}index.html"><img src="{R}assets/img/logo-168.webp" alt="Hayat Builder LLC logo" width="48" height="48"><span>Hayat Builder<small>General Contractor · NJ</small></span></a><button class="close" type="button" aria-label="Close menu">×</button></div>
 <div class="mid">
  <p class="fh">What do you want to build?</p>
  <div class="tiles">{tiles}</div>
  <nav aria-label="Mobile">{mob}</nav>
 </div>
 <div class="foot"><a class="btn btn-line" href="tel:{SITE["tel"]}" data-track="phone_click">{icon("phone", "")}Call us</a><a class="btn btn-gold" href="{R}free-estimate.html">Free Estimate {ar()}</a></div>
</div>'''

def footer(R):
    reviews = f'<li><a href="{R}testimonials.html">Testimonials</a></li>' if REVIEWS else ""
    svc = "".join(f'<li><a href="{R}services/{s["slug"]}.html">{E(s["name"])}</a></li>' for s in SHOWN)
    return f'''<footer class="ftr blueprint">
 <div class="wrap">
  <p class="big">{rich(TX["pages"]["footer_line"])}</p>
  <div class="row" style="margin-bottom:56px"><a class="btn btn-gold" href="{R}free-estimate.html">Get a Free Estimate {ar()}</a><a class="btn btn-line" href="{R}book-consultation.html">Book a Consultation</a></div>
  <div class="cols">
   <div><img class="logo" src="{R}assets/img/logo-168.webp" alt="Hayat Builder LLC logo" width="84" height="84" loading="lazy"><p>{rich(TX["pages"]["footer_text"])}</p><p>Licensed &amp; Insured<br>{SITE["license_full"]}</p></div>
   <div><h2 class="fh">Company</h2><ul><li><a href="{R}about.html">About Us</a></li><li><a href="{R}projects.html">Projects</a></li><li><a href="{R}process.html">Our Process</a></li>{reviews}<li><a href="{R}service-areas.html">Service Areas</a></li><li><a href="{R}blog.html">Blog &amp; Insights</a></li><li><a href="/admin">Admin Portal</a></li></ul></div>
   <div><h2 class="fh">Services</h2><ul>{svc}</ul></div>
   <div><h2 class="fh">Contact</h2><ul><li><a href="tel:{SITE["tel"]}" data-track="phone_click">{SITE["phone"]}</a></li><li><a href="mailto:{SITE["email"]}" data-track="email_click">{SITE["email"]}</a></li><li>{E(SITE["area"])}</li><li><a href="{R}contact.html">Contact page</a></li></ul></div>
  </div>
  <div class="base"><span>© <span data-year>2026</span> Hayat Builder LLC. All rights reserved.</span><nav aria-label="Legal"><a href="{R}privacy-policy.html">Privacy Policy</a><a href="{R}terms-of-use.html">Terms of Use</a><a href="{R}sitemap.xml">Sitemap</a></nav></div>
 </div>
</footer>
<button class="totop" type="button" aria-label="Back to top">↑</button>
<button class="helper-btn" type="button" aria-expanded="false" aria-controls="helper" aria-label="Quick answers">{icon("chat","ic")}<span>Questions?</span></button>
<div class="helper" id="helper" role="dialog" aria-label="Quick answers">
 <header><div><b>Quick answers</b><small>Pre-written answers from Hayat Builder. This is not a live AI assistant.</small></div><button type="button" aria-label="Close quick answers">×</button></header>
 <div class="log" aria-live="polite"></div>
 <div class="qs"></div>
</div>'''

# ---------- first-visit loader ----------
# Shown once per browser session, over a page that keeps loading underneath. Leaves as soon as the
# page is ready (2.4 s at the latest). Never shown for reduced motion or without JavaScript.
LOADER_HEAD = "try{if(!sessionStorage.getItem('hb_seen')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('loading')}catch(e){}"
LOADER_JS = ("(function(){var d=document.documentElement,l=document.getElementById('loader');if(!d.classList.contains('loading')){l.remove();return}"
             "try{sessionStorage.setItem('hb_seen','1')}catch(e){}"
             "var t=performance.now(),gone=0;function out(){if(gone)return;gone=1;d.classList.add('loaded');d.classList.remove('loading');removeEventListener('keydown',key);setTimeout(function(){l.remove();d.classList.remove('loaded')},800)}"
             "function key(e){if(e.key==='Escape')out()}addEventListener('keydown',key);"
             "l.querySelector('button').onclick=out;function ready(){setTimeout(out,Math.max(0,1500-(performance.now()-t)))}"
             "if(document.readyState==='complete')ready();else addEventListener('load',ready);setTimeout(out,2400)})()")
def loader(R):
    return f'''<div class="loader blueprint" id="loader" role="status" aria-label="Loading Hayat Builder">
 <div class="ld">
  <svg viewBox="0 0 520 210" aria-hidden="true">
   <path class="a" d="M10 192H510"/><path class="b" d="M60 192V110h110M170 192V80h290v112"/><path class="c" d="M46 114 115 60l69 50M154 86 245 20l91 66M284 86l81-60 91 60"/>
   <path class="e" d="M85 192v-52h60v52M85 157h60M85 174h60"/><path class="e" d="M300 192v-56h32v56M195 108h34v30h-34zM250 108h30v30h-30zM370 108h50v30h-50zM195 154h66v26h-66zM360 154h66v26h-66z"/>
  </svg>
  <p class="nm">Hayat <em>Builder</em></p><p class="tg">Building your vision</p><i class="pg"></i>
 </div>
 <button type="button">Skip <span aria-hidden="true">→</span></button>
</div><script>{LOADER_JS}</script>
'''

# Fetch a page when the visitor points at its link, so it opens almost instantly.
SPECULATION = json.dumps({"prefetch": [{"where": {"and": [{"href_matches": "/*"}, {"not": {"href_matches": "/admin*"}}, {"not": {"href_matches": "/api/*"}}, {"not": {"href_matches": "/client-*"}}]}, "eagerness": "moderate"}]})

def page(path, title, desc, body, cur="", schema=None, light=False, scripts=(), noindex=False, chrome=True, prio=0.6):
    if ONLY is not None and path != ONLY: return
    R = "/" if path == "404.html" or PREVIEW is not None else "../" * path.count("/")  # 404 is served at any depth
    noindex = noindex or PREVIEW is not None
    canon = SITE["base_url"] + "/" + ("" if path == "index.html" else path.replace(".html", ""))
    sch = [org_schema()] + (schema or [])
    ld = "".join(f'<script type="application/ld+json">{json.dumps(s, ensure_ascii=False).replace("<", chr(92) + "u003c")}</script>' for s in sch)
    rob = '<meta name="robots" content="noindex, nofollow">' if noindex else '<meta name="robots" content="index, follow">'
    js = "".join(f'<script src="{R}assets/js/{s}" defer></script>' for s in scripts)
    doc = f'''<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{E(title)}</title>
<meta name="claude:search" content="{E(SITE["name"])} website page: {E(title)}. A premium green and gold New Jersey general contractor site with real project photography, services, estimate and booking forms.">
<meta name="description" content="{E(desc)}">
{rob}
<link rel="canonical" href="{canon}">
<meta name="theme-color" content="#09271D">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hayat Builder LLC"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}"><meta property="og:image" content="{SITE["base_url"]}/assets/img/og-image.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(title)}"><meta name="twitter:description" content="{E(desc)}"><meta name="twitter:image" content="{SITE["base_url"]}/assets/img/og-image.jpg">
<link rel="icon" type="image/png" href="{R}assets/img/favicon.png"><link rel="apple-touch-icon" href="{R}assets/img/apple-touch-icon.png"><link rel="manifest" href="{R}site.webmanifest">
<link rel="preload" href="{R}assets/fonts/cormorant-600.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="{R}assets/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{R}assets/css/site.css">
<link rel="stylesheet" href="{R}assets/css/motion.css">
<link rel="stylesheet" href="{R}assets/css/phone.css" media="(max-width: 820px)">
<script>document.documentElement.classList.replace('no-js','js');window.HB_ROOT='{R}';{'' if noindex else LOADER_HEAD}</script>
<script type="speculationrules">{SPECULATION}</script>
{ld}
</head>
<body>
{'' if noindex else loader(R)}{header(R, cur, light) if chrome else '<a class="skip" href="#main">Skip to content</a>'}
<main id="main">
{body(R) if callable(body) else body}
</main>
{footer(R) if chrome else ''}
<script src="{R}assets/js/config.js" defer></script>
<script src="{R}assets/js/main.js" defer></script>
<script src="{R}assets/js/motion.js" defer></script>
{js}
</body>
</html>
'''
    FILES[path] = finish(doc, R)
    if not noindex:
        PAGES.append((path, prio))

def phero(R, kicker, h1, lead, crumbs, img=None, phone=None, short=False):
    """img: photo at every size. phone: photo on phones only. short: compact on phones, for pages where the form matters most."""
    cr = "".join(f'<li><a href="{R}{u}">{E(n)}</a></li>' for n, u in crumbs[:-1]) + f'<li aria-current="page">{E(crumbs[-1][0])}</li>'
    media = f'<div class="media">{pic(img, R, loading="eager", alt="", prio=True, size="full")}</div>' if img else f'<div class="media ph">{pic(phone, R, alt="", size="full")}</div>' if phone else ''
    cls = "phero img" if img else "phero blueprint" + (" has-ph" if phone else "") + (" short" if short else "")
    return f'''<section class="{cls}">{media}<div class="wrap">
<ol class="crumbs" aria-label="Breadcrumb">{cr}</ol>
<p class="kicker fade-in">{E(kicker)}</p><h1 class="fade-in d1">{h1}</h1><p class="lead fade-in d2">{lead}</p></div></section>'''

def cta_band(R, title=None, text=None, btn="Get a Free Estimate", href="free-estimate.html"):
    title, text = title or rich(TX["pages"]["cta_title"]), text or rich(TX["pages"]["cta_text"])
    return f'''<section class="cta-band blueprint"><div class="wrap">
<div class="rv"><p class="kicker">Free estimates</p><h2>{title}</h2><p class="lead" style="margin-top:14px">{text}</p></div>
<div class="row rv"><a class="btn btn-gold" href="{R}{href}">{btn} {ar()}</a><a class="btn btn-line" href="tel:{SITE["tel"]}" data-track="phone_click">Call {SITE["phone"]}</a></div>
</div></section>'''

def svc_cards(R, swipe=False):
    """swipe: on phones the cards become a side-scrolling row instead of a long stack."""
    out = []
    for i, s in enumerate(SHOWN):
        k = s["card"]
        pts = "".join(f"<li>{E(b)}</li>" for b in s["benefits"][:3])
        out.append(f'''<a class="svc rv" href="{R}services/{s["slug"]}.html" style="transition-delay:{i*.06:.2f}s">
<div class="im">{pic(k, R, alt=photo(k)[1], size="half" if i < 2 else "card")}</div>
<div class="bd">{icon(s["icon"])}<h3>{E(s["name"])}</h3><p>{E(s["short"])}</p><ul class="pts">{pts}</ul><span class="link">Discover service {ar()}</span></div></a>''')
    cards = f'<div class="svcs{" swipe" if swipe else ""}">{"".join(out)}</div>'
    return cards + ('<p class="swipe-hint" aria-hidden="true"><i></i>Swipe to see every service</p>' if swipe else '')

def why_grid():
    return '<div class="why">' + "".join(f'<div class="rv">{icon(i)}<h3>{E(t)}</h3><p>{E(d)}</p></div>' for i, t, d in WHY) + '</div>'

HOUSE_STAGES = '''<svg viewBox="0 0 520 200" aria-hidden="true">
<path class="p f" data-s="0" d="M40 180h440v12H40z"/>
<path class="p f" data-s="1" d="M60 180V110h110v70M170 180V80h290v100"/>
<path class="p f" data-s="2" d="M50 112 115 62l65 50M160 84 245 22l85 62M290 84l75-58 85 58M195 104h30v26h-30zM260 104h30v26h-30zM370 104h30v26h-30zM85 140h60v40H85zM300 140h28v40h-28z"/>
<path class="p" data-s="3" d="M20 192h480M120 192l-50 8M150 192l-20 8"/>
</svg>'''

def process_block(R, light=False):
    steps = "".join(f'<li class="st rv" data-step="{i}"><div class="dot">{icon(ic, "ic")}</div><div><span class="n">Stage {i+1}</span><h3>{E(t)}</h3><p>{E(d)}</p></div></li>' for i, (ic, t, d, _) in enumerate(PROCESS))
    return f'''<ol class="proc" style="list-style:none;padding:0"><span class="line" aria-hidden="true"></span>{steps}</ol>
<div class="housebar" data-house>{HOUSE_STAGES}<p class="muted" style="font-size:.82rem;margin-top:8px">Illustration: the house takes shape as each stage completes.</p></div>'''

def faq_block(faqs):
    return '<div class="faq">' + "".join(f'<details><summary>{E(q)}</summary><div><p>{E(a)}</p></div></details>' for q, a in faqs) + '</div>'

def faq_schema(faqs):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}

B2R_SVG = '''<svg viewBox="0 0 800 600" role="img" aria-label="Conceptual architectural drawing of a two-story house being built stage by stage">
<g class="grid">%s</g>
<g id="b-lines">
 <path class="s" d="M120 500H680M120 470H680V500M120 470V500"/>
 <path class="s" d="M120 470V330H300V470M300 470V230H680V470"/>
 <path class="s" d="M110 335 210 255 310 335M290 235 400 140 510 235M470 235 580 140 690 235"/>
 <path class="s" d="M150 380h120v90H150zM430 360h40v110h-40zM330 270h70v50h-70zM450 270h40v50h-40zM530 270h100v50H530zM330 370h70v55h-70zM510 370h110v55H510zM240 290h40v32h-40z"/>
 <text class="dim" x="120" y="525">FOUNDATION LINE</text><text class="dim" x="560" y="525">GRADE</text>
</g>
<g id="b-found"><rect class="conc" x="120" y="470" width="560" height="30"/><rect class="stone" x="120" y="446" width="560" height="24"/></g>
<g id="b-walls"><rect class="wall" x="120" y="330" width="180" height="116"/><rect class="wall" x="300" y="230" width="380" height="216"/></g>
<g id="b-roof"><path class="roof" d="M104 338 210 252 316 338 300 338 210 266 120 338z"/><path class="wall" d="M120 334 210 262 300 334z"/><path class="roof" d="M286 238 400 136 514 238H500L400 150 300 238z"/><path class="wall" d="M300 236 400 150 500 236z"/><path class="roof" d="M466 238 580 136 694 238H680L580 150 480 238z"/><path class="wall" d="M480 236 580 150 680 236z"/><rect class="roof" x="296" y="324" width="388" height="10"/></g>
<g id="b-win"><rect class="win" x="150" y="380" width="120" height="66"/><path d="M150 402h120M150 424h120" stroke="#2c3a3a"/><rect class="win" x="430" y="360" width="40" height="86"/><rect class="win" x="330" y="270" width="70" height="50"/><rect class="win" x="450" y="270" width="40" height="50"/><rect class="win" x="530" y="270" width="100" height="50"/><rect class="win" x="330" y="370" width="70" height="55"/><rect class="win" x="510" y="370" width="110" height="55"/><rect class="win" x="240" y="290" width="40" height="32"/><rect class="win" x="385" y="185" width="30" height="34"/><rect class="win" x="565" y="185" width="30" height="34"/><path class="conc" d="M410 470h80v10h-80zM400 480h100v10H400zM390 490h120v10H390z"/></g>
<g id="b-site"><path class="conc" d="M150 500h120l70 100H40z"/><path class="conc" d="M400 500h100l10 100H390z" opacity=".8"/></g>
</svg>'''
def b2r_grid():
    g = "".join(f'<path class="g" d="M{x} 0V600"/>' for x in range(0, 801, 40)) + "".join(f'<path class="g" d="M0 {y}H800"/>' for y in range(0, 601, 40))
    return B2R_SVG % g

# ======================= PAGES =======================
def home(R):
    H = TX["home"]
    quote = "#quote" if "quote" in ORDER else R + "free-estimate.html"
    parts = {}
    view = f'<a class="btn btn-gold" href="{R}projects/{PROJECTS[0]["slug"]}.html">View the project {ar()}</a>' if PROJECTS else ""
    title = "".join(f'<span class="ln"><span>{rich(t)}</span></span>' for t in rows(H["hero_title"]))
    top = f'''
<section class="hero" aria-label="Introduction">
 <div class="media" data-parallax>{pic(H["hero_photo"], R, loading="eager", prio=True, size="full", phone=H["hero_photo_phone"])}</div>
 <svg class="bp" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <path d="M0 760H1440" style="--len:1500"/><path d="M820 760V520l140-110 140 110v240" style="--len:900"/><path d="M1100 760V430l120-95 120 95v330" style="--len:900"/>
  <path d="M760 760V600h60" style="--len:300"/><rect x="1150" y="470" width="50" height="60" style="--len:240"/><rect x="1250" y="470" width="50" height="60" style="--len:240"/>
  <circle cx="1220" cy="335" r="4" style="--len:40"/><path d="M60 120h300M60 120v80" style="--len:400"/>
 </svg>
 <div class="inner"><div class="wrap">
  <div>
   <p class="kicker fade-in">{E(H["hero_kicker"])}</p>
   <h1>{title}</h1>
   <p class="lead fade-in d2">{rich(H["hero_text"])}</p>
   <div class="row fade-in d3" style="margin-top:30px"><a class="btn btn-gold" href="{quote}">Get a Free Estimate {ar()}</a><a class="btn btn-line" href="{R}projects.html">Explore Our Projects</a></div>
   <p class="trust fade-in d4"><span>{icon("shield","")}Licensed &amp; Insured</span><span>{icon("badge","")}{SITE["license"]}</span><span>{icon("pin","")}Serving New Jersey</span></p>
  </div>
  <img class="seal" src="{R}assets/img/logo-300.webp" alt="" width="150" height="150">
 </div></div>
 <div class="scroll-cue" aria-hidden="true"></div>
</section>
'''
    parts["strip"] = f'''<div class="strip"><div class="wrap">
 {"".join(f'<div class="it rv">{icon(ic)}<div><b>{E(x["title"])}</b><small>{E(x["text"])}</small></div></div>' for ic, x in zip(("shield", "clock", "build", "receipt"), H["strip"]))}
</div></div>
'''
    parts["about"] = f'''<section class="dark blueprint story"><div class="wrap split">
 <figure class="cmpf rv">
  <div class="cmp" data-cmp style="--x:50%">
   {pic("pair_a", R)}{pic("pair_b", R).replace("<picture>", '<picture class="after">')}
   <span class="lbl b">Under construction</span><span class="lbl a">Finished</span>
   <span class="handle" aria-hidden="true"><b><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></b></span>
   <input type="range" min="0" max="100" value="50" aria-label="Slide between the house under construction and finished">
  </div>
  <figcaption>Drag the slider to go from the building site to the finished home.</figcaption>
 </figure>
 <div class="rv">
  <p class="kicker">About Hayat Builder LLC</p>
  <h2>{rich(H["about_title"])}</h2>
  <p class="lead">{rich(H["about_text"])}</p>
  <div class="pledges">
   {"".join(f'<details name="pledge"{" open" if i == 0 else ""}><summary>{icon(ic, "ic")}<span>{E(x["title"])}</span></summary><p>{E(x["text"])}</p></details>' for i, (ic, x) in enumerate(zip(("shield", "build", "pin"), H["pledges"])))}
  </div>
  <div class="row"><a class="btn btn-gold" href="{quote}">Start your project {ar()}</a><a class="link" href="{R}about.html">More about us {ar()}</a></div>
 </div>
</div></section>
'''
    parts["services"] = f'''<section class="ivory grain"><div class="wrap">
 <div class="head rv"><p class="kicker">Our services</p><h2>{rich(H["services_title"])}</h2><p class="lead">{rich(H["services_text"])}</p></div>
 {svc_cards(R, swipe=True)}
</div></section>
'''
    parts["blueprint"] = f'''<section class="b2r" id="blueprint" aria-labelledby="b2r-h">
 <div class="pin">
  <div>
   <p class="kicker">Signature experience</p>
   <h2 id="b2r-h">{rich(H["blueprint_title"])}</h2>
   <p class="lead">{rich(H["blueprint_text"])}</p>
   <ol id="b2r-steps">
    <li data-i="0" data-n="01"><span><b>Blueprint lines</b><small>The plan is drawn.</small></span></li>
    <li data-i="1" data-n="02"><span><b>Foundation</b><small>A solid base is laid.</small></span></li>
    <li data-i="2" data-n="03"><span><b>Structural walls</b><small>The frame rises into place.</small></span></li>
    <li data-i="3" data-n="04"><span><b>Windows &amp; roofing</b><small>The building is closed in.</small></span></li>
    <li data-i="4" data-n="05"><span><b>Completed model</b><small>Driveway and walkway finish the site.</small></span></li>
    <li data-i="5" data-n="06"><span><b>Real project</b><small>A completed Hayat Builder home.</small></span></li>
   </ol>
  </div>
  <div>
   <div class="stage" id="b2r-stage">
    <span class="tag" id="b2r-tag">Conceptual model</span>
    {b2r_grid()}
    <div class="photo">{pic("elevation", R, alt=IMG["elevation"][1])}</div>
   </div>
   <p class="note">The drawing is a conceptual illustration. The final photograph shows a real home completed by Hayat Builder LLC.</p>
  </div>
 </div>
</section>
'''
    parts["why"] = f'''<section class="on-light"><div class="wrap">
 <div class="head rv"><p class="kicker">Why choose us</p><h2>{rich(H["why_title"])}</h2></div>
 {why_grid()}
</div></section>
'''
    parts["projects"] = f'''<section class="dark blueprint" id="projects"><div class="wrap">
 <div class="split">
  <div class="rv"><p class="kicker">Our projects</p><h2>{rich(H["projects_title"])}</h2><p class="lead">{rich(H["projects_text"])}</p>
   <div class="row" style="margin-top:26px">{view}<a class="btn btn-line" href="{R}projects.html">All projects</a></div></div>
  <figure class="frame wide clip">{pic(H["projects_photo"], R)}<figcaption>{rich(H["projects_caption"])}</figcaption></figure>
 </div>
</div></section>
'''
    parts["explorer"] = f'''<section class="dark" style="background:var(--forest-2)" id="explorer"><div class="wrap">
 <div class="head rv"><p class="kicker">Interactive</p><h2>{rich(H["explorer_title"])}</h2><p class="lead">{rich(H["explorer_text"])}</p></div>
 <div class="x3d rv" data-x3d>
  <div class="vp" id="x3d-vp" data-src="{R}assets/js/house3d.js">
   <div class="poster"><div>{HOUSE_STAGES.replace('class="p', 'class="p on')}<p style="margin:18px 0">The 3D model loads only when you ask for it.</p><button class="btn btn-gold" type="button" id="x3d-load">Load 3D explorer {ar()}</button></div></div>
   <span class="lbl">Conceptual model, not a real project</span>
  </div>
  <div class="side" id="x3d-side" aria-live="polite">
   <h3>Select a marker</h3><p class="muted">Each numbered marker on the model links to a service. You can also choose one here:</p>
   <div class="chips" id="x3d-list"></div>
  </div>
 </div>
</div></section>
'''
    parts["process"] = f'''<section class="dark"><div class="wrap">
 <div class="split onsite"><div class="rv"><p class="kicker">Our construction process</p><h2>{rich(H["process_title"])}</h2><p class="lead">{rich(H["process_text"])}</p></div>
  <figure class="frame wide clip">{pic(H["process_photo"], R)}<figcaption>{rich(H["process_caption"])}</figcaption></figure></div>
 {process_block(R).split('<div class="housebar"')[0]}
</div></section>
'''
    parts["quote"] = f'''<section class="ivory grain quote" id="quote"><div class="wrap split">
 <div class="rv"><p class="kicker">Free estimate</p><h2>{rich(H["quote_title"])}</h2>
  <p class="lead">{rich(H["quote_text"])}</p>
  <ul class="ways"><li><a href="tel:{SITE["tel"]}" data-track="phone_click">{icon("phone", "ic")}<span><small>Call us</small><b>{SITE["phone"]}</b></span></a></li><li><a href="mailto:{SITE["email"]}" data-track="email_click">{icon("mail", "ic")}<span><small>Email</small><b>{SITE["email"]}</b></span></a></li><li><a href="{R}service-areas.html">{icon("pin", "ic")}<span><small>Service area</small><b>Across New Jersey</b></span></a></li></ul>
  <p class="muted">Have plans or photos? Use the <a href="{R}free-estimate.html">step-by-step estimate builder</a> or <a href="{R}book-consultation.html">book a consultation</a>.</p></div>
 <form class="form qcard rv" data-quick data-kind="Free estimate request" novalidate>
  <div class="f"><label for="h-name">Full name *</label><input id="h-name" name="name" autocomplete="name" required></div>
  <div class="f"><label for="h-phone">Phone *</label><input id="h-phone" name="phone" type="tel" autocomplete="tel" required></div>
  <div class="f"><label for="h-service">Service *</label><select id="h-service" name="service" required><option value="">Choose a service</option>{"".join(f'<option>{E(s["name"])}</option>' for s in SHOWN)}<option>Other / not sure</option></select></div>
  <div class="f"><label for="h-loc">Town in New Jersey</label><input id="h-loc" name="location" autocomplete="address-level2"></div>
  <div class="f full"><label for="h-msg">About your project</label><textarea id="h-msg" name="message" rows="3"></textarea></div>
  <input class="hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true">
  <div class="full"><button class="btn btn-wa" type="submit">{icon("wa", "")}Send on WhatsApp {ar()}</button><p class="hint">We save your details only to reply to you. See our <a href="{R}privacy-policy.html">Privacy Policy</a>.</p></div>
  <div class="full" data-out aria-live="polite"></div>
 </form>
</div></section>
'''
    parts["reviews"] = f'''<section class="ivory grain" id="reviews"><div class="wrap">
 <div class="head rv"><p class="kicker">Customer reviews</p><h2>{rich(H["reviews_title"])}</h2></div>
 <div class="posts">{review_cards()}</div>
</div></section>
''' if REVIEWS else ""
    return top + "".join("\n" + parts[k] for k in ORDER if parts[k])

# Simplified outline of New Jersey (stylised, not survey-accurate)
NJ_SVG = '''<svg viewBox="0 0 220 401" role="img" aria-label="Map of New Jersey, the state Hayat Builder LLC serves">
<path class="gl" d="M10 0V401M40 0V401M70 0V401M100 0V401M130 0V401M160 0V401M190 0V401M220 0V401M0 10H220M0 40H220M0 70H220M0 100H220M0 130H220M0 160H220M0 190H220M0 220H220M0 250H220M0 280H220M0 310H220M0 340H220M0 370H220M0 400H220"/>
<path class="st" d="M10.0 281.2 16.0 272.5 19.9 268.1 22.1 259.9 27.2 254.2 34.6 248.3 50.9 244.9 61.7 238.9 61.7 229.6 68.6 226.2 71.6 221.7 86.3 212.0 94.1 210.0 99.2 203.1 103.5 204.2 110.9 199.0 104.8 189.4 96.2 183.8 93.2 176.8 84.1 169.5 81.1 160.4 70.3 157.8 68.6 151.7 69.5 138.9 65.2 133.9 57.8 134.6 54.0 132.7 53.1 121.5 56.1 117.5 52.7 114.5 56.6 101.0 61.3 101.7 71.2 86.5 60.9 70.3 66.5 63.8 74.2 59.9 81.1 52.3 79.4 49.1 86.7 44.4 91.5 37.8 97.5 21.1 107.0 11.8 113.9 10.0 151.8 33.3 208.7 66.5 210.0 69.1 201.4 94.3 196.2 103.1 194.5 111.8 191.9 114.8 188.9 119.4 172.9 124.1 171.2 135.4 167.3 137.6 166.0 144.3 166.0 150.1 174.2 153.9 181.1 151.5 191.5 157.4 197.5 158.6 199.2 152.7 200.9 164.8 199.7 179.3 193.6 203.8 188.0 237.1 185.9 260.5 168.6 293.0 163.9 299.4 160.0 300.6 161.3 305.0 157.0 312.4 148.4 320.9 147.9 323.4 134.6 330.9 120.8 345.4 111.7 361.3 102.2 381.4 93.6 389.5 85.4 391.4 80.7 389.5 83.3 377.7 89.7 364.6 91.0 355.3 82.0 350.3 74.2 349.7 71.6 346.4 63.9 346.8 60.9 351.6 57.0 348.4 56.1 342.0 48.4 337.1 47.1 333.0 42.8 334.6 36.3 325.5 33.3 326.5 25.5 318.7 21.2 311.2 13.0 307.8 15.6 288.9 10.4 285.0 10.0 281.2Z"/>
<text x="110" y="215" text-anchor="middle" font-size="13" font-family="Cormorant Garamond, serif" font-weight="600" fill="currentColor">New Jersey</text>
</svg>'''

def about(R):
    A = TX["about"]
    # The mission wording was drafted from the company headline and is not yet confirmed by Hayat Builder.
    return phero(R, "About us", rich(A["title"]), rich(A["text"]), [("Home", "index.html"), ("About Us", "about.html")], A["photo"]) + f'''
<section class="on-light"><div class="wrap split">
 <div class="rv"><p class="kicker">Who we are</p><h2>{rich(A["who_title"])}</h2>
  <p class="lead">{rich(A["who_text"])}</p>
  {"".join(f"<p>{rich(t)}</p>" for t in paragraphs(A["who_more"]))}</div>
 <figure class="frame clip">{pic(A["who_photo"], R)}<figcaption>{E(A["who_caption"])}</figcaption></figure>
</div></section>
<section class="ivory grain"><div class="wrap">
 <div class="split rev">
  <div class="rv"><p class="kicker">Our mission</p><h2>{rich(A["mission_title"])}</h2><p class="lead">{rich(A["mission_text"])}</p></div>
  <div class="rv"><h3>Our values</h3>
   <ul class="ticks">{"".join(f'<li><span><b>{E(v["title"])}</b> {E(v["text"])}</span></li>' for v in A["values"])}</ul></div>
 </div>
</div></section>
<section class="on-light"><div class="wrap">
 <div class="head rv"><p class="kicker">Why choose us</p><h2>What you can expect</h2></div>
 {why_grid()}
</div></section>
<section class="dark blueprint"><div class="wrap split">
 <div class="rv"><p class="kicker">Licensing</p><h2>Licensed &amp; insured</h2><p class="lead">Hayat Builder LLC is licensed and insured, and displays {SITE["license_full"]}.</p><p>We serve residential and commercial clients throughout New Jersey.</p><div class="row"><a class="btn btn-gold" href="{R}contact.html">Contact us {ar()}</a></div></div>
 <figure class="frame wide clip">{pic(A["site_photo"], R)}<figcaption>{E(A["site_caption"])}</figcaption></figure>
</div></section>
{cta_band(R)}'''

def services_index(R):
    return phero(R, "Services", rich(TX["pages"]["services_title"]), rich(TX["pages"]["services_text"]), [("Home", "index.html"), ("Services", "services.html")], phone="finished") + f'''
<section class="ivory grain"><div class="wrap">{svc_cards(R)}</div></section>
<section class="on-light"><div class="wrap"><div class="head rv"><p class="kicker">How we work</p><h2>From Vision to <em>Reality</em></h2></div>{process_block(R, True)}</div></section>
{cta_band(R)}'''

def service_page(s):
    def body(R):
        others = [o for o in SHOWN if o is not s]
        rel = "".join(f'<a class="pcard rv" href="{R}services/{o["slug"]}.html"><div class="im">{pic(o["img"], R, alt="", size="card")}</div><div class="bd"><h3>{E(o["name"])}</h3><p class="muted">{E(o["short"])}</p></div></a>' for o in others[:3])
        p = next((p for p in PROJECTS if s["cat"] in p["tags"]), None)
        # shown only for services with a completed project to show
        proj = (f'<section class="ivory grain"><div class="wrap"><div class="head rv"><p class="kicker">Related completed work</p><h2>Our projects</h2></div><div class="pcards"><a class="pcard rv" href="{R}projects/{p["slug"]}.html"><div class="im">{pic(s["img2"], R)}</div><div class="bd"><p class="meta">{E(p["location"])} · {E(p["category"])}</p><h3>{E(p["title"])}</h3><p class="muted">{E(p["summary"])}</p></div></a></div></div></section>'
                if p else "")
        ben = "".join(f'<li>{E(b)}</li>' for b in s["benefits"])
        paras = "".join(f'<p>{E(t)}</p>' for t in s["body"])
        return phero(R, "Our services", E(s["h1"]), E(s["intro"]), [("Home", "index.html"), ("Services", "services.html"), (s["name"], f'services/{s["slug"]}.html')], s["img"]) + f'''
<section class="on-light"><div class="wrap split">
 <div class="rv"><p class="kicker">{E(s["name"])}</p><h2>{E(s["short"])}</h2>{paras}<ul class="ticks">{ben}</ul>
  <div class="row"><a class="btn btn-dark" href="{R}free-estimate.html?service={s["slug"]}">Get a Free Estimate {ar()}</a><a class="link" href="{R}book-consultation.html">Book a consultation {ar()}</a></div></div>
 <figure class="frame clip{" wide" if s["wide"] else ""}">{pic(s["fig"], R)}<figcaption>{E(s["figcap"])}</figcaption></figure>
</div></section>
{proj}
{f'''<section class="on-light"><div class="wrap split" style="align-items:start">
 <div class="rv"><p class="kicker">FAQ</p><h2>Frequently asked questions</h2><p class="muted">Service area: New Jersey. <a href="{R}service-areas.html">Check your location</a>.</p></div>
 <div class="rv">{faq_block(s["faqs"])}</div>
</div></section>''' if s["faqs"] else ""}
<section class="sage"><div class="wrap"><div class="head rv"><p class="kicker">More services</p><h2>Explore other services</h2></div><div class="pcards swipe">{rel}</div></div></section>
{cta_band(R, "Request a free estimate for " + E(s["name"].lower()), href="free-estimate.html?service=" + s["slug"])}'''
    page(f'services/{s["slug"]}.html', s["title"], s["desc"], body, "services",
         noindex=not s["show"], schema=([faq_schema(s["faqs"])] if s["faqs"] else []) + [crumbs_schema([("Home", ""), ("Services", "services"), (s["name"], "services/" + s["slug"])]),
                 {"@context": "https://schema.org", "@type": "Service", "name": s["name"], "serviceType": s["name"], "description": s["short"], "provider": {"@id": SITE["base_url"] + "/#business"}, "areaServed": {"@type": "State", "name": "New Jersey"}}], prio=0.9)

def gallery_html(R, photos, with_tools=True):
    items = []
    for g in photos:
        k = g["photo"]
        items.append(f'<button class="it" type="button" data-tags="{E("|".join(g["tags"]))}" data-full="{photo_dir(k, R)}{photo(k)[0]}.jpg" data-cap="{E(g["caption"])}">{pic(k, R, alt=g["caption"], size="card")}<span class="cap" aria-hidden="true">{E(g["caption"])}</span></button>')
    tools = ''
    if with_tools:
        chips = '<button class="chip" type="button" aria-pressed="true" data-f="all">All</button>' + "".join(f'<button class="chip" type="button" aria-pressed="false" data-f="{E(c)}">{E(c)}</button>' for c in CATEGORIES)
        tools = f'<div class="gal-tools"><div class="chips" role="group" aria-label="Filter by category">{chips}</div><label class="search"><span class="sr">Search photos</span>{icon("search","ic")}<input type="search" placeholder="Search photos" data-gsearch></label></div>'
    return f'''{tools}<div class="masonry" data-gallery>{"".join(items)}</div>
<div class="empty" data-gempty hidden><h3>No photos in this category yet</h3><p>Hayat Builder will add verified photos for this category. Only real company projects are shown on this site.</p></div>
<p class="sr" aria-live="polite" data-gcount></p>'''

def compare_block(R):
    if not COMPARE: return ""
    pairs = "".join(f'''<figure class="cmpf" style="margin:0 0 24px"><div class="cmp" style="--x:50%">{pic(b["before"], R, alt="Before: " + b["title"])}{pic(b["after"], R, alt="After: " + b["title"]).replace("<picture>", '<picture class="after">')}
   <span class="lbl b">Before</span><span class="lbl a">After</span><span class="handle" aria-hidden="true"></span>
   <input type="range" min="0" max="100" value="50" aria-label="Compare before and after for {E(b["title"])}"></div>
   <figcaption>{E(b["title"])} <button class="link" type="button" data-fs style="background:none;border:0;border-bottom:1px solid var(--gold);cursor:pointer;color:inherit">Full screen</button></figcaption></figure>''' for b in COMPARE)
    return f'''<section class="dark"><div class="wrap split">
 <div class="rv"><p class="kicker">Transformation studio</p><h2>Before &amp; After</h2><p class="lead">Drag to compare the same property before and after our work.</p></div>
 <div class="rv" data-compare-slot>{pairs}</div>
</div></section>
'''

def review_cards():
    out = []
    for t in REVIEWS:
        stars = f'<span class="meta" role="img" aria-label="{t["rating"]} out of 5">{"★" * int(t["rating"])}</span>' if t["rating"] else ""
        out.append(f'<blockquote class="post" style="margin:0">{stars}<p style="font:500 1.35rem/1.4 var(--serif);color:var(--ink)">“{E(t["text"])}”</p><footer><b>{E(t["name"])}</b>{", " + E(t["location"]) if t["location"] else ""}{"<br><small class=muted>" + E(t["project"]) + "</small>" if t["project"] else ""}</footer></blockquote>')
    return "".join(out)

def projects_index(R):
    cards = "".join(f'<a class="pcard rv" href="{R}projects/{p["slug"]}.html"><div class="im">{pic(p["cover"], R)}</div><div class="bd"><p class="meta">{E(" · ".join([p["location"], *p["tags"]]))}</p><h3>{E(p["title"])}</h3><p class="muted">{E(p["summary"])}</p><span class="link">View project {ar()}</span></div></a>' for p in PROJECTS)
    done = f'''
<section class="on-light"><div class="wrap">
 <div class="head rv"><p class="kicker">Projects</p><h2>Completed projects</h2></div>
 <div class="pcards">{cards}</div>
</div></section>''' if PROJECTS else ""
    return phero(R, "Our projects", rich(TX["pages"]["projects_title"]), rich(TX["pages"]["projects_text"]), [("Home", "index.html"), ("Projects", "projects.html")], "three_q") + done + f'''
<section class="ivory grain"><div class="wrap"><div class="head rv"><p class="kicker">Gallery</p><h2>Project gallery</h2><p class="lead">Filter by category, search, or open any photo full screen. Swipe or use arrow keys in the viewer.</p></div>
{gallery_html(R, GALLERY)}</div></section>
{compare_block(R)}{cta_band(R, "Have a similar project in mind?", btn="Request a Similar Project")}'''

def project_page(p):
    def body(R):
        scope = "".join(f'<li>{E(x)}</li>' for x in p["scope"])
        desc = "".join(f'<p>{E(t)}</p>' for t in p["description"] or [p["summary"]])
        caps = {g["photo"]: g["caption"] for g in GALLERY}
        shots = [{"photo": k, "caption": caps.get(k) or photo(k)[1] or p["title"], "tags": []} for k in p["gallery"] or [p["cover"]]]
        return phero(R, " · ".join(p["tags"]) or "Project", E(p["title"]), E(p["summary"]), [("Home", "index.html"), ("Projects", "projects.html"), (p["title"], f'projects/{p["slug"]}.html')], p["cover"]) + f'''
<section class="on-light"><div class="wrap split" style="align-items:start">
 <div class="rv"><p class="kicker">About this project</p><h2>Project overview</h2>{desc}</div>
 <div class="rv"><dl class="review"><dt>Location</dt><dd>{E(p["location"])}</dd><dt>Category</dt><dd>{E(p["category"])}</dd>{f'<dt>Scope of work</dt><dd><ul class="ticks" style="margin:0">{scope}</ul></dd>' if scope else ""}</dl></div>
</div></section>
<section class="ivory grain"><div class="wrap"><div class="head rv"><p class="kicker">Completed project gallery</p><h2>Photographs</h2></div>{gallery_html(R, shots, False)}</div></section>
{cta_band(R, "Request a Similar Project", "Planning a new home, driveway or walkway? Tell us about it.", "Request a Similar Project", "free-estimate.html?service=new-house-construction")}'''
    page(f'projects/{p["slug"]}.html', f'{p["title"]}, {p["location"]} | Hayat Builder LLC Projects', p["summary"], body, "projects.html",
         schema=[crumbs_schema([("Home", ""), ("Projects", "projects"), (p["title"], "projects/" + p["slug"])])], prio=0.7)

def process(R):
    steps = "".join(f'''<div class="split{' rev' if i%2 else ''}" style="margin-bottom:clamp(48px,7vw,96px)">
<div class="rv"><p class="kicker">Stage {i+1}</p>{icon(ic)}<h2 style="margin-top:14px">{E(t)}</h2><p class="lead">{E(d)}</p></div>
<figure class="frame wide clip">{pic(k, R)}</figure></div>''' for i, (ic, t, d, k) in enumerate(PROCESS))
    return phero(R, "Our construction process", rich(TX["pages"]["process_title"]), rich(TX["pages"]["process_text"]), [("Home", "index.html"), ("Our Process", "process.html")], phone="building") + f'''
<section class="dark proc-sum"><div class="wrap">{process_block(R)}</div></section>
<section class="on-light stages"><div class="wrap">{steps}</div></section>
{cta_band(R, "Start with a free consultation", btn="Book a Consultation", href="book-consultation.html")}'''

def testimonials(R):
    if not REVIEWS:  # nothing links here until there are reviews
        return phero(R, "Client feedback", "Worked <em>with us?</em>", "We would love to hear about your experience with Hayat Builder.", [("Home", "index.html"), ("Client feedback", "testimonials.html")]) + f'''
<section class="on-light"><div class="wrap prose"><h2>Share your feedback</h2><p>Tell us how your project went. We only publish genuine reviews, and only with the customer's permission.</p><a class="btn btn-dark" href="mailto:{SITE["email"]}?subject=My%20Hayat%20Builder%20review">Email your feedback</a></div></section>
{cta_band(R)}'''
    return phero(R, "Testimonials", "What our clients <em>say</em>", "Genuine reviews from Hayat Builder customers, published with their permission.", [("Home", "index.html"), ("Testimonials", "testimonials.html")]) + f'''
<section class="on-light"><div class="wrap">
 <div class="posts">{review_cards()}</div>
</div></section>
{cta_band(R)}'''

def areas(R):
    return phero(R, "Service areas", rich(TX["pages"]["areas_title"]), rich(TX["pages"]["areas_text"]), [("Home", "index.html"), ("Service Areas", "service-areas.html")], phone="three_q") + f'''
<section class="sage"><div class="wrap njmap">
 <div class="rv"><p class="kicker">Check your location</p><h2>Do you serve my area?</h2>
  <p class="lead">Enter your town or ZIP code. We check it against every New Jersey municipality and ZIP code; the team confirms availability for your exact location when you request an estimate.</p>
  <form class="form" data-area style="grid-template-columns:1fr auto;align-items:end" novalidate><div class="f"><label for="area-q">Town or ZIP code</label><input id="area-q" name="q" list="area-towns" autocomplete="off" aria-describedby="area-out" required><datalist id="area-towns"></datalist></div><button class="btn btn-dark" type="submit">Check</button></form>
  <div role="status"><div class="status" id="area-out" data-area-out hidden></div></div></div>
 <div class="rv">{NJ_SVG}</div>
</div></section>
<section class="on-light"><div class="wrap split">
 <div class="rv"><p class="kicker">Your project</p><h2>Tell us where you're building</h2><p class="lead">Send us the location and a few details, and we will confirm availability and talk through your project.</p></div>
 <div class="rv"><a class="btn btn-dark" href="{R}free-estimate.html">Request a Free Estimate {ar()}</a></div>
</div></section>'''

def blog(R):
    cards = "".join(f'<a class="post rv" href="{R}blog/{p["slug"]}.html"><span class="meta">{E(p["cat"])}</span><h3>{E(p["title"])}</h3><p>{E(p["desc"])}</p><span class="link">Read article {ar()}</span></a>' for p in POSTS)
    return phero(R, "Blog & insights", rich(TX["pages"]["blog_title"]), rich(TX["pages"]["blog_text"]), [("Home", "index.html"), ("Blog & Insights", "blog.html")], phone="drive_garage") + f'<section class="on-light"><div class="wrap"><div class="posts">{cards}</div></div></section>{cta_band(R)}'

def article(text):
    """Blog text as typed: ## starts a heading, - starts a list item, an empty line starts a new paragraph."""
    out, para, points = [], [], []
    def flush():
        if para: out.append("<p>" + " ".join(map(E, para)) + "</p>"); para.clear()
        if points: out.append("<ul>" + "".join(f"<li>{E(x)}</li>" for x in points) + "</ul>"); points.clear()
    for line in text.split("\n"):
        t = line.strip()
        if t.startswith("## "): flush(); out.append(f"<h2>{E(t[3:])}</h2>")
        elif t.startswith("- "):
            if para: flush()
            points.append(t[2:])
        elif not t: flush()
        else:
            if points: flush()
            para.append(t)
    flush()
    return "".join(out)

def post_page(p):
    def body(R):
        d = datetime.date.fromisoformat(p["date"] or "2026-12-21").strftime("%B %d, %Y").replace(" 0", " ")
        return phero(R, p["cat"], E(p["title"]), E(p["desc"]), [("Home", "index.html"), ("Blog", "blog.html"), (p["title"], f'blog/{p["slug"]}.html')]) + f'''
<section class="on-light"><article class="wrap prose"><p class="muted">Hayat Builder LLC · <time datetime="{p["date"]}">{d}</time> · General guidance, not professional engineering advice.</p>{article(p["body"])}
<div class="row" style="margin-top:32px"><a class="btn btn-dark" href="{R}free-estimate.html">Get a Free Estimate {ar()}</a><a class="link" href="{R}blog.html">All articles {ar()}</a></div></article></section>'''
    page(f'blog/{p["slug"]}.html', f'{p["title"]} | Hayat Builder LLC', p["desc"], body, "blog.html",
         schema=[{"@context": "https://schema.org", "@type": "Article", "headline": p["title"], "datePublished": p["date"], "author": {"@type": "Organization", "name": SITE["name"]}, "publisher": {"@id": SITE["base_url"] + "/#business"}}], prio=0.5)

def contact(R):
    return phero(R, "Contact us", rich(TX["pages"]["contact_title"]), rich(TX["pages"]["contact_text"]), [("Home", "index.html"), ("Contact", "contact.html")], phone="entry") + f'''
<section class="on-light"><div class="wrap">
 <div class="cards3">
  <a class="ccard rv" href="tel:{SITE["tel"]}" data-track="phone_click">{icon("phone")}<small>Call</small><b>{SITE["phone"]}</b></a>
  <a class="ccard rv" href="mailto:{SITE["email"]}" data-track="email_click">{icon("mail")}<small>Email</small><b>{SITE["email"]}</b></a>
  <div class="ccard rv">{icon("pin")}<small>Service area</small><b>{E(SITE["area"])}</b><small>{SITE["license_full"]}</small></div>
 </div>
</div></section>
<section class="ivory grain"><div class="wrap split" style="align-items:start">
 <div class="rv"><p class="kicker">Quick enquiry</p><h2>Send us a message</h2><p class="lead">For a detailed request with photos and plans, use the <a href="{R}free-estimate.html">step-by-step estimate builder</a>.</p></div>
 <form class="form rv" data-quick novalidate>
  <div class="f"><label for="q-name">Full name *</label><input id="q-name" name="name" autocomplete="name" required></div>
  <div class="f"><label for="q-phone">Phone *</label><input id="q-phone" name="phone" type="tel" autocomplete="tel" required></div>
  <div class="f"><label for="q-email">Email</label><input id="q-email" name="email" type="email" autocomplete="email"></div>
  <div class="f"><label for="q-service">Service</label><select id="q-service" name="service"><option value="">Choose a service</option>{"".join(f'<option>{E(s["name"])}</option>' for s in SHOWN)}<option>Other</option></select></div>
  <div class="f full"><label for="q-msg">Message *</label><textarea id="q-msg" name="message" required></textarea></div>
  <input class="hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="check full"><input id="q-consent" type="checkbox" name="consent" required><span>I agree that Hayat Builder LLC may use these details to respond to my enquiry, as described in the <a href="{R}privacy-policy.html">Privacy Policy</a>. *</span></label>
  <div class="full"><button class="btn btn-wa" type="submit">{icon("wa", "")}Send on WhatsApp {ar()}</button></div>
  <div class="full" data-out aria-live="polite"></div>
 </form>
</div></section>'''

def estimate(R):
    svc_opts = "".join(f'<label class="opt"><input type="radio" name="service" value="{E(s["name"])}" data-slug="{s["slug"]}" required><span><b>{E(s["name"])}</b><small>{E(s["short"])}</small></span></label>' for s in SHOWN) + '<label class="opt"><input type="radio" name="service" value="Other / not sure"><span><b>Other / not sure</b><small>Describe it later in the form.</small></span></label>'
    def opts(name, items):
        return "".join(f'<label class="opt"><input type="radio" name="{name}" value="{E(v)}" required><span><b>{E(v)}</b>{f"<small>{E(d)}</small>" if d else ""}</span></label>' for v, d in items)
    return phero(R, "Request a free estimate", "Smart <em>Estimate Builder</em>", "Answer a few questions so we can understand your project. Takes about three minutes. Prefer to talk? Call " + SITE["phone"] + ".", [("Home", "index.html"), ("Free Estimate", "free-estimate.html")], short=True) + f'''
<section class="ivory grain"><div class="wrap" style="max-width:920px">
<form class="wiz" data-wizard novalidate>
 <div class="top"><div><p class="kicker" style="margin:0">Step <span data-sn>1</span> of 10</p><b data-st style="font:600 1.3rem var(--serif)">Service</b></div><a class="link" href="{R}contact.html">Quick contact instead {ar()}</a></div>
 <div class="bar" aria-hidden="true"><i></i></div>
 <div class="body">
  <fieldset class="step on" data-title="Service"><legend><h2 class="h3">Which service do you need?</h2></legend><div class="opts">{svc_opts}</div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Property"><legend><h2 class="h3">What type of property?</h2></legend><div class="opts">{opts("property", [("Residential", "Home, multi-family or residential lot"), ("Commercial", "Business or commercial property")])}</div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Location"><legend><h2 class="h3">Where is the project?</h2></legend><div class="form" style="margin-top:20px"><div class="f full"><label for="e-addr">Town or street address *</label><input id="e-addr" name="location" autocomplete="street-address" required></div><div class="f"><label for="e-zip">ZIP code *</label><input id="e-zip" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{{5}}" required><p class="hint">New Jersey ZIP codes start with 07 or 08.</p></div></div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Size"><legend><h2 class="h3">Approximate project size</h2></legend><div class="opts">{opts("size", [("Small", "e.g. a walkway or small repair"), ("Medium", "e.g. a driveway or single room"), ("Large", "e.g. an extension or addition"), ("Major", "e.g. a new house"), ("Not sure", "")])}</div><div class="f" style="margin-top:18px"><label for="e-sqft">Approximate area (optional)</label><input id="e-sqft" name="area" placeholder="e.g. 600 sq ft"></div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Budget"><legend><h2 class="h3">Preferred budget range</h2></legend><p class="muted">This is your preference only and helps us plan the conversation. It is not a quote.</p><div class="opts">{opts("budget", [("Under $10,000", ""), ("$10,000 – $50,000", ""), ("$50,000 – $150,000", ""), ("$150,000 – $500,000", ""), ("Over $500,000", ""), ("Not sure yet", "")])}</div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Timeline"><legend><h2 class="h3">When would you like to start?</h2></legend><div class="opts">{opts("timeline", [("As soon as possible", ""), ("Within 1–3 months", ""), ("Within 3–6 months", ""), ("6+ months", ""), ("Just planning", "")])}</div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Photos & plans"><legend><h2 class="h3">Add photos or plans (optional)</h2></legend><div class="f" style="margin-top:20px"><label for="e-files">Upload files</label><input id="e-files" type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,application/pdf"><p class="hint">JPG, PNG, WebP or PDF. Up to 5 files, 10 MB each.</p><ul class="files" data-files></ul></div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Requirements"><legend><h2 class="h3">Tell us about the project</h2></legend><div class="f" style="margin-top:20px"><label for="e-req">Project requirements *</label><textarea id="e-req" name="details" required minlength="10" placeholder="What would you like built or changed?"></textarea></div><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Contact"><legend><h2 class="h3">Your contact details</h2></legend><div class="form" style="margin-top:20px"><div class="f full"><label for="e-name">Full name *</label><input id="e-name" name="name" autocomplete="name" required></div><div class="f"><label for="e-phone">Phone *</label><input id="e-phone" name="phone" type="tel" autocomplete="tel" required></div><div class="f"><label for="e-email">Email *</label><input id="e-email" name="email" type="email" autocomplete="email" required></div></div><input class="hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="err" data-err role="alert"></p></fieldset>
  <fieldset class="step" data-title="Review"><legend><h2 class="h3">Review and submit</h2></legend><dl class="review" data-review></dl>
   <label class="check" style="margin-top:20px"><input id="e-consent" type="checkbox" name="consent" required><span>I agree that Hayat Builder LLC may use these details to respond to my request, as described in the <a href="{R}privacy-policy.html">Privacy Policy</a>. *</span></label>
   <p class="notice" style="margin-top:18px"><b>Not a quotation</b>Budget ranges are your preferences. Any estimate from Hayat Builder is non-binding and subject to a professional assessment of your project.</p><p class="err" data-err role="alert"></p></fieldset>
  <div class="step" data-done tabindex="-1"></div>
 </div>
 <div class="nav"><button class="btn btn-ghost" type="button" data-back>← Back</button><button class="btn btn-dark" type="button" data-next>Next {ar()}</button></div>
</form>
</div></section>'''

def booking(R):
    types = [("On-site visit", "We visit your property"), ("Phone call", "A call to discuss your project"), ("Video call", "Meet online")]
    t = "".join(f'<label class="opt"><input type="radio" name="ctype" value="{v}" required><span><b>{v}</b><small>{d}</small></span></label>' for v, d in types)
    return phero(R, "Consultation booking", "Book a <em>Consultation</em>", "Choose a consultation type and a preferred time. All times are Eastern Time (America/New_York).", [("Home", "index.html"), ("Book a Consultation", "book-consultation.html")], short=True) + f'''
<section class="ivory grain"><div class="wrap">
<form data-booking novalidate>
 <div class="notice" data-book-mode><b>Requesting a time</b>Hayat Builder confirms every appointment by phone or email. Your chosen time is a request, not a booking, until it is confirmed.</div>
 <fieldset style="border:0;padding:0;margin:0 0 30px"><legend><h2 style="font-size:2rem">1. Consultation type</h2></legend><div class="opts">{t}</div></fieldset>
 <h2 style="font-size:2rem">2. Date and time</h2>
 <div class="book">
  <div class="cal" data-cal><div class="mh"><button type="button" data-m="-1" aria-label="Previous month">←</button><b data-mt aria-live="polite"></b><button type="button" data-m="1" aria-label="Next month">→</button></div><div class="dows" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="days" role="group" aria-label="Choose a date"></div><p class="tz" data-closed></p></div>
  <div><h3 data-sel>Select a date</h3><div class="slots" role="group" aria-label="Choose a time"></div><p class="tz">Times shown in Eastern Time (America/New_York). <span data-localtz></span></p></div>
 </div>
 <h2 style="font-size:2rem;margin-top:40px">3. Your details</h2>
 <div class="form">
  <div class="f"><label for="b-name">Full name *</label><input id="b-name" name="name" autocomplete="name" required></div>
  <div class="f"><label for="b-phone">Phone *</label><input id="b-phone" name="phone" type="tel" autocomplete="tel" required></div>
  <div class="f"><label for="b-email">Email *</label><input id="b-email" name="email" type="email" autocomplete="email" required></div>
  <div class="f"><label for="b-zip">Project ZIP code</label><input id="b-zip" name="zip" inputmode="numeric" autocomplete="postal-code"></div>
  <div class="f full"><label for="b-details">Project details</label><textarea id="b-details" name="details"></textarea></div>
  <input class="hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="check full"><input id="b-consent" type="checkbox" name="consent" required><span>I agree to the <a href="{R}privacy-policy.html">Privacy Policy</a>. *</span></label>
  <div class="full"><button class="btn btn-dark" type="submit">Request this time {ar()}</button></div>
  <div class="full" data-out aria-live="polite"></div>
 </div>
 <p class="muted" style="margin-top:20px;font-size:.9rem">Need to reschedule or cancel? Call {SITE["phone"]} or email {SITE["email"]} with your booking reference.</p>
</form>
</div></section>'''

def login(R):
    return f'''<div class="auth">
 <div class="side">{pic("front_wide", R, loading="eager", alt="")}<div><p class="kicker">Client portal</p><h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Your project, <em>in one place</em></h1><p>Progress, photos, documents and messages for Hayat Builder clients.</p></div></div>
 <div class="main"><div>
  <h2>Client login</h2>
  <div class="notice" data-auth-off><b>Portal not yet active</b>Client accounts are created by Hayat Builder. Sign-in will work once the secure portal service is connected. For project updates now, call {SITE["phone"]}.</div>
  <form class="form" data-login novalidate style="grid-template-columns:1fr">
   <div class="f"><label for="l-email">Email</label><input id="l-email" name="email" type="email" autocomplete="username" required></div>
   <div class="f"><label for="l-pass">Password</label><input id="l-pass" name="password" type="password" autocomplete="current-password" required></div>
   <button class="btn btn-dark" type="submit">Sign in {ar()}</button>
   <button class="link" type="button" data-reset style="background:none;border:0;border-bottom:1px solid var(--gold);cursor:pointer;justify-self:start;font:inherit;font-weight:600">Forgot password?</button>
   <div data-out aria-live="polite"></div>
  </form>
  <p class="muted" style="margin-top:28px;font-size:.9rem">Want to see the portal layout? <a href="{R}client-dashboard.html">Open the dashboard preview</a> (sample data).</p>
 </div></div>
</div>'''

def admin_portal(R):
    return f'''<div class="auth">
 <div class="side">{pic("front_wide", R, loading="eager", alt="")}<div><p class="kicker">Admin portal</p><h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Manage your site, <em>securely</em></h1><p>For Hayat Builder staff only.</p></div></div>
 <div class="main"><div>
  <h2>Admin sign in</h2>
  <form class="form" method="post" action="/api/admin-login" style="grid-template-columns:1fr">
   <div data-msg role="alert"></div>
   <div class="f"><label for="a-user">Username</label><input id="a-user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
   <div class="f"><label for="a-pass">Password</label><input id="a-pass" name="password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required></div>
   <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-showpw style="width:20px;height:20px;min-height:0">Show password</label>
   <button class="btn btn-dark" type="submit">Sign in {ar()}</button>
  </form>
 </div></div>
</div>
<script>
(() => {{
  const q = new URLSearchParams(location.search), text = {{
    login: 'That username and password did not match. Capital and small letters matter in the password.',
    down: 'Sign-in is not available right now. Please try again in a few minutes.',
    wait: 'Too many attempts. Wait 15 minutes, then try again.',
    setup: 'Admin sign-in is not set up on this deployment yet.',
  }}[q.get('error')] || (q.has('signedout') ? 'You are signed out.' : '');
  if (!text) return;
  const box = document.createElement('div');
  box.className = 'status' + (q.has('error') ? ' bad' : ''); box.style.marginTop = 0; box.textContent = text;
  document.querySelector('[data-msg]').append(box);
  history.replaceState(null, '', location.pathname);
}})();
</script>'''

def dash_client(R):
    return f'''<div class="dash">
<aside aria-label="Portal sections"><h4>Client portal</h4><a class="cur" href="#overview">Overview</a><a href="#timeline">Timeline</a><a href="#updates">Updates</a><a href="#photos">Photos</a><a href="#docs">Documents</a><a href="#messages">Messages</a><a href="#appointments">Appointments</a><button type="button" data-signout>Sign out</button></aside>
<main>
 <div class="demo" data-demo><b>Preview with sample data.</b> This shows the portal layout. No real client information is shown, and nothing here is connected to a live project.</div>
 <div data-portal>
 <h1 style="font-size:2.4rem" id="overview">Welcome, <span data-cname>Sample Client</span></h1>
 <div class="kpis"><div class="kpi"><small>Project</small><b style="font-size:1.4rem" data-pname>Sample Residence</b></div><div class="kpi"><small>Current stage</small><b style="font-size:1.4rem" data-pstage>Construction</b></div><div class="kpi"><small>Progress</small><b data-ppct>55%</b><div class="pbar"><i style="width:55%" data-pbar></i></div></div><div class="kpi"><small>Next appointment</small><b style="font-size:1.2rem">Site walkthrough</b></div></div>
 <div class="split" style="gap:20px;align-items:start">
  <div class="panel" id="timeline"><h2 class="h3">Construction timeline</h2><ol class="tl"><li class="done"><b>Consultation</b><br><small class="muted">Complete</small></li><li class="done"><b>Planning</b><br><small class="muted">Complete</small></li><li class="now"><b>Construction</b><br><small class="muted">In progress</small></li><li><b>Final handover</b><br><small class="muted">Upcoming</small></li></ol></div>
  <div class="panel" id="updates"><h2 class="h3">Latest updates</h2><ul class="ticks"><li>Sample update: framing inspection scheduled.</li><li>Sample update: windows delivered to site.</li><li>Sample update: weekly progress photos added.</li></ul></div>
 </div>
 <div class="panel" id="photos"><h2 class="h3">Progress photos</h2><div class="masonry" style="columns:4 160px">{"".join(f'<div class="it" style="cursor:default">{pic(k, R, alt="Sample progress photo")}</div>' for k in ["elevation","drive_garage","garage_add","entry"])}</div></div>
 <div class="split" style="gap:20px;align-items:start">
  <div class="panel" id="docs"><h2 class="h3">Documents</h2><table class="tbl stack"><thead><tr><th>Document</th><th>Type</th><th>Added</th></tr></thead><tbody><tr><td>Sample agreement</td><td>PDF</td><td>Sample date</td></tr><tr><td>Sample plans</td><td>PDF</td><td>Sample date</td></tr></tbody></table></div>
  <div class="panel" id="messages"><h2 class="h3">Messages</h2><div class="msg" style="padding:12px;border:1px solid var(--line);margin-bottom:10px"><b>Hayat Builder</b><br>Sample message: we'll be on site Monday morning.</div><form class="form" style="grid-template-columns:1fr" data-demo-form><div class="f"><label for="m-text">New message</label><textarea id="m-text" style="min-height:80px"></textarea></div><button class="btn btn-dark" type="submit">Send message</button><div data-out aria-live="polite"></div></form></div>
 </div>
 <div class="panel" id="appointments"><h2 class="h3">Appointments</h2><p>Sample: Site walkthrough, Eastern Time. <a href="{R}book-consultation.html">Request a new appointment</a></p></div>
 </div>
</main></div>'''

def dash_admin(R):
    return f'''<div class="dash">
<aside aria-label="Admin sections"><h4>Admin</h4>
 <button type="button" class="cur" data-tab="overview">Overview</button><button type="button" data-tab="sheet">Google Sheets</button><button type="button" data-tab="site">Edit website</button><button type="button" data-tab="leads">Enquiries</button><button type="button" data-tab="bookings">Bookings</button><button type="button" data-tab="settings">Settings</button><button type="button" data-tab="password">Change password</button>
 <form method="post" action="/api/admin-logout"><button type="submit">Sign out</button></form>
</aside>
<main>
 <div class="demo" data-starting hidden role="status"><b>Change your password to see your enquiries and edit the website.</b> You are using the starting password, which is easy to guess. Customer details and website editing stay locked until you change it. <button class="btn btn-dark" type="button" data-goto="password" style="margin-top:10px;display:flex">Change password</button></div>
 <div class="demo" data-demo role="status">Loading your enquiries…</div>
 <section data-panel="overview" style="padding:0"><h1 style="font-size:2.4rem">Website overview</h1><div class="kpis" data-kpis></div><div class="panel" data-sheet-card hidden></div><div class="panel"><h3>Pipeline by status</h3><div data-pipeline></div></div></section>
 <section data-panel="leads" style="padding:0" hidden><h2 style="font-size:2.4rem">Enquiries</h2>
  <div class="panel" data-board="leads"><div class="gal-tools"><label class="search"><span class="sr">Search enquiries</span><input type="search" placeholder="Search name, phone, reference" data-q></label><div class="f" style="min-width:220px"><label class="sr" for="f-leads">Status</label><select id="f-leads" data-filter><option value="">All statuses</option></select></div><button class="btn btn-ghost" type="button" data-export>Copy CSV</button></div>
  <table class="tbl stack"><thead><tr><th>Name</th><th>Service</th><th>Received</th><th>Status</th><th><span class="sr">Open</span></th></tr></thead><tbody data-rows></tbody></table><p data-say class="muted" aria-live="polite"></p></div></section>
 <section data-panel="bookings" style="padding:0" hidden><h2 style="font-size:2.4rem">Bookings</h2>
  <div class="panel" data-board="bookings"><div class="gal-tools"><label class="search"><span class="sr">Search bookings</span><input type="search" placeholder="Search name, phone, reference" data-q></label><div class="f" style="min-width:220px"><label class="sr" for="f-bookings">Status</label><select id="f-bookings" data-filter><option value="">All statuses</option></select></div><button class="btn btn-ghost" type="button" data-export>Copy CSV</button></div>
  <table class="tbl stack"><thead><tr><th>Name</th><th>Type</th><th>Requested time</th><th>Status</th><th><span class="sr">Open</span></th></tr></thead><tbody data-rows></tbody></table><p data-say class="muted" aria-live="polite"></p></div></section>
 <section data-panel="sheet" style="padding:0" hidden data-sheet><h2 style="font-size:2.4rem">Google Sheets</h2><p class="panel" role="status">Loading…</p></section>
 <section data-panel="site" style="padding:0" hidden data-editor><link rel="stylesheet" href="{R}assets/css/editor.css"><h2 style="font-size:2.4rem">Edit website</h2><p data-ed-load class="panel" role="status">Loading the editor…</p></section>
 <section data-panel="settings" style="padding:0" hidden><h2 style="font-size:2.4rem">Website settings</h2><div class="panel"><h3>Sign-in</h3><p class="muted">Change the password for this admin panel.</p><button class="btn btn-ghost" type="button" data-goto="password">Change password</button></div></section>
 <section data-panel="password" style="padding:0" hidden><h2 style="font-size:2.4rem">Change password</h2><div class="panel">
  <form class="form" method="post" action="/api/admin-password" style="grid-template-columns:1fr;max-width:440px">
   <div data-pwmsg role="alert"></div>
   <input type="text" name="username" autocomplete="username" hidden>
   <div class="f"><label for="p-cur">Current password</label><input id="p-cur" name="current" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required></div>
   <div class="f"><label for="p-new">New password</label><input id="p-new" name="new" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="10" maxlength="200" required><p class="hint">At least 10 characters.</p></div>
   <div class="f"><label for="p-rep">New password again</label><input id="p-rep" name="repeat" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="10" maxlength="200" required></div>
   <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-showpw style="width:20px;height:20px;min-height:0">Show password</label>
   <button class="btn btn-dark" type="submit">Change password</button>
  </form><p class="muted" style="margin-top:18px">Every other phone or computer is signed out when you change it.</p></div></section>
</main></div>'''

def legal(kind):
    def body(R):
        if kind == "privacy":
            secs = [("What we collect", "When you contact us, request an estimate or book a consultation, we collect the details you provide: your name, phone number, email address, project location and ZIP code, project details, and any photos or plans you choose to upload."),
                    ("How we use it", "We use your details only to respond to your enquiry, prepare estimates, arrange consultations and manage your project. We do not sell your personal information."),
                    ("Analytics and cookies", "If analytics are enabled on this website, they run only after you accept them in the cookie banner. You can withdraw consent at any time by clearing your browser's site data."),
                    ("Client portal", "Clients with portal accounts can see only their own project information. Documents and photos in the portal are stored privately."),
                    ("How long we keep it", "We keep enquiry and project records for as long as needed for the purposes above and to meet legal obligations."),
                    ("Your choices", f"You can ask us to access, correct or delete your information by emailing {SITE['email']} or calling {SITE['phone']}."),
                    ("Contact", f"Hayat Builder LLC, New Jersey, USA. {SITE['email']}, {SITE['phone']}.")]
            title = "Privacy Policy"
        else:
            secs = [("Using this website", "This website provides general information about Hayat Builder LLC and its construction services in New Jersey. By using it you agree to these terms."),
                    ("Estimates are not quotations", "Budget ranges you select and any preliminary estimate are non-binding and subject to a professional assessment. A project begins only under a written agreement signed by both parties."),
                    ("Content", "Photographs on this site show work by Hayat Builder LLC unless clearly labelled as a conceptual illustration. Articles are general guidance, not professional engineering advice."),
                    ("Client portal", "Portal accounts are personal. Keep your password private and tell us if you suspect unauthorised access."),
                    ("Liability", "We work to keep information accurate but provide this website as is. Contact us to confirm anything important to your project."),
                    ("Contact", f"{SITE['email']}, {SITE['phone']}.")]
            title = "Terms of Use"
        s = "".join(f"<h2>{E(h)}</h2><p>{E(t)}</p>" for h, t in secs)
        return phero(R, "Legal", title, "Last updated: <span>December 21, 2026</span>. Draft for review by Hayat Builder.", [("Home", "index.html"), (title, ("privacy-policy" if kind == "privacy" else "terms-of-use") + ".html")]) + f'<section class="on-light"><div class="wrap prose">{s}</div></section>'
    return body

def notfound(R):
    return f'''<section class="err404 blueprint"><div><p class="n" aria-hidden="true">404</p><h1 style="font-size:clamp(2rem,4vw,3rem)">This page isn't on the plans</h1><p class="lead" style="margin:0 auto 28px;color:rgba(246,242,233,.8)">The page you're looking for has moved or never existed.</p><div class="row" style="justify-content:center"><a class="btn btn-gold" href="{R}index.html">Back to home {ar()}</a><a class="btn btn-line" href="{R}services.html">Our services</a><a class="btn btn-line" href="{R}contact.html">Contact</a></div></div></section>'''

# ======================= BUILD =======================
def write_csp():
    """Put the Content-Security-Policy in vercel.json. Only this site's own files and the exact inline scripts
    in the built pages may run, so rebuild after changing any inline script."""
    hashes = set()
    for doc in FILES.values():
        for attrs, code in re.findall(r"<script([^>]*)>(.*?)</script>", doc, re.S):
            if "src=" not in attrs and "ld+json" not in attrs:
                hashes.add("'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'")
    csp = "; ".join([
        "default-src 'self'",
        "script-src 'self' " + " ".join(sorted(hashes)),
        "style-src 'self' 'unsafe-inline'",  # the pages use style attributes
        f"img-src 'self' data: blob: {SUPABASE_URL}/storage/v1/object/public/site-photos/",  # new photos, in the editor and its preview
        f"connect-src 'self' {SUPABASE_URL}",  # photos and plans go straight into private storage
        "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'",
        "upgrade-insecure-requests",
    ])
    path = os.path.join(ROOT, "vercel.json")
    old = open(path).read()
    doc, n = re.subn(r'("key": "Content-Security-Policy", "value": )"[^"]*"', lambda m: m[1] + json.dumps(csp), old)
    assert n == 1, "vercel.json needs exactly one Content-Security-Policy header"
    keep("vercel.json", doc)

def keep(path, text):
    """Files Vercel reads before or beside this build. They must be committed, so a deployment with an old copy stops here."""
    full = os.path.join(ROOT, path)
    if os.path.exists(full) and open(full).read() == text: return
    if os.environ.get("VERCEL"): sys.exit(f"{path} is out of date. Run python3 _build/build.py and commit the result.")
    open(full, "w").write(text)

def published():
    """What the owner last published, from the database. Without the database key (on a computer) the starting content is used.
    If the database cannot be reached the build stops, and the website that is already live stays as it is."""
    key, url = os.environ.get("SITE_API_KEY"), os.environ.get("SUPABASE_URL")
    if not key or not url: return None, {}
    body = json.dumps({"action": "content_live", "environment": os.environ.get("VERCEL_ENV", "development")}).encode()
    for wait in (3, 8, 20, 0):
        try:
            req = urllib.request.Request(url + "/functions/v1/site-api", body, {"content-type": "application/json", "x-site-key": key})
            d = json.load(urllib.request.urlopen(req, timeout=20))
            return d["id"], d["content"] or {}
        except Exception as e:
            if not wait: sys.exit(f"The published content could not be read ({e}). The live website was not changed.")
            time.sleep(wait)

def used_photos():
    seen = set(re.findall(r"u_[0-9a-f]{16}", "".join(FILES.values())))
    return {k: v for k, v in UPLOADS.items() if k in seen}

def write_site(version):
    """dist/ is everything the public can open. Photos added in the editor are copied in, so visitors never wait for the database."""
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(DIST, "assets"))
    shutil.copy(os.path.join(ROOT, "site.webmanifest"), DIST)
    for k, u in used_photos().items():
        for name in [f"{k}.jpg"] + [f"{k}-{w}.{u['ext']}" for w in u["sizes"]]:
            data = urllib.request.urlopen(PHOTO_URL + name, timeout=30).read()
            open(os.path.join(DIST, "assets/img", name), "wb").write(data)
    for path, text in {**FILES, "assets/js/config.js": config_js(), "content-version.json": json.dumps({"version": version})}.items():
        out = os.path.join(DIST, path)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, "w").write(text)

def main():
    # First with the starting content: the committed files must not depend on what is published.
    apply({}); pages()
    write_csp()
    keep("api/_admin.html", FILES["admin.html"])
    keep("api/_content.json", json.dumps({"sections": schema.SECTIONS, "photos": {k: {"src": f"/assets/img/{v[0]}-400.webp", "alt": v[1]} for k, v in IMG.items() if not k.startswith("pair_")}}, ensure_ascii=False, indent=1) + "\n")
    version, changes = published()
    apply(changes); pages()
    del FILES["admin.html"]  # never public: api/admin.js serves api/_admin.html after sign-in
    write_site(version)
    print("built", len(PAGES), "indexed pages, content version", version)

def preview(changes, path, link):
    """One page of a draft, for api/site_preview.py. None if there is no such page."""
    global ONLY
    apply(changes, link)
    ONLY = path
    pages()
    if path == "config.js":  # requests sent from a preview are not saved
        return config_js() + 'window.HB_CONFIG.formEndpoint = "";\n'
    doc = FILES.get(path)
    return doc and doc.replace('src="/assets/js/config.js"', f'src="/preview/config.js?{link}"').replace("<body>", '<body><p style="position:fixed;z-index:200;left:50%;top:6px;transform:translateX(-50%);margin:0;padding:4px 14px;border-radius:99px;background:#D5AD62;color:#09271D;font:700 13px/1.5 sans-serif;white-space:nowrap;pointer-events:none">Preview, not live yet</p>', 1)

def pages():
    page("index.html", "Hayat Builder LLC | General Contractor in New Jersey", "New Jersey general contractor for new house construction, extensions, concrete driveways, sidewalks and renovations. Licensed & insured, NJ #13VH13817900. Free estimates.", home, "index.html", scripts=("home.js", "forms.js"), prio=1.0)
    page("about.html", "About Hayat Builder LLC | New Jersey General Contractor", "Hayat Builder LLC is a licensed and insured New Jersey general contractor focused on quality craftsmanship, clear communication and attention to detail.", about, "about.html", prio=0.8)
    page("services.html", "Construction Services in New Jersey | Hayat Builder LLC", "New house construction, extensions, concrete driveways, sidewalk installation and renovations & additions across New Jersey.", services_index, "services", prio=0.9)
    for s in SERVICES: service_page(s)
    page("projects.html", "Projects & Gallery | Hayat Builder LLC, New Jersey", "Completed construction projects by Hayat Builder LLC in New Jersey, with a filterable photo gallery.", projects_index, "projects.html", prio=0.8)
    for p in PROJECTS: project_page(p)
    page("process.html", "Our Construction Process | Hayat Builder LLC", "Consultation, planning, construction and final handover: how Hayat Builder LLC runs your project.", process, "process.html", prio=0.7)
    page("testimonials.html", "Client Testimonials | Hayat Builder LLC", "Genuine reviews from Hayat Builder LLC customers in New Jersey.", testimonials, "testimonials.html", noindex=not REVIEWS, prio=0.5)
    page("service-areas.html", "Service Areas in New Jersey | Hayat Builder LLC", "Hayat Builder LLC serves residential and commercial clients in New Jersey. Check your location.", areas, "service-areas.html", scripts=("nj-places.js",), prio=0.7)
    page("blog.html", "Blog & Insights | Hayat Builder LLC", "Practical construction guidance for New Jersey homeowners.", blog, "blog.html", prio=0.6)
    for p in POSTS: post_page(p)
    page("contact.html", "Contact Hayat Builder LLC | (732) 642-9879", "Call (732) 642-9879 or email info@hayatbuilderllc.com. New Jersey general contractor, licensed & insured.", contact, "contact.html", scripts=("forms.js",), prio=0.9)
    page("free-estimate.html", "Request a Free Estimate | Hayat Builder LLC", "Request a free, no-obligation construction estimate in New Jersey using our step-by-step estimate builder.", estimate, "free-estimate.html", scripts=("nj-places.js", "forms.js"), prio=0.9)
    page("book-consultation.html", "Book a Consultation | Hayat Builder LLC", "Request a consultation with Hayat Builder LLC. All times in Eastern Time.", booking, "book-consultation.html", scripts=("nj-places.js", "hours.js", "forms.js"), prio=0.8)
    page("client-login.html", "Client Login | Hayat Builder LLC", "Sign in to the Hayat Builder client portal.", login, "client-login.html", scripts=("portal.js",), noindex=True, light=True)
    page("client-dashboard.html", "Client Dashboard | Hayat Builder LLC", "Hayat Builder client project dashboard.", dash_client, "client-login.html", scripts=("portal.js",), noindex=True)
    page("admin.html", "Admin Dashboard | Hayat Builder LLC", "Hayat Builder administration.", dash_admin, "", scripts=("portal.js", "sheet.js", "editor.js"), noindex=True)
    page("admin-portal.html", "Admin Portal | Hayat Builder LLC", "Sign in to the Hayat Builder admin panel.", admin_portal, "", scripts=("portal.js",), noindex=True, light=True)
    page("privacy-policy.html", "Privacy Policy | Hayat Builder LLC", "How Hayat Builder LLC collects and uses personal information.", legal("privacy"), "", prio=0.3)
    page("terms-of-use.html", "Terms of Use | Hayat Builder LLC", "Terms for using the Hayat Builder LLC website.", legal("terms"), "", prio=0.3)
    page("404.html", "Page Not Found | Hayat Builder LLC", "The page you are looking for could not be found.", notfound, "", noindex=True)
    # contact page gets forms.js too
    # sitemap + robots
    sm = "".join(f'<url><loc>{SITE["base_url"]}/{"" if p=="index.html" else p.replace(".html","")}</loc><priority>{pr:.1f}</priority></url>' for p, pr in PAGES)
    FILES["sitemap.xml"] = (f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{sm}</urlset>\n')
    FILES["robots.txt"] = (f'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /preview\nDisallow: /client-dashboard\nDisallow: /client-login\n\nSitemap: {SITE["base_url"]}/sitemap.xml\n')

if __name__ == "__main__":
    main()
