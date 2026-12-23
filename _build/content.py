# Single source of truth for company facts and page content.
# These are the starting values: what the owner publishes from the admin panel (see schema.py) goes on top.
# Only facts from the original site / company brief live here. Anything not yet
# confirmed by Hayat Builder is marked PENDING and rendered as such.

SITE = {
    "name": "Hayat Builder LLC",
    "phone": "(732) 642-9879",
    "tel": "+17326429879",
    "email": "info@hayatbuilderllc.com",
    "area": "New Jersey, USA",
    "license": "NJ #13VH13817900",
    "license_full": "NJ License #13VH13817900",
    "headline": "Building Quality Homes for a Brighter Tomorrow",
    "tagline": "Your Vision. Our Expertise.",
    # The address Vercel serves the site on; njhomerenovation.com redirects to it.
    "base_url": "https://www.njhomerenovation.com",
}

# Photos: all ten are from one completed Hayat Builder new-home project (per the original site).
IMG = {
    "front_wide": ("home-front-wide", "Two-story white stucco home with stone base, black windows and a long concrete driveway, built by Hayat Builder", 1536, 1024),
    "elevation": ("home-front-elevation", "Front elevation of a new Hayat Builder home with twin gables, black entry door and stone steps", 800, 518),
    "drive_garage": ("driveway-garage", "Wide concrete driveway leading to a black garage door, with stone retaining walls", 800, 598),
    "drive_side": ("driveway-side", "Concrete driveway running along the side of a new home beside a stone-faced planter wall", 800, 573),
    "garage_add": ("garage-addition", "Garage wing with a second-floor addition and black-framed windows", 493, 446),
    "three_q": ("home-three-quarter", "Three-quarter view of a completed Hayat Builder home with concrete driveway and front steps", 1100, 711),
    "entry": ("home-entry-portrait", "Front entry of a new home with stone steps, black railings and black double door", 510, 638),
    "garage_drive_p": ("garage-driveway-portrait", "Garage and concrete driveway of a new two-story home", 700, 875),
    "side_drive_p": ("side-driveway-portrait", "Concrete side driveway and stone retaining wall along a new home", 700, 875),
    # Supplied by the owner on 23 December 2026. pair_a / pair_b are the same two photos cropped to line up for the slider.
    "finished": ("home-finished", "Finished two-story white home with black windows, a stone entry, front steps and a concrete driveway", 1049, 1148),
    "building": ("build-progress", "Two-story home under construction with scaffolding around the front and builders at work", 1327, 896),
    "pair_a": ("build-progress", "The house under construction, with scaffolding, wrapped windows and builders at work", 1327, 896),
    "pair_b": ("build-finished", "The finished house: white walls, black windows, stone base and a new lawn", 1327, 896),
    "garage_car_p": ("garage-car-portrait", "Garage wing and front walkway of a newly built home", 510, 638),
}

SERVICES = [
    {
        "slug": "new-house-construction", "name": "New House Construction", "icon": "house",
        "img": "front_wide", "img2": "entry", "card": "finished", "fig": "building", "figcap": "A Hayat Builder home under construction.",
        "short": "Custom residential construction and the development of new homes.",
        "title": "New House Construction in New Jersey | Hayat Builder LLC",
        "desc": "New home construction across New Jersey by Hayat Builder LLC, a licensed and insured general contractor. Request a free estimate.",
        "h1": "New House Construction",
        "intro": "Building a new home is one of the biggest projects a family takes on. Hayat Builder LLC works with homeowners across New Jersey to plan and build new houses with quality craftsmanship, clear communication and attention to detail from the first conversation to the final walkthrough.",
        "body": [
            "We start by understanding how you want to live in the home: the number of rooms, the layout, the exterior look and the budget you are working with. From there we review plans, scope and next steps together so you know what is happening before work begins.",
            "During construction we keep you informed and focus on the details that make a home last, from the foundation and framing to the exterior finishes, driveway and walkways.",
        ],
        "benefits": ["One general contractor coordinating the build", "Clear communication at every stage", "Attention to detail in finishes and exterior work", "Free, no-obligation estimates", "Licensed & insured"],
        "faqs": [
            ("Do you offer free estimates for new homes?", "Yes. Hayat Builder LLC offers free estimates. Share your plans or ideas through the estimate form or call (732) 642-9879 and we will discuss next steps."),
            ("Do you work from my architect's plans?", "Tell us what you have. Whether you already have drawings or are still at the idea stage, we will review the project with you during the consultation."),
            ("How long does a new house take to build?", "It depends on the size of the home, the design, permits and site conditions. We discuss the expected schedule with you during planning rather than quoting a one-size-fits-all timeline."),
            ("Are you licensed and insured?", "Yes. Hayat Builder LLC is licensed and insured, and displays NJ License #13VH13817900."),
        ],
        "cat": "Custom Homes",
    },
    {
        "slug": "extensions", "name": "Extensions", "icon": "extend",
        "img": "garage_add", "card": "building", "img2": "three_q",
        "short": "Expand existing residential and commercial properties.",
        "title": "Home Extensions in New Jersey | Hayat Builder LLC",
        "desc": "House and building extensions in New Jersey. Add the space you need with Hayat Builder LLC, a licensed and insured general contractor.",
        "h1": "Extensions",
        "intro": "When your property no longer fits the way you live or work, an extension can add the room you need without moving. Hayat Builder LLC plans and builds extensions for residential and commercial properties across New Jersey.",
        "body": [
            "A good extension should feel like it was always part of the building. We look at how the new space connects to the existing structure, the roofline and the exterior finish, and talk through the scope with you before work starts.",
            "Whether it is extra living space, a larger kitchen or more room for a business, we keep you informed as the work progresses.",
        ],
        "benefits": ["Residential and commercial extensions", "Planning around your existing structure", "Clear updates while work is underway", "Free, no-obligation estimates"],
        "faqs": [
            ("Can you extend a commercial property?", "Yes. Hayat Builder LLC provides construction services for both residential and commercial properties."),
            ("Will an extension match my existing home?", "Matching the existing structure and exterior is part of planning. We review materials and design considerations with you before construction."),
            ("Who handles permits?", "Permit needs vary by town and project. We discuss what your project requires during planning."),
        ],
        "cat": "Extensions",
    },
    {
        "slug": "concrete-driveways", "name": "Concrete Driveways", "icon": "drive",
        "img": "drive_garage", "img2": "side_drive_p",
        "short": "Durable concrete driveways, including stamped and decorative finishes where available.",
        "title": "Concrete Driveway Contractor in New Jersey | Hayat Builder LLC",
        "desc": "Strong, smooth concrete driveways in New Jersey, including custom, stamped and decorative finishes where available. Free estimates from Hayat Builder LLC.",
        "h1": "Concrete Driveways",
        "intro": "A driveway is the first thing people see and something you use every day. Hayat Builder LLC installs strong, smooth, long-lasting concrete driveways for homes and businesses in New Jersey, including custom, stamped and decorative finishes where available.",
        "body": [
            "We look at the layout, slope and drainage of your site and talk through the finish you want before any concrete is poured.",
            "The driveway shown on this page was installed as part of a new home built by Hayat Builder, together with stone-faced retaining walls along its edge.",
        ],
        "benefits": ["New driveways and replacements", "Custom, stamped and decorative finishes where available", "Attention to layout and drainage", "Free, no-obligation estimates"],
        "faqs": [
            ("Do you offer stamped or decorative concrete?", "Custom, stamped and decorative finishes are available depending on the project. Ask about the finish you have in mind when you request an estimate."),
            ("Can you replace an old driveway?", "Yes, tell us about your current driveway in the estimate form and add photos if you can."),
            ("When can I drive on new concrete?", "Curing time depends on the mix and the weather. We will tell you when it is safe to use your new driveway."),
        ],
        "cat": "Concrete Driveways",
    },
    {
        "slug": "sidewalk-installation", "name": "Sidewalk Installation", "icon": "walk",
        "img": "drive_side", "img2": "garage_car_p",
        "short": "Safe and functional concrete walkways for residential and commercial properties.",
        "title": "Sidewalk Installation in New Jersey | Hayat Builder LLC",
        "desc": "Safe, durable concrete sidewalks and walkways for homes and businesses in New Jersey. Request a free estimate from Hayat Builder LLC.",
        "h1": "Sidewalk Installation",
        "intro": "Hayat Builder LLC installs safe, durable concrete sidewalks and walkways for homes and businesses across New Jersey that improve curb appeal and everyday use.",
        "body": [
            "A walkway needs to be level, well drained and comfortable underfoot. We plan the route, width and finish with you and keep the work tidy around your property.",
        ],
        "benefits": ["Residential walkways and front paths", "Commercial sidewalks", "Safe, even surfaces", "Free, no-obligation estimates"],
        "faqs": [
            ("Do you install sidewalks for businesses?", "Yes. We install concrete walkways for residential and commercial properties."),
            ("Can you combine a walkway with a new driveway?", "Yes. Many projects include both; mention it in your estimate request so we can plan them together."),
        ],
        "cat": "Sidewalks",
    },
    {
        "slug": "renovations-additions", "name": "Renovations & Additions", "icon": "tools",
        "img": "three_q", "img2": "elevation",
        "short": "Property improvements, structural additions and renovations.",
        "title": "Home Renovations & Additions in New Jersey | Hayat Builder LLC",
        "desc": "Renovations, structural additions and property improvements in New Jersey by Hayat Builder LLC, a licensed and insured general contractor.",
        "h1": "Renovations & Additions",
        "intro": "Upgrade your space with renovation and addition services tailored to your property's needs. Hayat Builder LLC handles property improvements, structural additions and renovations for homes and businesses in New Jersey.",
        "body": [
            "We begin by understanding what is not working in your current space and what you want to change. Then we review the scope, design considerations and next steps with you before work begins.",
        ],
        "benefits": ["Interior and exterior renovations", "Structural additions", "Clear communication throughout", "Free, no-obligation estimates"],
        "faqs": [
            ("Can I live in my home during a renovation?", "It depends on the scope. We will talk through access, noise and scheduling during planning."),
            ("Do you handle both small and large renovations?", "Tell us about your project in the estimate form and we will let you know how we can help."),
        ],
        "cat": "Renovations",
    },
]

# One verified project: the new home shown on the original site.
PROJECTS = [
    {
        "slug": "new-jersey-new-home",
        "title": "New Two-Story Home",
        "location": "New Jersey",
        "category": "Custom Homes",
        "tags": ["Custom Homes", "Concrete Driveways", "Sidewalks"],
        "cover": "front_wide",
        "summary": "A new two-story home with a white stucco exterior, stone base, black-framed windows, an attached garage and a long concrete driveway.",
        "description": [
            "This new home is the project shown throughout this website. The photographs show a two-story house with a white stucco exterior, a stone veneer base, twin front gables, black-framed windows and a black entry door reached by stone steps with black railings.",
            "The exterior work visible in the photos includes an attached garage wing, a wide concrete driveway and walkway, and stone-faced retaining walls along the driveway edge.",
        ],
        "scope": ["New house construction", "Concrete driveway", "Concrete walkway and front steps", "Stone-faced retaining walls"],
        "gallery": ["front_wide", "three_q", "elevation", "entry", "drive_garage", "drive_side", "garage_add", "garage_drive_p", "side_drive_p", "garage_car_p"],
        # Not shown on the site: details Hayat Builder still has to supply.
        "pending": ["Town / county", "Construction timeline", "Progress photos", "Before photos", "Project video"],
    }
]

GALLERY_TAGS = {
    "finished": ["Custom Homes", "Concrete Driveways"],
    "building": ["Custom Homes"],
    "front_wide": ["Custom Homes", "Concrete Driveways"],
    "three_q": ["Custom Homes", "Concrete Driveways"],
    "elevation": ["Custom Homes"],
    "entry": ["Custom Homes", "Sidewalks"],
    "drive_garage": ["Concrete Driveways"],
    "drive_side": ["Concrete Driveways", "Sidewalks"],
    "garage_add": ["Custom Homes"],
    "garage_drive_p": ["Concrete Driveways"],
    "side_drive_p": ["Concrete Driveways"],
    "garage_car_p": ["Custom Homes", "Sidewalks"],
}
CATEGORIES = ["Custom Homes", "Extensions", "Concrete Driveways", "Sidewalks", "Renovations", "Additions"]

WHY = [
    ("shield", "Quality Craftsmanship", "Thoughtful workmanship and attention to detail on every part of the job."),
    ("chat", "Clear Communication", "Straightforward project discussions and updates, so you always know where things stand."),
    ("clock", "On-Time & On-Budget Focus", "We plan carefully and work to keep your project on schedule and within the agreed budget."),
    ("build", "Residential & Commercial", "Construction services for homes and businesses across New Jersey."),
    ("receipt", "Free Estimates", "Discuss your project and request a no-obligation estimate."),
    ("eye", "Attention to Detail", "From foundations to finishes, the small things are checked, not assumed."),
]

PROCESS = [
    ("chat", "Consultation", "We discuss your project, goals, requirements, and budget."),
    ("plan", "Planning", "We review the project scope, design considerations, and next steps."),
    ("crane", "Construction", "Work progresses with attention to craftsmanship, communication, and quality."),
    ("key", "Final Handover", "We review the completed work and the agreed project details with you."),
]

# General guidance articles. Written as homeowner education, no company claims.
POSTS = [
    {
        "slug": "planning-a-concrete-driveway",
        "title": "Planning a Concrete Driveway: Questions to Ask Before You Pour",
        "desc": "What to think about before installing a new concrete driveway in New Jersey: layout, drainage, finish and timing.",
        "date": "2026-12-21", "cat": "Concrete",
        "body": [
            ("p", "A concrete driveway should last for many years, so a little planning up front goes a long way. These are the questions worth answering before any concrete is poured."),
            ("h2", "How will you use it?"),
            ("p", "Think about how many cars you park, whether larger vehicles will use it, and where people will walk. The answers shape the width, layout and whether a separate walkway makes sense."),
            ("h2", "Where will the water go?"),
            ("p", "Rain and melting snow need somewhere to go. Slope and drainage are planned before the pour so water runs away from the house and garage."),
            ("h2", "Which finish do you want?"),
            ("p", "A plain broom finish is practical and slip-resistant. Stamped and decorative finishes can add character. Ask your contractor which finishes are available for your project."),
            ("h2", "What about the weather?"),
            ("p", "Concrete needs the right conditions to cure well. Your contractor will plan the pour around the weather and tell you when the driveway is ready to use."),
            ("p", "Ready to talk about your driveway? Request a free estimate and add photos of the area if you can."),
        ],
    },
    {
        "slug": "extension-or-move",
        "title": "Extension or Move? How to Decide When You Need More Space",
        "desc": "A practical guide for New Jersey homeowners weighing a home extension against moving house.",
        "date": "2026-12-21", "cat": "Extensions",
        "body": [
            ("p", "When a home starts to feel small, the choice is often between extending and moving. Here are the factors worth weighing."),
            ("h2", "Do you like where you live?"),
            ("p", "If you value your neighborhood, schools and commute, extending lets you keep them while gaining the space you need."),
            ("h2", "Is there room to build?"),
            ("p", "Your lot size, setbacks and local zoning rules affect what can be added. A contractor can help you understand the options during an initial consultation."),
            ("h2", "What do you actually need?"),
            ("p", "List the rooms or space you are missing. Sometimes a well-planned extension or renovation solves the problem more simply than expected."),
            ("h2", "Get a clear picture first"),
            ("p", "A free estimate is a low-pressure way to understand scope before you decide. Share your ideas and any photos or plans you already have."),
        ],
    },
    {
        "slug": "preparing-for-a-construction-consultation",
        "title": "How to Prepare for a Construction Consultation",
        "desc": "What to bring and what to ask at your first meeting with a general contractor.",
        "date": "2026-12-21", "cat": "Planning",
        "body": [
            ("p", "A first consultation is your chance to explain the project and understand how your contractor works. A little preparation makes it far more useful."),
            ("h2", "Bring what you have"),
            ("ul", ["Photos of the area or property", "Any drawings, sketches or plans", "Examples of finishes or homes you like", "A rough budget range and preferred timeline"]),
            ("h2", "Ask about the process"),
            ("ul", ["How will we communicate during the project?", "Who is my main point of contact?", "What happens after the estimate?", "Is the contractor licensed and insured?"]),
            ("h2", "Be open about priorities"),
            ("p", "Tell your contractor what matters most, whether that is schedule, budget or a particular finish. It helps them plan the right scope."),
        ],
    },
]

# Consultation hours. All times are Eastern Time on a 24-hour clock: [opening, closing], or None when closed. 9.5 means 9:30.
HOURS = {
    "week": {"sunday": None, "monday": [9, 17], "tuesday": [9, 17], "wednesday": [9, 17], "thursday": [9, 17], "friday": [9, 17], "saturday": [9, 17]},
    "slotMinutes": 60,   # length of one appointment
    "leadDays": 1,       # earliest booking: 1 = tomorrow
    "horizonDays": 60,   # latest booking, in days from today
    "holidays": ["New Year's Day", "Memorial Day", "Independence Day", "Labor Day", "Thanksgiving", "Christmas Day"],
    "closedDates": [],   # {"from": "2027-08-02", "to": "2027-08-06", "reason": "summer break"}
}
# Every holiday assets/js/hours.js knows.
HOLIDAYS = ["New Year's Day", "Martin Luther King Jr. Day", "Presidents' Day", "Memorial Day", "Juneteenth", "Independence Day", "Labor Day",
            "Columbus Day", "Veterans Day", "Thanksgiving", "Day after Thanksgiving", "Christmas Eve", "Christmas Day", "New Year's Eve"]
