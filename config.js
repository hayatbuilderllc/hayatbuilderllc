/* Site configuration. Everything here is safe to be public.
   NEVER put passwords, service-role keys or private API keys in this file. */
window.HB_CONFIG = {
  // Where estimate, booking and contact forms are POSTed (multipart/form-data).
  // Leave empty until a backend is connected: forms then show the reference and let the
  // visitor send the request by email or WhatsApp instead. Example: "/api/enquiries".
  formEndpoint: "",

  // Supabase (public project URL + anon/publishable key only). Enables client login,
  // client dashboard and admin dashboard. Leave empty to show the labelled previews.
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Analytics: only loaded after the visitor accepts the consent banner.
  gaId: "",          // e.g. "G-XXXXXXX"
  gtmId: "",         // e.g. "GTM-XXXXXX"
  metaPixelId: "",   // only if authorised by Hayat Builder

  whatsapp: "17326429879",

  // PENDING: replace with Hayat Builder's real consultation hours (Eastern Time).
  consultationHours: { days: [1, 2, 3, 4, 5, 6], start: 9, end: 17, slotMinutes: 60, leadDays: 1, horizonDays: 60 },

  // Genuine, permission-given reviews only. The public section stays hidden while empty.
  // { name: "First L.", text: "...", rating: 5, project: "Concrete driveway", location: "Town, NJ" }
  testimonials: [],

  // Matching before/after photos of the SAME property. Hidden while empty.
  // { title: "...", before: "assets/img/x-before.jpg", after: "assets/img/x-after.jpg", alt: "..." }
  beforeAfter: []
};
