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

  // Added by _build/build.py from _build/content.py and the admin panel's website editor:
  // phone, tel, email, whatsapp and consultationHours.
};
