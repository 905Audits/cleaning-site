/* ============================================================
   TAP & TIDY CLEANING: PRICES
   Every price on the site comes from this file.
   To change a price, change the number, save, and upload.
   All prices are in Canadian dollars, before HST.
   ============================================================ */
(function (root) {
  "use strict";

  var RATES = {

    /* ---------- Base prices: [low, high] ----------
       In order: Studio, 1, 2, 3, 4, and 5 or more bedrooms */
    STANDARD: [[150, 170], [150, 190], [200, 260], [260, 340], [340, 420], [400, 500]],
    MOVE:     [[400, 440], [400, 460], [450, 510], [510, 580], [580, 650], [650, 650]],
    AIRBNB:   [[160, 180], [160, 200], [210, 270], [270, 350], [350, 430], [410, 510]],

    /* Deep clean = Standard x this number.
       It never goes above a move clean of the same home, because a move clean includes more. */
    DEEP_TIMES: 1.7,

    /* ---------- Size ----------
       Bathrooms and square feet already included for each size above */
    BATHS_INCLUDED: [1, 1, 2, 2, 3, 3],
    EXTRA_BATH: 30,              // each extra full bathroom. A half bathroom is half of this.
    SQFT_INCLUDED: [600, 800, 1200, 1800, 2600, 3400],
    EXTRA_100_SQFT: 10,          // each extra 100 square feet
    CUSTOM_ABOVE_SQFT: 4500,     // bigger homes show "From $..." and get a custom quote

    /* ---------- How soon ---------- */
    NEXT_DAY_PERCENT: 15,
    SAME_DAY_PERCENT: 35,
    SAME_DAY_MINIMUM: 60,        // the same-day premium is never less than this

    /* ---------- How often (Standard cleans) ----------
       The first visit is always the regular price. The discount starts with the second visit,
       so nobody can book "every week" for one cheaper clean and then stop. */
    WEEKLY_PERCENT: 15,
    BIWEEKLY_PERCENT: 10,

    /* ---------- Not set yet ----------
       While these are null, the site says "priced in your quote".
       Put in a number and the site adds it to the live estimate. */
    AFTER_HOURS_FEE: null,       // dollars, for arrivals at 10 PM or later
    HOLIDAY_PERCENT: null,       // percent, for holiday and peak dates

    /* ---------- Cancelling and stopping early ---------- */
    CANCEL_FEE: 75,              // cancelling less than 24 hours before
    HOLIDAY_CANCEL_FEE: 100,     // cancelling a statutory holiday booking

    /* ---------- HST ---------- */
    HST_PERCENT: 13,
    SHOW_HST_TOTAL: true,        // false hides the "with HST" line. The "before HST" label always stays.

    /* ---------- Time on site ----------
       The hourly rate is charged only if a customer stops a clean partway.
       It is also used to estimate how long a clean takes. It never changes the estimate. */
    HOURLY_PER_CLEANER: 75,
    TEAM_SPEED: { 1: 1, 2: 1.85, 3: 2.6 }
  };

  /* ---------- Extras ----------
     price: null means "priced in your quote".
     includedIn: services that already include it, so it is not sold twice. */
  var ADDONS = [
    { id: "oven",    name: "Inside oven",    note: "Racks, walls, and door glass", price: 50,   icon: "oven",    includedIn: [] },
    { id: "fridge",  name: "Inside fridge",  note: "Shelves, drawers, and seals",  price: 50,   icon: "fridge",  includedIn: [] },
    { id: "windows", name: "Inside windows", note: "Glass you can reach from inside", price: 50, icon: "window",  includedIn: [] },
    { id: "pethair", name: "Pet hair",       note: "Extra time on fur and dander", price: 30,   icon: "paw",     includedIn: [] },
    { id: "cabinets",  name: "Inside cabinets",            note: "", price: null, icon: "cabinet", includedIn: ["move"] },
    { id: "baseboards", name: "Detailed baseboards",       note: "", price: null, icon: "edge",    includedIn: ["deep", "move"] },
    { id: "laundry",   name: "Laundry, wash and fold",     note: "", price: null, icon: "laundry", includedIn: [] },
    { id: "linens",    name: "Change bed linens",          note: "", price: null, icon: "bed",     includedIn: ["airbnb"] },
    { id: "dishes",    name: "Dishes",                     note: "", price: null, icon: "dish",    includedIn: ["airbnb"] },
    { id: "walls",     name: "Wall spot cleaning",         note: "", price: null, icon: "wall",    includedIn: [] },
    { id: "balcony",   name: "Balcony or patio sweep",     note: "", price: null, icon: "balcony", includedIn: [] },
    { id: "carpet",    name: "Carpet and spill extraction", note: "", price: null, icon: "drop",   includedIn: [] }
  ];

  var SERVICES = {
    standard: { name: "Standard clean",            short: "Standard",            line: "Regular upkeep that keeps your home fresh" },
    deep:     { name: "Deep clean",                short: "Deep",                line: "A detailed reset, best for a first visit" },
    move:     { name: "Move-in or move-out clean", short: "Move-in or move-out", line: "An empty home, cleaned inside and out" },
    airbnb:   { name: "Airbnb turnover",           short: "Airbnb turnover",     line: "Guest-ready between short-term stays" }
  };
  var SPEEDS = {
    scheduled: { name: "Schedule", percent: 0 },
    nextday:   { name: "Tomorrow", percent: RATES.NEXT_DAY_PERCENT },
    sameday:   { name: "Today",    percent: RATES.SAME_DAY_PERCENT }
  };
  var FREQS = {
    once:     { name: "One time",      percent: 0 },
    biweekly: { name: "Every 2 weeks", percent: RATES.BIWEEKLY_PERCENT },
    weekly:   { name: "Every week",    percent: RATES.WEEKLY_PERCENT }
  };
  var BEDS = ["Studio", "1 bedroom", "2 bedrooms", "3 bedrooms", "4 bedrooms", "5+ bedrooms"];

  /* ---------- What each clean includes, room by room ----------
     in: s = Standard, d = Deep, m = Move-in or move-out, a = Airbnb turnover */
  var TASKS = {
    kitchen: [
      { id: "counters",  name: "Counters, sink, and taps",             in: "sdma" },
      { id: "stovetop",  name: "Stovetop",                             in: "sdma" },
      { id: "microwave", name: "Microwave, inside and out",            in: "sdma" },
      { id: "fronts",    name: "Outside of appliances",                in: "sdma" },
      { id: "dishes",    name: "Dishes left by guests",                in: "a" },
      { id: "cabfronts", name: "Cabinet fronts and handles",           in: "dm" },
      { id: "cabinets",  name: "Inside cabinets and drawers",          in: "m" }
    ],
    bath: [
      { id: "sanitize",  name: "Toilet, tub, shower, and sink, cleaned and disinfected", in: "sdma" },
      { id: "mirrors",   name: "Mirrors and glass",                    in: "sdma" },
      { id: "towels",    name: "Fresh towels you leave out",           in: "a" },
      { id: "scale",     name: "Grout, soap scum, and hard-water build-up", in: "dm" }
    ],
    bed: [
      { id: "dust",      name: "Reachable surfaces and shelves, dusted", in: "sdma" },
      { id: "makebed",   name: "Bed made, if linens are provided",     in: "sd" },
      { id: "linens",    name: "Bed stripped and remade with linens you leave out", in: "a" },
      { id: "under",     name: "Under and behind light furniture",     in: "d" },
      { id: "closets",   name: "Inside closets",                       in: "m" }
    ],
    living: [
      { id: "dust",      name: "Reachable surfaces, shelves, and decor, dusted", in: "sdma" },
      { id: "tidy",      name: "Room tidied",                          in: "sda" },
      { id: "under",     name: "Under and behind light furniture",     in: "d" },
      { id: "vents",     name: "Vents, blinds, and high dusting",      in: "dm" }
    ],
    all: [
      { id: "floors",    name: "Floors vacuumed and mopped",           in: "sdma" },
      { id: "bins",      name: "Bins emptied",                         in: "sdma" },
      { id: "supplies",  name: "Soap, paper, and coffee you provide, set out", in: "a" },
      { id: "edges",     name: "Baseboards, door frames, and light switches", in: "dm" },
      { id: "sills",     name: "Window sills and tracks",              in: "dm" }
    ]
  };

  /* ============================================================
     Below here is the calculator. You don't need to change it.
     ============================================================ */

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function has(list, k) { return Object.prototype.hasOwnProperty.call(list, k); }

  /* [low, high] for a service and bedroom count, before extra bathrooms and size */
  function baseFor(service, bed) {
    if (service === "move") return RATES.MOVE[bed].slice();
    if (service === "airbnb") return RATES.AIRBNB[bed].slice();
    var std = RATES.STANDARD[bed];
    if (service !== "deep") return std.slice();
    var cap = RATES.MOVE[bed];
    return [
      Math.min(Math.round(std[0] * RATES.DEEP_TIMES), cap[0]),
      Math.min(Math.round(std[1] * RATES.DEEP_TIMES), cap[1])
    ];
  }

  /* Home price with bathrooms and size. A home never costs less than one with fewer bedrooms. */
  function homePrice(service, bed, bath, sqft) {
    var sq = Math.min(sqft || 0, RATES.CUSTOM_ABOVE_SQFT), low = 0, high = 0;
    for (var b = 0; b <= bed; b++) {
      var base = baseFor(service, b);
      var extra = Math.round(Math.max(0, bath - RATES.BATHS_INCLUDED[b]) * RATES.EXTRA_BATH)
                + Math.ceil(Math.max(0, sq - RATES.SQFT_INCLUDED[b]) / 100) * RATES.EXTRA_100_SQFT;
      low = Math.max(low, base[0] + extra);
      high = Math.max(high, base[1] + extra);
    }
    return [low, high];
  }

  function pct(n, p) { return Math.round(n * p / 100); }

  function isCustom(o) {
    return clamp(Math.round(+o.bed || 0), 0, 5) >= 5 || (+o.sqft || 0) > RATES.CUSTOM_ABOVE_SQFT;
  }

  /* The whole estimate, line by line. Every line is in whole dollars and the lines add up to the total. */
  function quote(o) {
    o = o || {};
    var service = has(SERVICES, o.service) ? o.service : "standard";
    var bed = clamp(Math.round(+o.bed || 0), 0, 5);
    var bath = clamp(Math.round((+o.bath || 1) * 2) / 2, 1, 6);
    var sqft = Math.max(0, Math.floor(+o.sqft || 0));
    var speed = has(SPEEDS, o.speed) ? o.speed : "scheduled";
    var freq = service === "standard" && has(FREQS, o.freq) ? o.freq : "once";
    var follow = service === "deep" && has(FREQS, o.follow) ? o.follow : "once";
    var custom = isCustom({ bed: bed, sqft: sqft });

    var home = homePrice(service, bed, bath, sqft);
    var lines = [{ key: "home", label: SERVICES[service].name + ", " + BEDS[bed].toLowerCase(), low: home[0], high: home[1] }];
    var low = home[0], high = home[1];
    var unpriced = [];

    ADDONS.forEach(function (a) {
      if ((o.addons || []).indexOf(a.id) < 0 || a.includedIn.indexOf(service) > -1) return;
      if (a.price === null) { unpriced.push(a.name); return; }
      lines.push({ key: "addon-" + a.id, label: a.name, low: a.price, high: a.price });
      low += a.price; high += a.price;
    });
    var workLow = low, workHigh = high;

    if (speed !== "scheduled") {
      var min = speed === "sameday" ? RATES.SAME_DAY_MINIMUM : 0;
      var pl = Math.max(min, pct(low, SPEEDS[speed].percent)), ph = Math.max(min, pct(high, SPEEDS[speed].percent));
      lines.push({ key: "speed", label: SPEEDS[speed].name + ", +" + SPEEDS[speed].percent + "%", low: pl, high: ph });
      low += pl; high += ph;
    }
    if (o.holiday) {
      if (RATES.HOLIDAY_PERCENT === null) unpriced.push("Holiday premium");
      else {
        var hl = pct(low, RATES.HOLIDAY_PERCENT), hh = pct(high, RATES.HOLIDAY_PERCENT);
        lines.push({ key: "holiday", label: "Holiday, +" + RATES.HOLIDAY_PERCENT + "%", low: hl, high: hh });
        low += hl; high += hh;
      }
    }
    if (o.afterHours) {
      if (RATES.AFTER_HOURS_FEE === null) unpriced.push("After-hours premium");
      else {
        lines.push({ key: "after", label: "After-hours arrival", low: RATES.AFTER_HOURS_FEE, high: RATES.AFTER_HOURS_FEE });
        low += RATES.AFTER_HOURS_FEE; high += RATES.AFTER_HOURS_FEE;
      }
    }

    /* From the second visit on: a standard clean at the repeat price, with no extras and no rush premium.
       This visit, the first one, is never discounted. */
    var later = null, plan = service === "deep" ? follow : freq;
    if (plan !== "once") {
      var std = homePrice("standard", bed, bath, sqft);
      later = {
        freq: plan,
        percent: FREQS[plan].percent,
        low: std[0] - pct(std[0], FREQS[plan].percent),
        high: std[1] - pct(std[1], FREQS[plan].percent)
      };
    }

    var hours = null;
    if (!custom) {
      var labour = (workLow + workHigh) / 2 / RATES.HOURLY_PER_CLEANER;
      hours = {};
      [1, 2, 3].forEach(function (n) { hours[n] = Math.max(0.75, Math.round(labour / RATES.TEAM_SPEED[n] * 4) / 4); });
    }

    return {
      service: service, bed: bed, bath: bath, sqft: sqft, speed: speed, freq: freq,
      low: low, high: high, custom: custom, lines: lines, unpriced: unpriced, later: later, hours: hours,
      hst: { low: pct(low, RATES.HST_PERCENT), high: pct(high, RATES.HST_PERCENT) }
    };
  }

  /* ---------- Words ---------- */
  function dollars(n) { return (n < 0 ? "\u2212" : "") + "$" + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function range(low, high, custom) {
    if (custom) return "From " + dollars(low);
    return low === high ? dollars(low) : dollars(low) + " to " + dollars(high);
  }
  function text(q) { return range(q.low, q.high, q.custom); }
  function hoursText(h) {
    var whole = Math.floor(h), mins = Math.round((h - whole) * 60), out = [];
    if (whole) out.push(whole + (whole === 1 ? " hour" : " hours"));
    if (mins) out.push(mins + " minutes");
    return "About " + out.join(" ");
  }
  /* Fills in every price, percentage, and fee in the page text, so pricing.js is the only place to change them */
  function word(key) {
    var k = key.split(":"), a;
    if (k[0] === "from") return dollars(Math.min.apply(null, BEDS.map(function (_, b) { return quote({ service: k[1], bed: b, bath: 1 }).low; })));
    if (k[0] === "cell") return text(quote({ service: k[1], bed: +k[2], bath: RATES.BATHS_INCLUDED[+k[2]] }));
    if (k[0] === "bathsin") return bathsIncludedText();
    if (k[0] === "home") return text(quote({ service: k[1], bed: +k[2], bath: +k[3] }));
    if (k[0] === "hours") { a = quote({ service: k[1], bed: +k[2], bath: RATES.BATHS_INCLUDED[+k[2]] }).hours; return a ? hoursText(a[k[3]]).replace("About ", "").replace(/ hours?/, " hr").replace(" minutes", " min") : "In your quote"; }
    if (k[0] === "addon") { a = ADDONS.filter(function (x) { return x.id === k[1]; })[0]; return a.price === null ? "In your quote" : dollars(a.price); }
    return {
      nextday: "+" + RATES.NEXT_DAY_PERCENT + "%", sameday: "+" + RATES.SAME_DAY_PERCENT + "%", samemin: dollars(RATES.SAME_DAY_MINIMUM),
      nextdaypct: RATES.NEXT_DAY_PERCENT + "%", samedaypct: RATES.SAME_DAY_PERCENT + "%",
      weekly: RATES.WEEKLY_PERCENT + "% off", biweekly: RATES.BIWEEKLY_PERCENT + "% off", weeklypct: RATES.WEEKLY_PERCENT + "%", biweeklypct: RATES.BIWEEKLY_PERCENT + "%",
      bath: dollars(RATES.EXTRA_BATH), sqft: dollars(RATES.EXTRA_100_SQFT), big: String(RATES.CUSTOM_ABOVE_SQFT).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
      cancel: dollars(RATES.CANCEL_FEE), holidaycancel: dollars(RATES.HOLIDAY_CANCEL_FEE), hourly: dollars(RATES.HOURLY_PER_CLEANER), hst: RATES.HST_PERCENT + "%"
    }[k[0]] || "";
  }
  /* "1 for a studio or 1 bedroom, 2 for 2 or 3 bedrooms, and 3 for 4 or more bedrooms" */
  function bathsIncludedText() {
    var groups = [];
    RATES.BATHS_INCLUDED.forEach(function (n, b) {
      var g = groups[groups.length - 1];
      if (g && g.n === n) g.last = b; else groups.push({ n: n, first: b, last: b });
    });
    if (groups.length === 1) return groups[0].n + " for every home";
    var parts = groups.map(function (g) {
      var a = g.first ? String(g.first) : "a studio", z = String(g.last);
      if (g.last === 5) return g.n + " for " + a + " or more bedrooms";
      if (g.first === g.last) return g.n + " for " + (g.first ? BEDS[g.first] : a);
      return g.n + " for " + a + (g.last - g.first > 1 ? " to " : " or ") + z + (g.last === 1 ? " bedroom" : " bedrooms");
    });
    return parts.length < 3 ? parts.join(", and ") : parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1];
  }
  function bathsText(n) { return n + (n === 1 ? " bathroom" : " bathrooms"); }

  function tasksFor(type, service) {
    var k = service.charAt(0);
    if (type === "studio") {
      var seen = {};
      return TASKS.living.concat(TASKS.bed).filter(function (t) {
        if (t.in.indexOf(k) < 0 || seen[t.id]) return false;
        seen[t.id] = 1; return true;
      });
    }
    return (TASKS[type === "half" ? "bath" : type] || []).filter(function (t) { return t.in.indexOf(k) > -1; })
      .map(function (t) { return type === "half" && t.id === "sanitize" ? { id: t.id, name: "Toilet and sink, cleaned and disinfected", in: t.in } : t; });
  }

  root.TT_PRICE = {
    RATES: RATES, ADDONS: ADDONS, SERVICES: SERVICES, SPEEDS: SPEEDS, FREQS: FREQS, BEDS: BEDS, TASKS: TASKS,
    quote: quote, isCustom: isCustom, homePrice: homePrice, tasksFor: tasksFor,
    dollars: dollars, range: range, text: text, hoursText: hoursText, bathsText: bathsText, word: word
  };
})(typeof window !== "undefined" ? window : globalThis);
