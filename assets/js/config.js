/* ============================================================
   TAP & TIDY CLEANING: SITE SETTINGS
   Change the words between the quotes, save, and upload this file.
   Leave a setting empty ("") and that part of the site stays hidden.
   Prices are in pricing.js.
   This file is public. Never put passwords or personal details here.
   ============================================================ */
window.TT_CONFIG = {

  /* ---------- 1. How customers reach you ---------- */

  EMAIL: "tapandtidycleaning@gmail.com",

  /* Your TextNow or business number, for example "905-555-0123".
     Once it is filled in, it shows on every page and in the booking steps. */
  PHONE: "",

  /* Only a time you can always keep, for example "2 business hours".
     Once it is filled in, the site says "We reply within 2 business hours." */
  REPLY_TIME: "",

  /* A P.O. box or business address. Canada's anti-spam law says a sign-up box
     for offers must show one, so the box stays hidden until this is filled in. */
  MAILING_ADDRESS: "",

  /* ---------- 2. Where bookings and messages are sent ---------- */

  /* FormSubmit can give you a private code to use here in place of the email address.
     It is in the email FormSubmit sends when you activate the form. */
  FORM_ENDPOINT: "https://formsubmit.co/ajax/tapandtidycleaning@gmail.com",

  /* ---------- 3. Days and times ---------- */

  /* Arrival times customers can ask for (24-hour clock) */
  SLOTS: ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"],

  /* Arrivals from this time on are "after-hours". Set the fee in pricing.js. */
  AFTER_HOURS_FROM: "22:00",

  /* The shortest notice you can work with for a same-day clean.
     You need time to answer, get the price approved, and send a cleaner. */
  MIN_NOTICE_HOURS: 4,

  /* How far ahead customers can book */
  DAYS_AHEAD: 60,

  /* Days you can't work, for example ["2027-01-15", "2027-01-16"] */
  BLOCKED_DATES: [],

  /* Single times you can't work, for example { "2027-01-18": ["08:00", "10:00"] } */
  BLOCKED_SLOTS: {},

  /* Holiday and peak dates: prepayment, and a holiday premium.
     stat: true means the $100 holiday cancellation fee also applies. */
  HOLIDAYS: [
    { date: "2026-12-24", name: "Christmas Eve",   stat: false },
    { date: "2026-12-25", name: "Christmas Day",   stat: true },
    { date: "2026-12-26", name: "Boxing Day",      stat: true },
    { date: "2026-12-31", name: "New Year's Eve",  stat: false },
    { date: "2027-01-01", name: "New Year's Day",  stat: true },
    { date: "2027-02-15", name: "Family Day",      stat: true },
    { date: "2027-03-26", name: "Good Friday",     stat: true },
    { date: "2027-05-24", name: "Victoria Day",    stat: true },
    { date: "2027-07-01", name: "Canada Day",      stat: true },
    { date: "2027-08-02", name: "Civic Holiday",   stat: false },
    { date: "2027-09-06", name: "Labour Day",      stat: true },
    { date: "2027-10-11", name: "Thanksgiving",    stat: true },
    { date: "2027-12-24", name: "Christmas Eve",   stat: false },
    { date: "2027-12-25", name: "Christmas Day",   stat: true },
    { date: "2027-12-26", name: "Boxing Day",      stat: true },
    { date: "2027-12-31", name: "New Year's Eve",  stat: false }
  ],

  /* ---------- 4. Trust ---------- */

  /* Insurance, bonding, and cleaner screening.
     The lines below are examples, not claims. All of them are switched off, so nothing shows on the site.
     To turn one on, make sure it is true today and you can prove it, then delete the two slashes at its start.
     Each line you turn on shows on the home page, in the booking steps, and in the questions.
     If a policy or a check lapses, put the slashes back the same day. */
  TRUST_FACTS: [
    // "We carry commercial general liability insurance.",
    // "Our business is bonded.",
    // "Every cleaner has passed a police record check.",
    // "We interview every cleaner, and check their references.",
  ],

  /* How soon customers should report a concern after a clean. Shows in the questions and the policies. */
  CONCERN_WINDOW: "24 hours",

  /* What you really pay cleaners, for example "$22 to $26 an hour". Shows on the cleaners page. */
  CLEANER_PAY: "",

  /* ---------- 5. Switches for later ---------- */

  /* Card payments. Make a Payment Link in Stripe, paste it here, and set ENABLED to true. */
  STRIPE: { ENABLED: false, PAYMENT_LINK: "" },

  /* Real availability. Needs a small service that reads your Google Calendar and returns:
     { "blockedDates": ["2027-01-15"], "blockedSlots": { "2027-01-18": ["08:00"] } } */
  GOOGLE_CALENDAR: { ENABLED: false, FEED_URL: "" },

  /* Photo uploads. Needs a service that can receive and store files.
     While this is off, the site asks customers to email their photos instead. */
  PHOTO_UPLOAD: { ENABLED: false, ENDPOINT: "", MAX_FILES: 8, MAX_MB: 10 },

  /* Visitor counts without cookies, from plausible.io. Example: "tapandtidy.ca" */
  ANALYTICS: { PLAUSIBLE_DOMAIN: "" },

  /* Your own photos. Put the file in assets/img, then fill in its line, for example:
     kitchen: { src: "assets/img/our-kitchen.jpg", alt: "One of our cleaners wiping a kitchen counter", ours: true }
     ours: true removes the "Example photo" label. Use it only for photos of your team and your work. */
  PHOTOS: {
    kitchen:  { src: "", alt: "", ours: false },   /* home page */
    living:   { src: "", alt: "", ours: false },   /* services page, standard clean */
    empty:    { src: "", alt: "", ours: false },   /* services page, move-in or move-out clean */
    laundry:  { src: "", alt: "", ours: false },   /* services page, Airbnb turnover */
    bathroom: { src: "", alt: "", ours: false }    /* cleaners page */
  }
};
