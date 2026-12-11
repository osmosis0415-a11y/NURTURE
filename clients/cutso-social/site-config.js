// Cutso Social website — the ONLY file to edit before going live.
// Leave a value "" to hide that part of the site.
window.CUTSO_CONFIG = {
  phone: "",          // e.g. "+91 91000 00000" — shows Call buttons
  whatsapp: "",       // 10-digit WhatsApp number that receives table orders and booking messages
  hours: "",          // e.g. "Daily · 11 AM – 11 PM"
  instagram: "",      // e.g. "https://instagram.com/cutso.social"

  court: {
    openHour: 6,          // first slot starts 6 AM
    closeHour: 23,        // last slot ends 11 PM
    slotMinutes: 60,
    pricePerSlot: 0,      // ₹; 0 hides the price
    daysAhead: 14,
    maxSlotsPerBooking: 2,
  },

  // Firebase web config for live court booking (Firebase console → Project settings → Your apps → Web).
  // Leave apiKey empty to keep booking in preview mode (saved only on the visitor's own phone).
  firebase: { apiKey: "", authDomain: "", projectId: "", appId: "" },  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
  },
};
