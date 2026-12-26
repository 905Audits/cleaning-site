/* ============================================================
   TAP & TIDY CLEANING: SHARED CODE
   Runs on every page: menu, floor plan, live price, links that
   remember the customer's choices, forms, and safe sending.
   You don't need to change this file. Settings are in config.js.
   ============================================================ */
(function (root) {
  "use strict";
  var P = root.TT_PRICE, C = root.TT_CONFIG || {};
  var hasDom = typeof document !== "undefined";
  var still = hasDom && root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function has(list, k) { return Object.prototype.hasOwnProperty.call(list, k); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }

  /* ============================================================
     1. The customer's choices
     Nothing personal is kept here: no name, address, phone, or notes.
     ============================================================ */
  var KEY = "tt_quote_v9", MONTH = 30 * 864e5;
  var DEFAULTS = {
    service: "standard", bed: 2, bath: 1, sqft: "", speed: "scheduled", freq: "once", follow: "once",
    team: 1, addons: [], focus: [], cond: ""
  };
  var CONDITIONS = { tidy: "Mostly tidy", lived: "Lived in", heavy: "Needs a lot of work" };

  function rooms(s) {
    var out = [], full = Math.floor(s.bath), i;
    out.push(s.bed === 0 ? { id: "living", type: "studio", name: "Main room" } : { id: "living", type: "living", name: "Living room" });
    out.push({ id: "kitchen", type: "kitchen", name: "Kitchen" });
    for (i = 1; i <= s.bed; i++) out.push({ id: "bed" + i, type: "bed", name: s.bed === 1 ? "Bedroom" : "Bed " + i });
    for (i = 1; i <= full; i++) out.push({ id: "bath" + i, type: "bath", name: full === 1 ? "Bath" : "Bath " + i });
    if (s.bath % 1) out.push({ id: "half", type: "half", name: "Half bath" });
    return out;
  }

  /* Two more bathrooms than bedrooms, up to 6 */
  function mostBaths(bed) { return Math.min(6, +bed + 2); }

  /* Turns anything (a link, saved choices, old data) into valid choices */
  function clean(o) {
    o = o || {};
    var s = {}, ids;
    s.service = has(P.SERVICES, o.service) ? o.service : DEFAULTS.service;
    s.bed = isFinite(o.bed) && o.bed !== "" && o.bed !== null ? clamp(Math.round(+o.bed), 0, 5) : DEFAULTS.bed;
    s.bath = isFinite(o.bath) && +o.bath ? clamp(Math.round(+o.bath * 2) / 2, 1, mostBaths(s.bed)) : DEFAULTS.bath;
    s.sqft = /^\d{3,5}$/.test(o.sqft) && +o.sqft >= 200 && +o.sqft <= 15000 ? +o.sqft : "";
    s.speed = has(P.SPEEDS, o.speed) ? o.speed : DEFAULTS.speed;
    s.freq = s.service === "standard" && has(P.FREQS, o.freq) ? o.freq : "once";
    s.follow = s.service === "deep" && has(P.FREQS, o.follow) ? o.follow : "once";
    s.team = [1, 2, 3].indexOf(+o.team) > -1 ? +o.team : 1;
    s.addons = (Array.isArray(o.addons) ? o.addons : []).filter(function (id, i, all) {
      return all.indexOf(id) === i && P.ADDONS.some(function (a) { return a.id === id && a.includedIn.indexOf(s.service) < 0; });
    });
    ids = rooms(s).map(function (r) { return r.id; });
    s.focus = (Array.isArray(o.focus) ? o.focus : []).filter(function (id, i, all) { return all.indexOf(id) === i && ids.indexOf(id) > -1; });
    s.cond = has(CONDITIONS, o.cond) ? o.cond : "";
    return s;
  }

  function toQuery(s) {
    var q = ["service=" + s.service, "bed=" + s.bed, "bath=" + s.bath, "speed=" + s.speed];
    if (s.sqft) q.push("sqft=" + s.sqft);
    if (s.freq !== "once") q.push("freq=" + s.freq);
    if (s.follow !== "once") q.push("follow=" + s.follow);
    if (s.team !== 1) q.push("team=" + s.team);
    if (s.addons.length) q.push("addons=" + s.addons.join("."));
    if (s.focus.length) q.push("focus=" + s.focus.join("."));
    if (s.cond) q.push("cond=" + s.cond);
    return q.join("&");
  }

  /* Only the choices that are really in the link */
  function fromQuery(search) {
    var q = new URLSearchParams(search || ""), out = {};
    ["service", "bed", "bath", "sqft", "speed", "freq", "follow", "team", "cond"].forEach(function (k) {
      if (q.get(k) !== null && q.get(k) !== "") out[k] = q.get(k);
    });
    ["addons", "focus"].forEach(function (k) { if (q.get(k)) out[k] = q.get(k).split("."); });
    return out;
  }

  function read() {
    try {
      var o = JSON.parse(root.localStorage.getItem(KEY));
      if (!o || !o.at || Date.now() - o.at > MONTH) return null;
      if (o.day !== time.today() && o.speed !== "scheduled") o.speed = "scheduled"; /* "today" was for another day */
      return o;
    } catch (e) { return null; }
  }
  function write(s, extra) {
    try {
      var o = clean(s); o.at = Date.now(); o.day = time.today();
      Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
      root.localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) { /* private browsing: the links still carry the choices */ }
  }
  function forget() { try { root.localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ } }

  /* ============================================================
     2. Dates and times, always in Toronto time
     ============================================================ */
  var DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function utc(iso) { var a = iso.split("-"); return new Date(Date.UTC(+a[0], a[1] - 1, +a[2])); }
  function isoOf(d) { return d.toISOString().slice(0, 10); }

  var time = {
    now: function () {
      var d = new Date(), o = {};
      try {
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
          .formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
        return { date: o.year + "-" + o.month + "-" + o.day, mins: (+o.hour % 24) * 60 + +o.minute };
      } catch (e) {
        return { date: isoOf(new Date(d - d.getTimezoneOffset() * 6e4)), mins: d.getHours() * 60 + d.getMinutes() };
      }
    },
    today: function () { return time.now().date; },
    add: function (iso, n) { var d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); },
    diff: function (a, b) { return Math.round((utc(b) - utc(a)) / 864e5); },
    parts: function (iso) { var d = utc(iso); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() }; },
    long: function (iso) { var p = time.parts(iso); return DAY[p.w] + ", " + MON[p.m] + " " + p.d; },
    short: function (iso) { var p = time.parts(iso); return DAY[p.w].slice(0, 3) + ", " + MON[p.m].slice(0, 3) + " " + p.d; },
    clock: function (t) { var h = +t.split(":")[0], m = t.split(":")[1]; return (h % 12 || 12) + ":" + m + (h < 12 ? " AM" : " PM"); },
    month: function (y, m) { return MON[m] + " " + y; },
    dayName: function (w) { return DAY[w]; },
    holiday: function (iso) { return (C.HOLIDAYS || []).filter(function (h) { return h.date === iso; })[0] || null; },
    afterHours: function (t) { return !!t && !!C.AFTER_HOURS_FROM && t >= C.AFTER_HOURS_FROM; },
    tier: function (iso) { var n = time.diff(time.today(), iso); return n === 0 ? "sameday" : n === 1 ? "nextday" : "scheduled"; },
    blocked: { dates: (C.BLOCKED_DATES || []).slice(), slots: Object.assign({}, C.BLOCKED_SLOTS || {}) },
    slotOpen: function (iso, t) {
      var n = time.now(), days = time.diff(n.date, iso), hm = t.split(":");
      if (days < 0 || days > (C.DAYS_AHEAD || 60) || time.blocked.dates.indexOf(iso) > -1) return false;
      if ((time.blocked.slots[iso] || []).indexOf(t) > -1) return false;
      return days * 1440 + +hm[0] * 60 + +hm[1] - n.mins >= (C.MIN_NOTICE_HOURS || 0) * 60;
    },
    slots: function (iso) { return (C.SLOTS || []).filter(function (t) { return time.slotOpen(iso, t); }); },
    dayOpen: function (iso) { return time.slots(iso).length > 0; },
    /* The first open day that is not a rush day */
    firstScheduled: function () {
      for (var i = 2; i <= (C.DAYS_AHEAD || 60); i++) { var d = time.add(time.today(), i); if (time.dayOpen(d)) return d; }
      return "";
    }
  };

  /* ============================================================
     3. Service area, by the first 3 characters of the postal code
     ============================================================ */
  var AREAS = {
    Hamilton: "L8B L8E L8G L8H L8J L8K L8L L8M L8N L8P L8R L8S L8T L8V L8W L9A L9B L9C L9G L9H L9K",
    Burlington: "L7L L7M L7N L7P L7R L7S L7T",
    Oakville: "L6H L6J L6K L6L L6M",
    Cambridge: "N1P N1R N1S N1T N3C N3E N3H"
  };
  var EDGE = ["L0R", "L0P"]; /* country codes shared by our cities and their neighbours */
  function area(code) {
    var f = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
    if (!/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]$/.test(f)) return { state: f.length < 3 ? "short" : "bad", city: "" };
    for (var c in AREAS) if (AREAS[c].indexOf(f) > -1) return { state: "yes", city: c };
    return { state: EDGE.indexOf(f) > -1 ? "maybe" : "no", city: "" };
  }

  /* ============================================================
     4. The floor plan
     ============================================================ */
  var FIT = { living: "0 0 96 72", studio: "0 0 112 88", kitchen: "0 0 96 64", bed: "0 0 64 64", bath: "0 0 64 56", half: "0 0 48 40" };

  function layout(list) {
    var by = {}, rest = list.slice(2), n = rest.length, studio = list[0].type === "studio", out = { rooms: by, halls: [], open: null }, i;
    function row(items, x, y, w, h, door, win) {
      var sum = 0, at = x;
      items.forEach(function (r) { sum += r.type === "bed" ? (r.id === "bed1" ? 1.3 : 1.15) : r.type === "half" ? 0.62 : 0.78; });
      items.forEach(function (r) {
        var rw = w * (r.type === "bed" ? (r.id === "bed1" ? 1.3 : 1.15) : r.type === "half" ? 0.62 : 0.78) / sum;
        by[r.id] = { x: at, y: y, w: rw, h: h, door: door, win: r.type !== "bed" || (win === "r" && r !== items[items.length - 1]) ? "" : win };
        at += rw;
      });
    }
    if (studio) {
      var L0 = n > 3 ? 48 : 58, top = n > 3 ? 40 : 54, rows0 = n > 3 ? 2 : 1, per = Math.ceil(n / rows0), h0 = (100 - top) / rows0;
      by.living = { x: 0, y: 0, w: L0, h: 100, door: "front", win: "t" };
      by.kitchen = { x: L0, y: 0, w: 100 - L0, h: top, door: "", win: "t" };
      for (i = 0; i < rows0; i++) row(rest.slice(i * per, (i + 1) * per), L0, top + i * h0, 100 - L0, h0, i ? "" : "l", "");
      out.open = { x: L0, y: top * 0.2, h: top * 0.5, side: "v" };
      return out;
    }
    var beds = rest.filter(function (r) { return r.type === "bed"; }), baths = rest.filter(function (r) { return r.type !== "bed"; }), seq = [];
    while (beds.length || baths.length) { if (beds.length) seq.push(beds.shift()); if (baths.length) seq.push(baths.shift()); }
    var L = n <= 2 ? 52 : n === 3 ? 46 : n === 4 ? 42 : n === 5 ? 38 : n <= 7 ? 36 : 31;
    var W = 100 - L, rows = n <= 6 ? 2 : 3, counts = [], left = n;
    for (i = rows; i > 0; i--) { counts.push(Math.ceil(left / i)); left -= Math.ceil(left / i); }
    if (n === 7) counts = [2, 3, 2];
    var hall = rows === 2 ? 6 : 4.5, h = (100 - hall * (rows - 1)) / rows, hs = [], y = 0, at = 0;
    for (i = 0; i < rows; i++) hs.push(h);
    if (n === 2) hs = [55, 39];
    for (i = 0; i < rows; i++) {
      row(seq.slice(at, at + counts[i]), L, y, W, hs[i], i === 0 ? "b" : "t", i === 0 ? "t" : i === rows - 1 ? "b" : "r");
      at += counts[i]; y += hs[i];
      if (i < rows - 1) { out.halls.push({ x: L, y: y, w: W, h: hall }); y += hall; }
    }
    var lh = rows === 3 ? 71 : n === 2 ? 64 : 58;
    by.living = { x: 0, y: 0, w: L, h: lh, door: "front", win: "t" };
    by.kitchen = { x: 0, y: lh, w: L, h: 100 - lh, door: "", win: "b" };
    out.open = { x: L * 0.3, y: lh, w: L * 0.45, side: "h" };
    return out;
  }

  function box(r) { return "--x:" + r.x.toFixed(2) + "%;--y:" + r.y.toFixed(2) + "%;--w:" + r.w.toFixed(2) + "%;--h:" + r.h.toFixed(2) + "%"; }

  /* What a room looks like. mode "focus": tap to make it a priority. mode "tabs": tap to open its checklist. mode "still": a picture. */
  function roomAttrs(r, s, mode, view) {
    var on = s.focus.indexOf(r.id) > -1, skip = view && view.skip && view.skip[r.id], sel = view && view.selected === r.id, a = {};
    a["class"] = "room room-" + r.type + (on ? " is-focus" : "") + (skip ? " is-skip" : "") + (sel ? " is-open" : "");
    if (mode === "focus") { a.type = "button"; a["aria-pressed"] = on ? "true" : "false"; }
    if (mode === "tabs") { a.type = "button"; a.role = "tab"; a.id = "tab-" + r.id; a["aria-selected"] = sel ? "true" : "false"; a["aria-controls"] = "room-panel"; a.tabindex = sel ? "0" : "-1"; }
    return a;
  }
  function roomTag(r, s, view) {
    var skip = view && view.skip && view.skip[r.id];
    if (!skip && s.focus.indexOf(r.id) < 0) return "";
    return '<span class="room-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + (skip ? "minus" : "spark") + '"></use></svg><b>' + (skip ? "Skip" : "Priority") + "</b></span>";
  }
  function roomInside(r, p, tag) {
    return '<i class="dust"></i><svg class="fit" viewBox="' + FIT[r.type] + '" aria-hidden="true"><use href="#f-' + r.type + '"></use></svg>' +
      '<span class="room-name">' + esc(r.name) + "</span>" + tag +
      (p.door ? '<i class="door door-' + p.door + '"></i>' : "") + (p.win ? '<i class="win win-' + p.win + '"></i>' : "");
  }
  function decor(l) {
    return l.halls.map(function (h) { return '<i class="hall" style="' + box(h) + '"></i>'; }).join("") +
      (l.open ? '<i class="open open-' + l.open.side + '" style="--x:' + l.open.x.toFixed(2) + "%;--y:" + l.open.y.toFixed(2) + "%;--s:" + (l.open.w || l.open.h).toFixed(2) + '%"></i>' : "");
  }
  function planClass(s, n) { return "plan-in look-" + s.service + (n > 9 ? " plan-many" : ""); }

  /* The plan as plain HTML. Used when the pages are built, so the plan shows before any script runs. */
  function planHtml(s, mode, view) {
    s = clean(s);
    var list = rooms(s), l = layout(list), tag = mode === "still" ? "span" : "button";
    return '<div class="' + planClass(s, list.length) + '" data-mode="' + mode + '">' + list.map(function (r) {
      var p = l.rooms[r.id], a = roomAttrs(r, s, mode, view);
      return "<" + tag + Object.keys(a).map(function (k) { return " " + k + '="' + a[k] + '"'; }).join("") + ' data-room="' + r.id + '" style="' + box(p) + '">' + roomInside(r, p, roomTag(r, s, view)) + "</" + tag + ">";
    }).join("") + '<span class="plan-lines" aria-hidden="true">' + decor(l) + "</span></div>";
  }

  /* "2 bedrooms" with the number set apart, so phones can stack the two */
  function count2(words) { return words.replace(/^([\d.+]+)( .+)$/, "<b>$1</b>$2"); }

  root.TT = {
    ask: ask, plusWords: plusWords, count: count2, DEFAULTS: DEFAULTS, CONDITIONS: CONDITIONS, rooms: rooms, clean: clean, toQuery: toQuery, fromQuery: fromQuery,
    read: read, write: write, forget: forget, time: time, area: area, AREAS: AREAS, layout: layout, planHtml: planHtml, esc: esc, still: still
  };
  if (!hasDom) return;
  
  /* ============================================================
     5. The floor plan on the page
     ============================================================ */
  function plan(el, mode, onTap) {
    var inner = $(".plan-in", el), sig = "", timer = 0, last = "";

    function update(s, view) {
      s = clean(s); view = view || {};
      var list = rooms(s), l = layout(list), seen = {}, prev = null, lines = $(".plan-lines", inner);
      inner.className = planClass(s, list.length);
      list.forEach(function (r) {
        var p = l.rooms[r.id], b = $('[data-room="' + r.id + '"]', inner), a = roomAttrs(r, s, mode, view);
        var tag = roomTag(r, s, view), look = [r.type, r.name, p.door, p.win, tag].join("|"), fresh = !b;
        seen[r.id] = 1;
        if (fresh) { b = document.createElement(mode === "still" ? "span" : "button"); b.setAttribute("data-room", r.id); }
        if (b.getAttribute("data-look") !== look) {
          var had = document.activeElement === b;
          b.innerHTML = roomInside(r, p, tag); b.setAttribute("data-look", look);
          if (had) b.focus();
        }
        var wipe = b.classList.contains("just-tidied");
        Object.keys(a).forEach(function (k) { if (b.getAttribute(k) !== a[k]) b.setAttribute(k, a[k]); });
        if (wipe) b.classList.add("just-tidied");
        b.setAttribute("style", box(p));
        var spot = prev ? prev.nextElementSibling : inner.firstElementChild;
        if (spot !== b) inner.insertBefore(b, spot);
        if (fresh && !still.matches) { b.classList.add("is-new"); void b.offsetWidth; b.classList.remove("is-new"); }
        prev = b;
      });
      $$("[data-room]", inner).forEach(function (b) { if (!seen[b.getAttribute("data-room")]) b.remove(); });
      var next = list.map(function (r) { return r.id; }).join();
      if (next !== sig) {
        clearTimeout(timer);
        if (!sig || still.matches) lines.innerHTML = decor(l);
        else { lines.style.opacity = 0; timer = setTimeout(function () { lines.innerHTML = decor(l); lines.style.opacity = ""; }, 420); }
        sig = next;
      }
    }

    function tidy(id) {
      var b = $('[data-room="' + id + '"]', inner);
      if (!b || still.matches) return;
      b.classList.remove("just-tidied"); void b.offsetWidth; b.classList.add("just-tidied");
      setTimeout(function () { b.classList.remove("just-tidied"); }, 800);
    }

    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-room]");
      if (b && onTap) onTap(b.getAttribute("data-room"));
    });
    if (mode === "tabs") el.addEventListener("keydown", function (e) {
      var tabs = $$('[role="tab"]', el), i = tabs.indexOf(document.activeElement), n = -1;
      if (i < 0) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = tabs.length - 1;
      if (n > -1) { e.preventDefault(); onTap(tabs[n].getAttribute("data-room")); tabs[n].focus(); }
    });
    return { update: update, tidy: tidy };
  }

  /* ============================================================
     6. Live price: only the digits that change roll over
     ============================================================ */
  function roll(el, words) {
    if (!el || el.getAttribute("data-text") === words) return;
    var first = !el.hasAttribute("data-text"), view = $(".roll", el), say = $(".roll-say", el);
    el.setAttribute("data-text", words);
    if (!view) {
      el.innerHTML = '<span class="roll-say sr-only"></span><span class="roll" aria-hidden="true"></span>';
      view = $(".roll", el); say = $(".roll-say", el);
      if (el.hasAttribute("data-live")) say.setAttribute("aria-live", "polite");
    }
    clearTimeout(el._say);
    if (first) say.textContent = words; else el._say = setTimeout(function () { say.textContent = words; }, 600);
    var shape = words.replace(/\d/g, "0");
    if (view.getAttribute("data-shape") !== shape) {
      view.setAttribute("data-shape", shape);
      view.innerHTML = words.split("").map(function (c) {
        return /\d/.test(c) ? '<span class="reel"><span style="--d:' + c + '">' + "0123456789".split("").map(function (d) { return "<i>" + d + "</i>"; }).join("") + "</span></span>" : "<span>" + (c === " " ? "&nbsp;" : esc(c)) + "</span>";
      }).join("");
    } else {
      var digits = words.replace(/\D/g, "");
      $$(".reel > span", view).forEach(function (r, i) { r.style.setProperty("--d", digits[i]); });
    }
  }

  /* The estimate for these choices. "Today" and "Tomorrow" can fall on a holiday, so the date is checked too. */
  function ask(s, date, slot) {
    var d = date || (s.speed === "sameday" ? time.today() : s.speed === "nextday" ? time.add(time.today(), 1) : "");
    return P.quote(Object.assign({}, s, { holiday: !!(d && time.holiday(d)), afterHours: time.afterHours(slot) }));
  }
  /* Anything the customer will pay that has no price yet is named next to the price, never hidden */
  function plusWords(q) {
    var n = q.unpriced.map(function (x) { return x.split(",")[0].toLowerCase(); });
    return !n.length ? "" : n.length > 2 ? n.length + " items" : and(n);
  }

  function linesHtml(q) {
    return q.lines.map(function (l) {
      var less = l.low < 0;
      return '<li' + (less ? ' class="is-less"' : "") + "><span>" + esc(l.label) + "</span><span>" + (l.key === "home" ? P.range(l.low, l.high, q.custom) : q.custom && l.low !== l.high ? "from " + P.dollars(l.low) : P.range(l.low, l.high)) + "</span></li>";
    }).join("") + q.unpriced.map(function (n) { return '<li class="is-ask"><span>' + esc(n) + "</span><span>In your quote</span></li>"; }).join("");
  }

  /* The first visit is the regular price, so the repeat price is always shown next to it */
  function laterHtml(q) {
    var extras = q.lines.some(function (l) { return l.key.indexOf("addon-") === 0; }) || q.unpriced.some(function (n) { return P.ADDONS.some(function (a) { return a.name === n; }); });
    return (q.service === "deep" ? "Standard cleans after it are" : "From your second visit, it\u2019s") + " <b>" + P.range(q.later.low, q.later.high, q.custom) + "</b> each, " + q.later.percent + "% off" + (extras ? ", before any extras." : ".");
  }

  /* Puts an estimate into a part of the page */
  function paint(box, q) {
    $$("[data-price]", box).forEach(function (e) { roll(e, P.text(q)); });
    $$("[data-lines]", box).forEach(function (e) { e.innerHTML = linesHtml(q); });
    $$("[data-hst]", box).forEach(function (e) { e.textContent = P.range(q.low + q.hst.low, q.high + q.hst.high, q.custom); });
    $$("[data-hours]", box).forEach(function (e) { e.textContent = q.hours ? P.hoursText(q.hours[e.getAttribute("data-hours")]) : "Time in your quote"; });
    $$("[data-later]", box).forEach(function (e) { e.hidden = !q.later; e.innerHTML = q.later ? laterHtml(q) : ""; });
    $$("[data-first]", box).forEach(function (e) {
      if (!e.hasAttribute("data-only")) e.setAttribute("data-only", e.textContent);
      e.textContent = e.getAttribute(q.later && q.service === "standard" ? "data-first" : "data-only");
    });
    $$("[data-custom]", box).forEach(function (e) { e.hidden = !q.custom; });
    var plus = plusWords(q);
    $$("[data-plus]", box).forEach(function (e) { e.hidden = !plus; e.textContent = plus ? "Plus " + plus + ", priced in your quote." : ""; });
    $$("[data-plus-short]", box).forEach(function (e) { e.textContent = plus ? "Plus " + plus + ". See details" : q.later && q.service === "standard" ? "First visit. See details" : "Before HST. See details"; });
  }

  /* ============================================================
     7. Buttons, switches, and counters that change the choices
     ============================================================ */
  function controls(box, s, changed) {
    function sync() {
      ["service", "speed", "freq", "follow", "team", "cond"].forEach(function (k) {
        $$('input[name="' + k + '"]', box).forEach(function (i) { i.checked = i.value === String(s[k]); });
      });
      $$('input[name="addon"]', box).forEach(function (i) {
        var a = P.ADDONS.filter(function (x) { return x.id === i.value; })[0], own = a.includedIn.indexOf(s.service) > -1, wrap = i.closest(".extra");
        i.checked = s.addons.indexOf(i.value) > -1; i.disabled = own;
        if (wrap) { wrap.classList.toggle("is-in", own); var t = $(".extra-in", wrap); if (t) t.hidden = !own; }
      });
      $$("[data-step]", box).forEach(function (st) {
        var k = st.getAttribute("data-step"), lo = k === "bed" ? 0 : 1, hi = k === "bed" ? 5 : mostBaths(s.bed), out = $("output", st);
        var words = k === "bed" ? P.BEDS[s.bed] : P.bathsText(s.bath);
        if (out.textContent !== words) out.innerHTML = count2(words);
        $$("button", st).forEach(function (b) { b.setAttribute("aria-disabled", String(+b.getAttribute("data-d") < 0 ? s[k] <= lo : s[k] >= hi)); });
      });
      $$("[data-for]", box).forEach(function (e) { e.hidden = e.getAttribute("data-for").split(" ").indexOf(s.service) < 0; });
      $$("[data-with]", box).forEach(function (e) {
        var kv = e.getAttribute("data-with").split("="), o = Object.assign({}, s); o[kv[0]] = kv[1];
        e.textContent = P.text(ask(clean(o)));
      });
      $$("[data-baths-in]", box).forEach(function (e) { e.textContent = P.bathsText(P.RATES.BATHS_INCLUDED[s.bed]); });
      rush();
    }
    /* "Today" and "Tomorrow" are only offered while there are times left */
    function rush() {
      [["sameday", 0], ["nextday", 1]].forEach(function (x) {
        var open = time.dayOpen(time.add(time.today(), x[1]));
        $$('input[name="speed"][value="' + x[0] + '"]', box).forEach(function (i) {
          i.disabled = !open;
          var o = i.closest(".choice"), n = o && $(".choice-off", o);
          if (o) o.classList.toggle("is-off", !open);
          if (n) n.hidden = open;
        });
        if (!open && s.speed === x[0]) { s.speed = "scheduled"; sync(); }
      });
      var hol = [["Today", 0], ["Tomorrow", 1]].map(function (x) { var h = time.holiday(time.add(time.today(), x[1])); return h ? x[0] + " is " + h.name.replace(/'/g, "\u2019") : ""; }).filter(Boolean);
      if (hol[1]) hol[1] = hol[1].replace("Tomorrow", "tomorrow");
      $$("[data-rush-note]", box).forEach(function (e) {
        e.hidden = !hol.length;
        e.textContent = hol.length ? hol.join(", and ") + ". A holiday premium applies, and the clean is prepaid." : "";
      });
    }
    box.addEventListener("change", function (e) {
      var i = e.target, k = i.name;
      if (["service", "speed", "freq", "follow", "team", "cond"].indexOf(k) > -1) s[k] = i.value;
      else if (k === "addon") s.addons = $$('input[name="addon"]:checked', box).map(function (x) { return x.value; });
      else return;
      Object.assign(s, clean(s)); sync(); changed(k);
    });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step] button");
      if (!b || b.getAttribute("aria-disabled") === "true") return;
      var k = b.closest("[data-step]").getAttribute("data-step");
      s[k] = +s[k] + +b.getAttribute("data-d");
      Object.assign(s, clean(s)); sync(); changed(k);
    });
    return { sync: sync };
  }

  /* ============================================================
     8. Every "Book" button carries the customer's choices
     ============================================================ */
  function links(s) {
    $$("a[data-book]").forEach(function (a) {
      var o = Object.assign({}, s);
      (a.getAttribute("data-book") || "").split("&").forEach(function (kv) { kv = kv.split("="); if (kv[1]) o[kv[0]] = kv[1]; });
      a.href = "book.html?" + toQuery(clean(o));
    });
  }
  function stickyPrice(s) {
    $$("[data-sticky-price]").forEach(function (el) {
      /* On a page about one kind of clean, the bar prices that clean */
      var own = (($("a[data-book]", el.parentNode) || el).getAttribute("data-book") || "").split("=");
      var q = ask(own[0] === "service" ? clean(Object.assign({}, s, { service: own[1] })) : s), plus = plusWords(q);
      /* From here on the bar shows this customer's price, so the page-wide "from" price must not overwrite it */
      $("b", el).removeAttribute("data-p"); roll($("b", el), P.text(q)); $("small", el).textContent = plus ? "Estimate, plus " + plus : q.later && q.service === "standard" ? "First visit, before HST" : "Your estimate, before HST";
    });
  }

  /* ============================================================
     9. Settings from config.js
     ============================================================ */
  function and(list) { return list.length < 3 ? list.join(" and ") : list.slice(0, -1).join(", ") + ", and " + list[list.length - 1]; }
  function names(stat) {
    return and((C.HOLIDAYS || []).filter(function (h) { return !!h.stat === stat; }).map(function (h) { return h.name; }).filter(function (n, i, all) { return all.indexOf(n) === i; })).replace(/'/g, "\u2019");
  }
  var FLAGS = {
    email: !!C.EMAIL, phone: !!C.PHONE, nophone: !C.PHONE, reply: !!C.REPLY_TIME, noreply: !C.REPLY_TIME,
    offers: !!C.MAILING_ADDRESS, nooffers: !C.MAILING_ADDRESS, textoffers: !!(C.MAILING_ADDRESS && C.PHONE),
    stripe: !!(C.STRIPE && C.STRIPE.ENABLED && C.STRIPE.PAYMENT_LINK),
    upload: !!(C.PHOTO_UPLOAD && C.PHOTO_UPLOAD.ENABLED && C.PHOTO_UPLOAD.ENDPOINT),
    calendar: false, facts: !!(C.TRUST_FACTS && C.TRUST_FACTS.length), pay: !!C.CLEANER_PAY, nopay: !C.CLEANER_PAY,
    counts: !!(C.ANALYTICS && C.ANALYTICS.PLAUSIBLE_DOMAIN), hst: !!P.RATES.SHOW_HST_TOTAL
  };
  FLAGS.nostripe = !FLAGS.stripe; FLAGS.noupload = !FLAGS.upload; FLAGS.nocalendar = true; FLAGS.nocounts = !FLAGS.counts;
  function flags(r) { $$("[data-if]", r).forEach(function (e) { e.hidden = !FLAGS[e.getAttribute("data-if")]; }); }
  function settings(r) {
    var words = { reply: C.REPLY_TIME, concern: C.CONCERN_WINDOW, address: C.MAILING_ADDRESS, pay: C.CLEANER_PAY, holidays: names(true), peaks: names(false) };
    $$("[data-tt]", r).forEach(function (e) {
      var k = e.getAttribute("data-tt");
      if (k === "email" && C.EMAIL) { e.textContent = C.EMAIL; if (e.tagName === "A") e.href = "mailto:" + C.EMAIL; }
      else if (k === "phone" && C.PHONE) { e.textContent = C.PHONE; if (e.tagName === "A") e.href = "tel:" + C.PHONE.replace(/[^\d+]/g, ""); }
      else if (words[k]) e.textContent = words[k];
    });
    $$("[data-p]", r).forEach(function (e) { var w = P.word(e.getAttribute("data-p")); if (w && e.textContent !== w) e.textContent = w; });
    $$("[data-facts]", r).forEach(function (ul) {
      if (FLAGS.facts) ul.innerHTML = C.TRUST_FACTS.map(function (f) { return '<li><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-shield"></use></svg><span>' + esc(f) + "</span></li>"; }).join("");
    });
    flags(r);
  }

  /* ============================================================
     10. Checking what people type
     ============================================================ */
  var RULES = {
    name: function (v) { return /[A-Za-z\u00C0-\uFFFF].*[A-Za-z\u00C0-\uFFFF]/.test(v) ? "" : "Enter your name."; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : v ? "Check your email address. It should look like name@example.com." : "Enter your email address."; },
    phone: function (v) { return /^1?[2-9]\d{2}[2-9]\d{6}$/.test(v.replace(/\D/g, "")) ? "" : v ? "Check your phone number. It should have 10 digits, like 905-555-0123." : "Enter your phone number."; },
    maybephone: function (v) { return v ? RULES.phone(v) : ""; },
    street: function (v) { return /\d/.test(v) && /[A-Za-z\u00C0-\uFFFF]{2}/.test(v) ? "" : v ? "Include your street number and street name, like 25 Main Street." : "Enter your street address."; },
    postal: function (v) {
      if (!v) return "Enter your postal code.";
      if (!/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d$/i.test(v)) return "Check your postal code. It should look like L8P 4R5.";
      return area(v).state === "no" ? "We don\u2019t clean in that area yet. We serve Hamilton, Burlington, Oakville, and Cambridge." : "";
    },
    town: function (v) { return v.length > 1 ? "" : "Enter your town or community."; },
    message: function (v) { return v.length > 4 ? "" : "Tell us how we can help."; },
    choice: function (v) { return v ? "" : "Choose one."; },
    sqft: function (v) {
      var n = v.replace(/[,\s]/g, "");
      return !v || (/^\d+$/.test(n) && +n >= 200 && +n <= 15000) ? "" : "Enter a whole number from 200 to 15,000, or leave it empty.";
    }
  };
  function value(i) { return i.type === "checkbox" ? (i.checked ? "yes" : "") : i.value.trim(); }
  function problem(i) {
    var rule = i.getAttribute("data-rule");
    if (rule === "agree") return i.checked ? "" : i.getAttribute("data-msg");
    if (rule === "some") return $("input:checked", i) ? "" : i.getAttribute("data-msg"); /* a group: at least one */
    return RULES[rule] ? RULES[rule](value(i)) : "";
  }
  /* Shows a message under the field and ties it to the field for screen readers */
  function showError(i, msg) {
    var id = i.id + "-err", group = i.tagName === "FIELDSET", p = document.getElementById(id), about = (i.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== id; });
    if (!p) {
      p = document.createElement("p"); p.className = "err"; p.id = id;
      (group ? i : i.closest(".field") || i.parentNode).appendChild(p);
    }
    p.textContent = msg; p.hidden = !msg;
    if (msg) { if (!group) i.setAttribute("aria-invalid", "true"); about.push(id); } else i.removeAttribute("aria-invalid");
    i.classList.toggle("is-wrong", !!msg);
    if (about.length) i.setAttribute("aria-describedby", about.join(" ")); else i.removeAttribute("aria-describedby");
  }
  /* Checks a group of fields. Moves to the first one that needs fixing. */
  function check(r) {
    var bad = $$("[data-rule]", r).filter(function (i) {
      if (i.closest("[hidden]")) return false;
      var m = problem(i); showError(i, m); return !!m;
    });
    if (bad[0]) (bad[0].tagName === "FIELDSET" ? $("input", bad[0]) : bad[0]).focus();
    return bad.length;
  }
  /* A message goes away as soon as the field is right */
  function watch(r) {
    ["input", "change"].forEach(function (ev) {
      r.addEventListener(ev, function (e) {
        var i = e.target.closest("[data-rule]");
        if (i && i.classList.contains("is-wrong") && !problem(i)) showError(i, "");
      });
    });
    r.addEventListener("focusout", function (e) {
      var i = e.target;
      if (i.hasAttribute("data-rule") && /^(INPUT|TEXTAREA|SELECT)$/.test(i.tagName) && i.type !== "checkbox" && value(i)) showError(i, problem(i));
    });
  }

  /* ============================================================
     11. Sending. Only says "sent" when FormSubmit says it was sent.
     ============================================================ */
  function send(data) {
    if (!C.FORM_ENDPOINT || !root.fetch) return Promise.resolve(false);
    var stop = root.AbortController ? new AbortController() : null, t = setTimeout(function () { if (stop) stop.abort(); }, 20000);
    return fetch(C.FORM_ENDPOINT, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data), signal: stop ? stop.signal : undefined
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return !!j && String(j.success).toLowerCase() === "true"; })
      .catch(function () { return false; })
      .then(function (ok) { clearTimeout(t); return ok; });
  }
  /* Email apps cut long links. If the text is too long, it says so instead of losing the end silently. */
  function mailto(subject, text) {
    var most = 1700, cut = "\n\n(This was too long for one link. Please add the rest here.)";
    return "mailto:" + (C.EMAIL || "") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text.length > most ? text.slice(0, most) + cut : text);
  }

  $$("form[data-form]").forEach(function (f) {
    f.noValidate = true; /* the messages below are clearer than the browser's own */
    var born = Date.now(), btn = $('[type="submit"]', f), said = $(".form-said", f), label = btn.textContent;
    watch(f);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (btn.getAttribute("aria-disabled") === "true") return;
      var n = check(f);
      if (n) { say(n === 1 ? "One answer needs fixing." : n + " answers need fixing.", "bad"); return; }
      var data = {}, lines = [];
      $$("input, select, textarea", f).forEach(function (i) {
        if (!i.name || i.name.charAt(0) === "_" || i.closest("[hidden]") || ((i.type === "checkbox" || i.type === "radio") && !i.checked) || !i.value.trim()) return;
        data[i.name] = data[i.name] ? data[i.name] + ", " + i.value.trim() : i.value.trim();
      });
      Object.keys(data).forEach(function (k) { lines.push(k + ": " + data[k]); });
      data._subject = f.getAttribute("data-form") + " from " + (data.name || "the website"); data._template = "table"; if (data.email) data._replyto = data.email;
      btn.setAttribute("aria-disabled", "true"); btn.textContent = "Sending\u2026"; say("", "");
      /* A filled trap or an instant answer means a robot, so nothing is sent and the page says so */
      var robot = !!$('[name="_honey"]', f).value || Date.now() - born < 2500;
      (robot ? Promise.resolve(false) : send(data)).then(function (ok) {
        btn.removeAttribute("aria-disabled"); btn.textContent = label;
        if (ok) {
          var done = $(".form-done", f.parentNode);
          f.hidden = true; f.reset(); done.hidden = false; $("h2", done).focus(); count(f.getAttribute("data-form") + " sent");
        } else {
          said.innerHTML = "<b>That didn\u2019t send.</b> Everything you typed is still here. Try again, or <a>email it to us</a>.";
          $("a", said).href = mailto(data._subject, lines.join("\n")); said.className = "form-said is-bad"; said.focus();
        }
      });
    });
    function say(words, kind) { said.textContent = words; said.className = "form-said" + (kind ? " is-" + kind : ""); }
  });

  /* ============================================================
     12. Postal code check
     ============================================================ */
  $$("form[data-area]").forEach(function (f) {
    var i = $("input", f), out = $(".area-said", f);
    function look() {
      var a = area(i.value), was = out.getAttribute("data-state");
      var words = {
        yes: "Yes, we clean in " + a.city + ".",
        maybe: "We cover part of that area. Send your request, and we\u2019ll confirm it with your quote.",
        no: "Not yet. For now, we clean in Hamilton, Burlington, Oakville, and Cambridge.",
        bad: "Check the first three characters. They should look like L8P.", "short": ""
      }[a.state];
      out.setAttribute("data-state", a.state);
      if (out.getAttribute("data-words") !== words) {
        out.setAttribute("data-words", words); out.textContent = words;
        var go = { yes: ["book.html" + (touched ? "?" + toQuery(state) : ""), "Book a clean"], maybe: ["book.html" + (touched ? "?" + toQuery(state) : ""), "Book a clean"], no: ["contact.html?topic=area", "Ask about your area"] }[a.state];
        if (go) { var l = document.createElement("a"); l.href = go[0]; l.textContent = go[1]; out.appendChild(document.createTextNode(" ")); out.appendChild(l); }
      }
      if (a.state === "yes" && was !== "yes") { var s = read(); write(s || DEFAULTS, { fsa: i.value.toUpperCase().replace(/\W/g, "").slice(0, 3), touched: !!(s && s.touched) }); }
    }
    i.addEventListener("input", look);
    f.addEventListener("submit", function (e) { e.preventDefault(); if (area(i.value).state === "short") { out.setAttribute("data-state", "bad"); out.textContent = "Type the first three characters of your postal code, like L8P."; } else look(); });
  });

  /* ============================================================
     13. Home page and services page quote
     ============================================================ */
  var saved = read(), link = fromQuery(root.location.search), onBook = !!$("#book-form");
  var touched = !!(saved && saved.touched) || Object.keys(link).length > 0;
  var state = clean(Object.assign({}, saved || DEFAULTS, link));

  var quoteBox = $("#quote");
  if (quoteBox) {
    var home = plan($(".plan", quoteBox), "focus", function (id) {
      var on = state.focus.indexOf(id) > -1;
      state.focus = on ? state.focus.filter(function (x) { return x !== id; }) : state.focus.concat(id);
      if (!on) home.tidy(id);
      show("focus");
    });
    var ctl = controls(quoteBox, state, show);
    ctl.sync(); show();
    /* The first time someone sees the plan, one wipe passes through the rooms to show that they can be tapped */
    if (!touched && !still.matches) setTimeout(function () {
      if (!state.focus.length) rooms(state).forEach(function (r, i) { setTimeout(function () { home.tidy(r.id); }, i * 170); });
    }, 900);
  }
  function show(why) {
    if (why) touched = true;
    var q = ask(state);
    if (home) home.update(state);
    paint(quoteBox, q); $$(".last [data-price]").forEach(function (e) { roll(e, P.text(q)); });
    $$("[data-focus-said]", quoteBox).forEach(function (e) {
      var n = rooms(state).filter(function (r) { return state.focus.indexOf(r.id) > -1; }).map(function (r) { return r.name; });
      e.textContent = n.length ? "We\u2019ll focus on: " + and(n.map(function (x) { return x.toLowerCase(); })) : "Tap the rooms that matter most";
    });
    $$("[data-mirror]").forEach(function (e) {
      var o = Object.assign({}, state, { addons: [], speed: "scheduled", freq: "once", follow: "once" });
      e.getAttribute("data-mirror").split("&").forEach(function (kv) { kv = kv.split("="); o[kv[0]] = kv[1]; });
      /* A repeat plan shows its repeat price, and the card also shows the first visit */
      o = P.quote(clean(o)); o = o.later ? P.range(o.later.low, o.later.high, o.custom) : P.text(o);
      if (e.classList.contains("repeat-price")) roll(e, o); else e.textContent = o;
    });
    $$("[data-size-name]").forEach(function (e) { e.textContent = P.BEDS[state.bed].toLowerCase() + " and " + P.bathsText(state.bath); });
    if (touched) { links(state); stickyPrice(state); }
    else { $$('a[data-book="this"]').forEach(function (a) { a.href = "book.html?" + toQuery(state); }); }
    if (why) { write(state, { touched: true, fsa: (read() || {}).fsa }); count("quote changed"); }
  }

  /* Pages without the quote builder still remember it */
  if (!quoteBox && !onBook && touched) { links(state); stickyPrice(state); }

  /* Services page: prices for the size you pick, and what is included in each room */
  $$("[data-size-picker]").forEach(function (box) {
    function fill() {
      $$("[data-size-price]", box).forEach(function (e) { roll(e, P.text(P.quote({ service: e.getAttribute("data-size-price"), bed: state.bed, bath: P.RATES.BATHS_INCLUDED[state.bed] }))); });
      $$('input[name="size"]', box).forEach(function (i) { i.checked = +i.value === state.bed; });
      $$("[data-baths-in]", box).forEach(function (e) { e.textContent = P.bathsText(P.RATES.BATHS_INCLUDED[state.bed]); });
    }
    box.addEventListener("change", function (e) {
      if (e.target.name !== "size") return;
      state.bed = +e.target.value; state.bath = P.RATES.BATHS_INCLUDED[state.bed]; Object.assign(state, clean(state));
      fill(); touched = true; links(state); stickyPrice(state); write(state, { touched: true, fsa: (read() || {}).fsa });
    });
    fill();
  });

  /* ============================================================
     14. Before-and-after slider, example clips, and your own photos
     ============================================================ */
  $$(".compare").forEach(function (c) {
    var r = $("input", c);
    function set() { c.style.setProperty("--p", r.value + "%"); r.setAttribute("aria-valuetext", r.value + "% before, " + (100 - r.value) + "% after"); }
    r.addEventListener("input", set); set();
  });

  $$(".clip").forEach(function (c) {
    var v = $("video", c), b = $("button", c), name = $("figcaption b", c).textContent.toLowerCase(), chosen = still.matches || !!(navigator.connection && navigator.connection.saveData);
    function mark() {
      var on = !v.paused;
      b.setAttribute("aria-label", (on ? "Pause" : "Play") + " example clip: " + name);
      $("use", b).setAttribute("href", on ? "#i-pause" : "#i-play");
    }
    function play() { var p = v.play(); if (p && p.catch) p.catch(mark); }
    ["play", "pause"].forEach(function (e) { v.addEventListener(e, mark); });
    b.addEventListener("click", function () { if (v.paused) { chosen = false; play(); } else { chosen = true; v.pause(); } });
    b.hidden = false; mark();
    if ("IntersectionObserver" in root) new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { if (!chosen) play(); } else if (!v.paused) v.pause(); });
    }, { threshold: 0.4 }).observe(v);
  });

  /* Tap & Tidy Bloom, beside the headline. The still picture is always there first.
     The animation loads only after the page has finished, and never starts by itself when someone
     has asked for less motion or is saving data. Anyone can pause it. */
  $$("[data-bloom]").forEach(function (box) {
    var v = $("video", box), b = $("button", box), net = navigator.connection || {}, near = true, ready = document.readyState === "complete";
    var chosen = still.matches || !!net.saveData || /2g|3g/.test(net.effectiveType || "");
    function mark() { b.setAttribute("aria-label", (v.paused ? "Play" : "Pause") + " the animation"); $("use", b).setAttribute("href", v.paused ? "#i-play" : "#i-pause"); }
    function play() { var p = v.play(); if (p && p.catch) p.catch(mark); }
    function auto() { if (ready && near && !chosen) play(); }
    ["play", "pause"].forEach(function (e) { v.addEventListener(e, mark); });
    /* The video opens on the same moment as the still picture, so nothing jumps when it fades in */
    v.addEventListener("timeupdate", function () { if (!v.paused && v.currentTime > 0) box.classList.add("is-on"); });
    b.addEventListener("click", function () { chosen = !v.paused; if (chosen) v.pause(); else play(); mark(); });
    /* If the video can't load, the still picture stays, and the button goes away */
    $$("source", v).pop().addEventListener("error", function () { chosen = true; b.hidden = true; });
    b.hidden = false; mark();
    if (!ready) root.addEventListener("load", function () { setTimeout(function () { ready = true; auto(); }, 300); }); else auto();
    if ("IntersectionObserver" in root) new IntersectionObserver(function (es) {
      near = es[es.length - 1].isIntersecting; if (near) auto(); else if (!v.paused) v.pause();
    }, { threshold: 0.2 }).observe(box);
    if (still.addEventListener) still.addEventListener("change", function () { if (still.matches) { chosen = true; v.pause(); box.classList.remove("is-on"); } });
  });

  $$("[data-photo]").forEach(function (f) {
    var o = (C.PHOTOS || {})[f.getAttribute("data-photo")], img = $("img", f), tag = $(".example", f);
    if (!o) return;
    if (o.src) { $$("source", f).forEach(function (x) { x.remove(); }); img.removeAttribute("srcset"); img.src = o.src; if (o.alt) img.alt = o.alt; }
    if (o.src && o.ours && tag) tag.hidden = true;
  });

  /* A slide between steps can be cut short by the next tap. That is normal, so it isn't reported as an error. */
  function quiet(v) { if (v) ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (v[k] && v[k].catch) v[k].catch(function () { /* cut short */ }); }); }

  /* ============================================================
     15. Menu, header, and the booking bar on phones
     ============================================================ */
  var head = $(".head"), menuBtn = $(".menu-btn"), menu = $("#menu");
  function shut(back) { if (menu && menu.classList.contains("is-open")) { menu.classList.remove("is-open"); document.body.classList.remove("no-scroll"); menuBtn.setAttribute("aria-expanded", "false"); if (back) menuBtn.focus(); } }
  if (menuBtn && menu) {
    menuBtn.addEventListener("click", function () {
      if (menu.classList.contains("is-open")) { shut(); return; }
      menu.classList.add("is-open"); document.body.classList.add("no-scroll"); menuBtn.setAttribute("aria-expanded", "true");
    });
    document.addEventListener("click", function (e) { if (!menuBtn.contains(e.target) && (e.target.closest("#menu a") || !menu.contains(e.target))) shut(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(true); });
    if (root.matchMedia) root.matchMedia("(min-width:1000px)").addEventListener("change", function () { shut(); });
  }
  if (head) { var stick = function () { head.classList.toggle("is-stuck", root.scrollY > 6); }; root.addEventListener("scroll", stick, { passive: true }); stick(); }
  var bar = $(".bar"), twin = $("[data-bar-twin]");
  if (bar && twin && "IntersectionObserver" in root) new IntersectionObserver(function (es) { es.forEach(function (e) { bar.classList.toggle("is-away", e.isIntersecting); }); }, { threshold: 0.6 }).observe(twin);

  /* Cleaners page: a day or a time of day fills its whole row or column */
  $$(".week").forEach(function (w) {
    w.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var cell = b.closest("th"), row = cell.closest("tr"), n = Array.prototype.indexOf.call(row.children, cell);
      var set = cell.getAttribute("scope") === "row" ? $$("input", row) : $$("tbody tr", w).map(function (r) { return $("input", r.children[n]); });
      var on = !set.every(function (i) { return i.checked; });
      set.forEach(function (i) { i.checked = on; });
      set[0].dispatchEvent(new Event("change", { bubbles: true }));
    });
  });

  $$("[data-year]").forEach(function (e) { e.textContent = time.today().slice(0, 4); });

  /* ============================================================
     16. Visitor counts (off until config.js has a Plausible domain)
     ============================================================ */
  if (FLAGS.counts) {
    var js = document.createElement("script"); js.defer = true; js.src = "https://plausible.io/js/script.js"; js.setAttribute("data-domain", C.ANALYTICS.PLAUSIBLE_DOMAIN); document.head.appendChild(js);
    root.plausible = root.plausible || function () { (root.plausible.q = root.plausible.q || []).push(arguments); };
  }
  var counted = {};
  function count(what) { if (FLAGS.counts && !counted[what]) { counted[what] = 1; root.plausible(what); } }

  settings(document);
  /* A contact link can choose the subject, for example contact.html?topic=units */
  var topic = new URLSearchParams(root.location.search).get("topic"), pick = $("#topic");
  if (topic && pick) $$("option", pick).forEach(function (o) { if (o.getAttribute("data-topic") === topic) pick.value = o.value; });
  /* The message box says what to include for the chosen subject */
  if (pick) {
    var hint = $("#m-hint"), hints = function () { var o = pick.options[pick.selectedIndex]; hint.textContent = o.getAttribute("data-hint") || ""; hint.hidden = !hint.textContent; };
    pick.addEventListener("change", hints); hints();
  }

  /* A slip in an email address loses the customer, because email is how we answer. This offers the likely fix. */
  var MAIL = ["gmail.com", "hotmail.com", "hotmail.ca", "outlook.com", "outlook.ca", "yahoo.com", "yahoo.ca", "icloud.com", "live.com", "live.ca", "msn.com", "rogers.com", "bell.net", "sympatico.ca", "cogeco.ca", "cogeco.net", "protonmail.com"];
  var ALSO = ["mail.com", "me.com", "mac.com", "ymail.com", "aol.com", "gmx.com", "proton.me", "telus.net", "shaw.ca", "hey.com", "email.com", "pm.me"];
  function apart(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : 99) : j; }
    return d[a.length][b.length];
  }
  function mailFix(v) {
    var at = v.lastIndexOf("@"), dom = v.slice(at + 1).toLowerCase(), best = "", least = 3;
    if (at < 1 || MAIL.concat(ALSO).indexOf(dom) > -1 || dom.length < 6) return "";
    MAIL.forEach(function (m) { var n = apart(dom, m); if (n < least && n <= (m.length < 9 ? 1 : 2)) { least = n; best = m; } });
    return best ? v.slice(0, at + 1) + best : "";
  }
  $$('input[type="email"]').forEach(function (i) {
    var p = document.createElement("p"); p.className = "fix"; p.setAttribute("role", "status"); (i.closest(".field") || i.parentNode).appendChild(p);
    function look() {
      var v = i.value.trim(), f = mailFix(v);
      if ((p.getAttribute("data-fix") || "") === f) return;
      p.setAttribute("data-fix", f); p.textContent = f ? "Did you mean " : "";
      if (f) { var b = document.createElement("button"); b.type = "button"; b.textContent = f; p.appendChild(b); p.appendChild(document.createTextNode("?")); }
    }
    i.addEventListener("focusout", look);
    i.addEventListener("input", function () { if (p.getAttribute("data-fix")) look(); });
    p.addEventListener("click", function (e) { if (e.target.tagName !== "BUTTON") return; i.value = p.getAttribute("data-fix"); look(); showError(i, problem(i)); i.focus(); });
  });

  /* "Share this estimate" sends a link with the choices in it, and nothing personal */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-share]"); if (!b) return;
    var url = new URL("book.html?" + toQuery(state), root.location.href).href, t = $("span", b), was = b.getAttribute("data-was") || t.textContent;
    b.setAttribute("data-was", was);
    function tell(w) { t.textContent = w; setTimeout(function () { t.textContent = was; }, 2500); }
    if (navigator.share && root.matchMedia("(pointer:coarse)").matches) navigator.share({ title: "Our clean with Tap & Tidy", url: url }).catch(function () { /* closed without sharing */ });
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { tell("Link copied"); }, function () { tell("Copying is blocked"); });
    else tell("Copying is blocked");
    count("estimate shared");
  });

  Object.assign(root.TT, {
    $: $, $$: $$, plan: plan, roll: roll, linesHtml: linesHtml, paint: paint, mailFix: mailFix, controls: controls, settings: settings, flags: flags, FLAGS: FLAGS, and: and,
    check: check, watch: watch, problem: problem, showError: showError, send: send, mailto: mailto, tally: count, quiet: quiet, start: state, touched: touched, saved: saved, link: link
  });

})(typeof window !== "undefined" ? window : globalThis);
