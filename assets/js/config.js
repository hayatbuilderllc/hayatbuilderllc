/* Site configuration. Everything here is safe to be public.
   NEVER put passwords, service-role keys or private API keys in this file. */
window.HB_CONFIG = {
  // Where the estimate, booking and contact forms are saved. WhatsApp opens either way.
  // Leave empty to stop saving them and use WhatsApp only.
  formEndpoint: "/api/enquiries",

  // Client portal only (client login and dashboard), which is not built yet: leave empty.
  // Enquiries and the admin panel do not use these. They go through the server (api/).
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Analytics: only loaded after the visitor accepts the consent banner.
  // The security policy blocks outside scripts, so also allow them in write_csp (_build/build.py) and rebuild.
  gaId: "",          // e.g. "G-XXXXXXX"
  gtmId: "",         // e.g. "GTM-XXXXXX"
  metaPixelId: "",   // only if authorised by Hayat Builder

  whatsapp: "17326429879",

  // Consultation hours and holidays.
  // All times are Eastern Time on a 24-hour clock. Changing this file needs no rebuild.
  consultationHours: {
    // [opening, closing] for each weekday, or null when closed. 9.5 means 9:30.
    week: {
      sunday: null,
      monday: [9, 17],
      tuesday: [9, 17],
      wednesday: [9, 17],
      thursday: [9, 17],
      friday: [9, 17],
      saturday: [9, 17]
    },
    slotMinutes: 60,  // length of one appointment
    leadDays: 1,      // earliest booking: 1 = tomorrow
    horizonDays: 60,  // latest booking, in days from today

    // Closed on these holidays every year. Remove a line if you work that day. Also available:
    // "Martin Luther King Jr. Day", "Presidents' Day", "Juneteenth", "Columbus Day",
    // "Veterans Day", "Day after Thanksgiving", "Christmas Eve", "New Year's Eve"
    holidays: [
      "New Year's Day",
      "Memorial Day",
      "Independence Day",
      "Labor Day",
      "Thanksgiving",
      "Christmas Day"
    ],

    // Any other closed dates, for example vacations or days that are fully booked.
    // { from: "2027-08-02", to: "2027-08-06", reason: "summer break" }   ("to" and "reason" are optional)
    closedDates: []
  },

  // Genuine, permission-given reviews only. The public section stays hidden while empty.
  // { name: "First L.", text: "...", rating: 5, project: "Concrete driveway", location: "Town, NJ" }
  testimonials: [],

  // Matching before/after photos of the SAME property. Hidden while empty.
  // { title: "...", before: "assets/img/x-before.jpg", after: "assets/img/x-after.jpg", alt: "..." }
  beforeAfter: []
};
