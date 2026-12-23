"""What the owner can change in the admin panel's website editor, and the starting value of everything.

build.py writes this to api/_content.json, which the editor (assets/js/editor.js) draws its forms from and
api/_content.js checks every save against. build.apply() puts the saved changes into the pages.

Only changes are stored, never the starting values, so editing a default here still reaches the live site
wherever the owner has not changed that part. In headings, *words between stars* are shown in the accent style."""
from content import SITE, IMG, SERVICES, PROJECTS, GALLERY_TAGS, CATEGORIES, WHY, PROCESS, POSTS, HOURS, HOLIDAYS

ICON_NAMES = {"house": "House", "extend": "Extension", "drive": "Driveway", "walk": "Walkway", "tools": "Tools", "build": "Building", "plan": "Plan", "crane": "Crane"}
PAGES_NOTE = "Put *stars* around words in a heading to show them in the gold style."

def f(key, label, type="text", default="", max=None, **more):
    return {"key": key, "label": label, "type": type, "default": default,
            "max": max or {"text": 120, "area": 600, "lines": 1500}.get(type), **more}

def items(key, label, fields, default, item="item", most=30, fixed=False, **more):
    return {"key": key, "label": label, "type": "list", "fields": fields, "default": default, "item": item, "most": most, "fixed": fixed, **more}

def post_text(body):
    return "\n\n".join("## " + v if k == "h2" else "\n".join("- " + x for x in v) if k == "ul" else v for k, v in body)

PAIR = [f("title", "Title", max=80), f("text", "Text", "area", max=300)]
def pairs(rows): return [{"title": t, "text": d} for t, d in rows]

LAYOUT = [("strip", "Four short promises"), ("about", "About us, with the photo slider"), ("services", "Services"),
          ("blueprint", "From Blueprint to Reality (scroll drawing)"), ("why", "Why choose us"), ("projects", "Our projects"),
          ("reviews", "Customer reviews (appears once you add reviews)"), ("explorer", "3D house"), ("process", "Our process"), ("quote", "Free estimate form")]

SECTIONS = [
 {"key": "layout", "title": "Home page layout", "help": "Choose which parts of the home page are shown, and in what order. The big photo always stays at the top.", "page": "", "fields": [
    f("home", "Parts of the home page", "order", [{"id": i, "show": True} for i, _ in LAYOUT], options=dict(LAYOUT)),
 ]},
 {"key": "home", "title": "Home page words and photos", "help": PAGES_NOTE, "page": "", "fields": [
    f("hero_kicker", "Top: small line", default="New Jersey General Contractor"),
    f("hero_title", "Top: big heading (each line on its own row)", "lines", "Building Quality\nHomes for a\n*Brighter Tomorrow*", 120, rows=4),
    f("hero_text", "Top: text", "area", "From new house construction to extensions, concrete driveways and sidewalks, Hayat Builder LLC delivers quality craftsmanship, reliable service, and attention to detail."),
    f("hero_photo", "Top: photo on computers", "photo", "front_wide"),
    f("hero_photo_phone", "Top: photo on phones", "photo", "finished"),
    items("strip", "Four short promises", [f("title", "Title", max=50), f("text", "Small text", max=60)],
          pairs([("Quality Craftsmanship", "Built with care"), ("On-Time & On-Budget Focus", "Careful planning"), ("Residential & Commercial", "Homes and businesses"), ("Free Estimates", "No-obligation")]), "promise", fixed=True),
    f("about_title", "About us: heading", default="Trusted. Experienced. *Local.*"),
    f("about_text", "About us: text", "area", "A New Jersey general contractor that stays with your project from the first conversation to the finished home."),
    items("pledges", "About us: three points", PAIR, pairs([
          ("Trusted", f"Licensed and insured, {SITE['license_full']}. Your estimate is free, with no obligation."),
          ("Experienced", "New houses, extensions, concrete work and renovations, for homes and for businesses."),
          ("Local", "We work across New Jersey, with clear communication and attention to detail at every stage.")]), "point", fixed=True),
    f("services_title", "Services: heading", default="Comprehensive Construction Services"),
    f("services_text", "Services: text", "area", "A full range of residential and commercial construction services, built on quality and a commitment to excellence."),
    f("blueprint_title", "Scroll drawing: heading", default="From Blueprint *to Reality*"),
    f("blueprint_text", "Scroll drawing: text", "area", "Scroll to watch a home take shape, from the first drawn line to a finished Hayat Builder project."),
    f("why_title", "Why choose us: heading", default="Why Homeowners Choose Hayat Builder"),
    f("projects_title", "Projects: heading", default="Craftsmanship in *Every Detail*"),
    f("projects_text", "Projects: text", "area", "A completed new home by Hayat Builder: white stucco, a stone base, black-framed windows and a concrete driveway and walkway."),
    f("projects_photo", "Projects: photo", "photo", "three_q"),
    f("projects_caption", "Projects: words under the photo", default="New two-story home, New Jersey."),
    f("reviews_title", "Reviews: heading", default="What our clients *say*"),
    f("explorer_title", "3D house: heading", default="Explore a House in 3D"),
    f("explorer_text", "3D house: text", "area", "Rotate a conceptual house model and tap the markers to see which part of a home each of our services covers."),
    f("process_title", "Process: heading", default="From Vision to *Reality*"),
    f("process_text", "Process: text", "area", "A clear, straightforward process designed to help you move forward with confidence."),
    f("process_photo", "Process: photo", "photo", "building"),
    f("process_caption", "Process: words under the photo", default="On site: a Hayat Builder home under construction."),
    f("quote_title", "Estimate form: heading", default="Tell us what you want to *build*"),
    f("quote_text", "Estimate form: text", "area", "Fill in the form and it opens WhatsApp with your details already written. Press send there and it lands straight in our chat."),
 ]},
 {"key": "services", "title": "Services", "help": "Change, add, hide or reorder your services. The five original services can be hidden but not deleted, because other parts of the site link to them.", "page": "services", "fields": [
    items("items", "Services", [
        f("name", "Name", max=60, need=True), f("show", "Show on the website", "bool", True), f("short", "Short description", "area", max=200, need=True),
        f("icon", "Icon", "select", "build", options=ICON_NAMES),
        f("card", "Photo on the service card", "photo", "front_wide"), f("img", "Photo at the top of its page", "photo", "front_wide"),
        f("side", "Photo beside the text", "photo", "three_q"), f("figcap", "Words under that photo", max=160),
        f("intro", "Introduction", "area", max=800), f("body", "More text (leave an empty line between paragraphs)", "lines", max=4000, rows=6),
        f("benefits", "Points with a tick (one on each line)", "lines", max=800, rows=5),
        items("faqs", "Questions and answers", [f("q", "Question", max=200, need=True), f("a", "Answer", "area", max=1000, need=True)], [], "question", 15)],
        [{"slug": s["slug"], "name": s["name"], "show": True, "short": s["short"], "icon": s["icon"], "card": s.get("card", s["img"]), "img": s["img"],
          "side": s.get("fig", s["img2"]), "figcap": s.get("figcap", "From a completed Hayat Builder project."), "intro": s["intro"], "body": "\n\n".join(s["body"]),
          "benefits": "\n".join(s["benefits"]), "faqs": [{"q": q, "a": a} for q, a in s["faqs"]]} for s in SERVICES], "service", 15, title="name", slug=True, keep=True)]},
 {"key": "projects", "title": "Projects", "help": "Add each finished job with its photos. Each project gets its own page.", "page": "projects", "fields": [
    items("items", "Projects", [
        f("title", "Project name", max=80, need=True), f("show", "Show on the website", "bool", True), f("location", "Town or area", default="New Jersey", max=80),
        f("tags", "Type of work", "multi", [], options=CATEGORIES), f("cover", "Main photo", "photo", "front_wide"),
        f("summary", "Short description", "area", max=400, need=True), f("description", "Full description (leave an empty line between paragraphs)", "lines", max=4000, rows=6),
        f("scope", "Work done (one on each line)", "lines", max=800, rows=4), f("gallery", "Photos of this project", "photos", [], most=30)],
        [{"slug": p["slug"], "title": p["title"], "show": True, "location": p["location"], "tags": p["tags"], "cover": p["cover"], "summary": p["summary"],
          "description": "\n\n".join(p["description"]), "scope": "\n".join(p["scope"]), "gallery": p["gallery"]} for p in PROJECTS], "project", 60, title="title", slug=True)]},
 {"key": "gallery", "title": "Photo gallery", "help": "The photos on the Projects page.", "page": "projects", "fields": [
    items("items", "Photos", [f("photo", "Photo", "photo", "front_wide"), f("caption", "What the photo shows", max=200, need=True), f("tags", "Type of work", "multi", [], options=CATEGORIES)],
        [{"photo": k, "caption": IMG[k][1], "tags": t} for k, t in GALLERY_TAGS.items()], "photo", 120, title="caption")]},
 {"key": "reviews", "title": "Customer reviews", "help": "Add only real reviews, with the customer's permission. Once you add one, the reviews appear on the home page and get their own page.", "page": "testimonials", "fields": [
    items("items", "Reviews", [f("name", "Customer name, for example Sara K.", max=80, need=True), f("text", "What they said", "area", max=1200, need=True),
        f("rating", "Stars", "select", "5", options={"5": "5 stars", "4": "4 stars", "3": "3 stars", "2": "2 stars", "1": "1 star", "": "Do not show stars"}),
        f("project", "Type of job", max=80), f("location", "Town", max=80)], [], "review", 60, title="name")]},
 {"key": "compare", "title": "Before and after photos", "help": "Two photos of the same place. They appear with a slider on the Projects page.", "page": "projects", "fields": [
    items("items", "Before and after", [f("title", "What it shows", max=120, need=True), f("before", "Before", "photo", "building"), f("after", "After", "photo", "finished")], [], "pair", 20, title="title")]},
 {"key": "about", "title": "About page", "help": PAGES_NOTE, "page": "about", "fields": [
    f("title", "Main heading", default="Trusted. Experienced. *Local.*"),
    f("text", "Text under it", "area", "Hayat Builder LLC is a New Jersey general contractor specializing in home construction, extensions, concrete work and renovations."),
    f("photo", "Top photo", "photo", "elevation"),
    f("who_title", "Who we are: heading", default="A general contractor built on *care*"),
    f("who_text", "Who we are: first paragraph", "area", "Hayat Builder LLC provides general contractor services across New Jersey, specializing in new house construction, extensions, concrete work, and renovation projects."),
    f("who_more", "Who we are: more text", "area", "Our approach focuses on quality craftsmanship, clear communication, and attention to detail from the first conversation through project completion. We work with homeowners and businesses on residential and commercial projects, and every project starts with a free, no-obligation estimate.", 1500),
    f("who_photo", "Who we are: photo", "photo", "garage_drive_p"),
    f("who_caption", "Who we are: words under the photo", default="Concrete driveway and garage, completed Hayat Builder home."),
    f("mission_title", "Mission: heading", default="Building quality homes for a *brighter tomorrow*"),
    f("mission_text", "Mission: text", "area", "Our mission is to turn our clients' plans into well-built homes and spaces, delivered with honest communication and careful workmanship."),
    items("values", "Our values", PAIR, pairs([("Quality craftsmanship.", "Thoughtful workmanship on every part of the job."), ("Clear communication.", "Straightforward discussions and regular updates."),
          ("Attention to detail.", "From foundations to finishes."), ("Respect for your budget and schedule.", "Careful planning before work begins.")]), "value", 8),
    f("site_photo", "Licensing: photo", "photo", "building"),
    f("site_caption", "Licensing: words under the photo", default="Our builders at work on a Hayat Builder home."),
 ]},
 {"key": "why", "title": "Why choose us", "help": "The six reasons on the home page and the About page.", "page": "about", "fields": [
    items("items", "Reasons", PAIR, pairs([(t, d) for _, t, d in WHY]), "reason", fixed=True)]},
 {"key": "process", "title": "Our process", "help": "The four stages on the home, Services and Process pages.", "page": "process", "fields": [
    items("items", "Stages", PAIR + [f("photo", "Photo on the Process page", "photo", "entry")],
          [{"title": t, "text": d, "photo": k} for (_, t, d), k in zip(PROCESS, ["entry", "elevation", "building", "finished"])], "stage", fixed=True)]},
 {"key": "pages", "title": "Headings on other pages", "help": PAGES_NOTE, "page": "contact", "fields": [
    f("services_title", "Services page: heading", default="Comprehensive Construction *Services*"),
    f("services_text", "Services page: text", "area", "Residential and commercial construction across New Jersey, from new homes and extensions to concrete driveways, sidewalks and renovations."),
    f("projects_title", "Projects page: heading", default="Craftsmanship in *Every Detail*"),
    f("projects_text", "Projects page: text", "area", "Real projects completed by Hayat Builder LLC. We only show work the company has supplied and verified."),
    f("process_title", "Process page: heading", default="From Vision to *Reality*"),
    f("process_text", "Process page: text", "area", "A clear, straightforward four-stage process designed to help you move forward with confidence."),
    f("areas_title", "Service areas page: heading", default="Serving *New Jersey*"),
    f("areas_text", "Service areas page: text", "area", "Hayat Builder LLC provides residential and commercial construction services in New Jersey."),
    f("blog_title", "Blog page: heading", default="Insights for *homeowners*"),
    f("blog_text", "Blog page: text", "area", "Practical guidance on planning construction projects in New Jersey."),
    f("contact_title", "Contact page: heading", default="Let's Build Something *Great Together*"),
    f("contact_text", "Contact page: text", "area", "Tell us about your project and we will get back to you."),
    f("cta_title", "Green band near the bottom: heading", default="Let's Build Something Great Together"),
    f("cta_text", "Green band near the bottom: text", "area", "Tell us about your project and request a free, no-obligation estimate."),
    f("footer_line", "Bottom of every page: big line", default="Your Vision. *Our Expertise.*"),
    f("footer_text", "Bottom of every page: text", "area", "General contractor serving New Jersey with new homes, extensions, concrete work and renovations."),
 ]},
 {"key": "posts", "title": "Blog articles", "help": "Start a line with ## for a heading, or with - for a list.", "page": "blog", "fields": [
    items("items", "Articles", [f("title", "Title", max=140, need=True), f("show", "Show on the website", "bool", True), f("cat", "Topic", max=40, default="Advice"),
        f("date", "Date", "date", ""), f("desc", "Short summary", "area", max=300, need=True), f("body", "Article", "lines", max=20000, rows=14)],
        [{"slug": p["slug"], "title": p["title"], "show": True, "cat": p["cat"], "date": p["date"], "desc": p["desc"], "body": post_text(p["body"])} for p in POSTS], "article", 100, title="title", slug=True)]},
 {"key": "contact", "title": "Phone, email and license", "help": "Changes everywhere on the website at once.", "page": "contact", "fields": [
    f("phone", "Phone number", "phone", SITE["phone"], need=True), f("whatsapp", "WhatsApp number that receives the forms", "phone", SITE["phone"], need=True),
    f("email", "Email", "email", SITE["email"], need=True), f("area", "Area", default=SITE["area"], max=80, need=True),
    f("license", "NJ license number", "code", "13VH13817900", 30, need=True)]},
 {"key": "hours", "title": "Consultation hours and holidays", "help": "The days and times customers can ask for on the booking page. All times are New Jersey time.", "page": "book-consultation", "fields": [
    f("week", "Open hours", "week", HOURS["week"]),
    f("slotMinutes", "Length of one appointment", "select", str(HOURS["slotMinutes"]), options={"30": "30 minutes", "60": "1 hour", "90": "1 hour 30 minutes", "120": "2 hours"}),
    f("leadDays", "Earliest booking", "select", str(HOURS["leadDays"]), options={"0": "The same day", "1": "The next day", "2": "2 days ahead", "3": "3 days ahead", "7": "1 week ahead"}),
    f("horizonDays", "Latest booking", "select", str(HOURS["horizonDays"]), options={"30": "30 days ahead", "60": "60 days ahead", "90": "90 days ahead", "180": "6 months ahead"}),
    f("holidays", "Closed on these holidays every year", "multi", HOURS["holidays"], options=HOLIDAYS),
    items("closedDates", "Other days you are closed", [f("from", "First day", "date", need=True), f("to", "Last day (leave empty for one day)", "date"), f("reason", "Reason customers see, for example: vacation", max=60)],
          HOURS["closedDates"], "closed days", 60, title="from")]},
]
