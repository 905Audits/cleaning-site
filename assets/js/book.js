/* ============================================================
   TAP & TIDY CLEANING: BOOKING STEPS
   Five steps: clean, rooms, extras, time, and details.
   Names, addresses, phone numbers, emails, and notes are never saved
   on the customer's device. They are only sent when "Send" is pressed.
   ============================================================ */
(function () {
  "use strict";
  var TT = window.TT, P = window.TT_PRICE, C = window.TT_CONFIG, time = TT.time, $ = TT.$, $$ = TT.$$;
  var root = $("#booking"), form = $("#book-form");
  if (!root || !form) return;

  var STEPS = ["clean", "rooms", "extras", "time", "details"], NAMES = ["Clean", "Rooms", "Extras", "Time", "Details"];
  var NEXT = ["Choose rooms", "Add extras", "Choose a time", "Add your details", "Send my request"];
  var s = TT.start, old = TT.saved || {}, linked = Object.keys(TT.link).length > 0;
  var step = 0, sent = false, sending = false, born = Date.now();
  var b = { date: "", slot: "", skip: {}, ref: "" };       /* the rest of the booking */
  var view = { room: "", month: "" };                      /* what is on screen */
  /* Extras offered inside a room's list */
  var ROOM_EXTRAS = { kitchen: ["oven", "fridge", "cabinets", "dishes"], bed: ["linens"], studio: ["linens", "pethair"], living: ["pethair"], all: ["windows", "baseboards", "walls", "carpet"] };

  /* ---------- Rooms and tasks ---------- */
  function rooms() { return TT.rooms(s).concat({ id: "all", type: "all", name: "Every room" }); }
  function room(id) { return rooms().filter(function (r) { return r.id === id; })[0]; }
  function tasks(r) { return P.tasksFor(r.type, s.service); }
  function skipped(id) { return b.skip[id] || []; }
  function skipsRoom(id) { return skipped(id)[0] === "*"; }
  /* Removes skipped rooms and tasks that no longer exist after a change */
  function tidySkips() {
    var out = {};
    rooms().forEach(function (r) {
      var ids = tasks(r).map(function (t) { return t.id; });
      if (skipsRoom(r.id) && r.id !== "all") out[r.id] = ["*"];
      else { var left = skipped(r.id).filter(function (t) { return ids.indexOf(t) > -1; }); if (left.length) out[r.id] = left.length === ids.length && r.id !== "all" ? ["*"] : left; }
    });
    b.skip = out;
    s.focus = s.focus.filter(function (id) { return !skipsRoom(id); });
  }
  function skipMap() { var m = {}; Object.keys(b.skip).forEach(function (id) { if (skipsRoom(id)) m[id] = 1; }); return m; }
  function low(x) { return x.charAt(0).toLowerCase() + x.slice(1); }

  /* ---------- Date and time: the date decides the price tier ---------- */
  function useDate(iso) {
    b.date = iso;
    if (iso) s.speed = time.tier(iso);
    if (!iso || !time.slotOpen(iso, b.slot || "00:00")) b.slot = "";
  }
  function useSpeed(speed) {
    if (speed === "sameday") useDate(time.today());
    else if (speed === "nextday") useDate(time.add(time.today(), 1));
    else if (b.date && time.tier(b.date) !== "scheduled") { b.date = ""; b.slot = ""; }
    s.speed = speed;
  }
  /* A page can stay open for hours. This drops a time that has passed, and says so. */
  function freshTime() {
    if (!b.date) return true;
    var had = b.slot, tier = s.speed;
    if (!time.dayOpen(b.date)) { var was = b.date; b.date = ""; b.slot = ""; s.speed = "scheduled"; say("#time-said", (was < time.today() ? "That day has passed." : "There are no times left on " + time.long(was) + ".") + " Choose another day."); return false; }
    s.speed = time.tier(b.date);
    if (had && !time.slotOpen(b.date, had)) { b.slot = ""; say("#time-said", time.clock(had) + " isn\u2019t open any more. Choose another time."); return false; }
    return tier === s.speed;
  }

  function quote() {
    return TT.ask(s, b.date, b.slot);
  }
  function save() {
    TT.write(s, { touched: true, fsa: fsa(), date: b.date, slot: b.slot, skip: b.skip, step: step, ref: b.ref });
  }
  function fsa() { var v = $("#b-postal").value.toUpperCase().replace(/\W/g, "").slice(0, 3); return v.length === 3 ? v : old.fsa || ""; }
  function say(sel, words) { var e = $(sel); if (e && e.textContent !== words) e.textContent = words; }

  /* ---------- The booking in words. Used on screen, in the email, and in the copy. ---------- */
  function names(ids) { return TT.and(ids.map(function (id) { return low(room(id).name); })); }
  function roomWords() {
    var out = [], whole = Object.keys(skipMap()), part = Object.keys(b.skip).filter(function (id) { return !skipsRoom(id); });
    if (s.focus.length) out.push("Priorities: " + names(s.focus) + ".");
    if (whole.length) out.push("Skip: " + names(whole) + ".");
    if (part.length) out.push("Leave out " + part.map(function (id) {
      var r = room(id);
      return tasks(r).filter(function (t) { return skipped(id).indexOf(t.id) > -1; }).map(function (t) { return "\u201c" + low(t.name) + "\u201d"; }).join(", ") + " in " + (id === "all" ? "every room" : low(r.name));
    }).join("; ") + ".");
    return out.join(" ") || "Everything, no changes";
  }
  function whenWords() { return b.date ? time.long(b.date) + (b.slot ? ", " + time.clock(b.slot) : "") : ""; }
  function extraWords() { return P.ADDONS.filter(function (a) { return s.addons.indexOf(a.id) > -1; }).map(function (a) { return a.name; }).join(", "); }
  function cleanWords() {
    var w = P.SERVICES[s.service].name;
    if (s.freq !== "once") w += ", " + low(P.FREQS[s.freq].name);
    if (s.follow !== "once") w += ", then standard cleans " + low(P.FREQS[s.follow].name);
    return w;
  }
  /* The repeat price starts with the second visit. A deep clean counts as the first. */
  function laterWords(q) { return P.FREQS[q.later.freq].name + ", from the second visit: " + P.range(q.later.low, q.later.high, q.custom) + " each, " + q.later.percent + "% off"; }
  function firstOnly(q) { return q.later && q.service === "standard"; }
  function homeWords() { return P.BEDS[s.bed] + ", " + P.bathsText(s.bath) + (s.sqft ? ", " + P.dollars(s.sqft).slice(1) + " square feet" : "") + (s.cond ? ", " + low(TT.CONDITIONS[s.cond]) : ""); }
  /* When the clean would end, in minutes after midnight */
  function ends(q, team) { var a = b.slot.split(":"); return q.hours && b.slot ? +a[0] * 60 + +a[1] + q.hours[team] * 60 : 0; }
  function clockAt(mins) { var m = mins % 1440; return !m ? "midnight" : time.clock(("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + m % 60).slice(-2)); }
  function teamWords(q) { return s.team + (s.team === 1 ? " cleaner" : " cleaners") + (q.hours ? ", " + low(P.hoursText(q.hours[s.team])) + (b.slot ? ", done around " + clockAt(ends(q, s.team)) : "") : ""); }
  /* Nobody means to book a clean that ends at 3 AM. This says so, and offers the way out. */
  function finishWords(q) {
    var end = ends(q, s.team); if (!end) return "";
    if (end <= 1440) return "Your clean would be done around " + clockAt(end) + ".";
    var n = [2, 3].filter(function (t) { return t > s.team && ends(q, t) <= 1440; })[0];
    return "With " + s.team + (s.team === 1 ? " cleaner" : " cleaners") + ", this clean would end around " + clockAt(end) + ". " + (n ? "Choose " + n + " cleaners to be done around " + clockAt(ends(q, n)) + ", or pick an earlier time." : "Pick an earlier time.");
  }
  function rows(q) {
    return [["Clean", cleanWords(), 0], ["Home", homeWords(), 0], ["Rooms", roomWords(), 1], ["Extras", extraWords() || "None", 2], ["When", whenWords() || "Not chosen yet", 3], ["Cleaners", teamWords(q), 3]];
  }

  /* ============================================================
     Drawing
     ============================================================ */
  var tabs = TT.plan($("#rooms-plan"), "tabs", function (id) {
    view.room = id; drawRooms();
    /* On phones, moves the plan up so the room's list is in view */
    if ($("#room-panel").getBoundingClientRect().top > window.innerHeight * 0.6) $("#rooms-plan").scrollIntoView({ block: "start" });
  });
  var mini = TT.plan($(".receipt .plan"), "still");
  var ctl = TT.controls(form, s, function (k) {
    if (k === "speed") useSpeed(s.speed);
    changed(k);
  });

  function changed(k) {
    tidySkips();
    if (!room(view.room)) view.room = "kitchen";
    draw(); save();
    if (k) TT.tally("booking changed");
  }

  function draw() {
    var q = quote();
    ctl.sync();
    TT.paint(root, q);
    mini.update(s, { skip: skipMap() });
    $(".sum").innerHTML = rows(q).map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + TT.esc(r[1]) + "</dd></div>"; }).join("");
    $("#review").innerHTML = rows(q).concat([[firstOnly(q) ? "First visit" : "Estimate", P.text(q) + ", before HST" + (TT.plusWords(q) ? ", plus " + TT.plusWords(q) : ""), -1]], q.later ? [["Later visits", laterWords(q), -1]] : []).map(function (r) {
      return "<div><dt>" + r[0] + "</dt><dd>" + TT.esc(r[1]) + "</dd>" + (r[2] < 0 ? "" : '<dd class="review-edit"><button type="button" class="btn-text btn" data-go="' + r[2] + '">Change<span class="sr-only"> ' + low(r[0]) + "</span></button></dd>") + "</div>";
    }).join("");
    /* A home that needs a lot of work is usually better served by a deep clean */
    var hint = $("#deep-hint"), show = s.cond === "heavy" && (s.service === "standard" || s.service === "airbnb");
    hint.hidden = !show;
    if (show) $("b", hint).textContent = P.text(P.quote(TT.clean(Object.assign({}, s, { service: "deep" }))));
    var fin = $("#finish-said"), late = ends(q, s.team) > 1440, fw = finishWords(q);
    if (fin.textContent !== fw) fin.textContent = fw; fin.hidden = !fw; fin.className = late ? "hintbox is-warn" : "note";
    if (step === 1) drawRooms();
    if (step === 2 && s.addons.some(function (id) { return P.ADDONS.some(function (a) { return a.id === id && a.price === null; }); })) $("#more-extras").open = true;
    if (step === 3) drawTime();
    var side = $(".receipt"); if (side.scrollHeight > side.clientHeight + 1) side.tabIndex = 0; else side.removeAttribute("tabindex"); /* so a keyboard can scroll it */
    $$("[data-go]", $(".steps")).forEach(function (x) {
      var i = +x.getAttribute("data-go");
      x.setAttribute("aria-disabled", String(i > reach()));
      if (i === step) x.setAttribute("aria-current", "step"); else x.removeAttribute("aria-current");
      x.classList.toggle("is-done", i < step);
    });
  }

  /* ---------- Rooms ---------- */
  function drawRooms() {
    var r = room(view.room) || room("kitchen"), all = tasks(r), off = skipsRoom(r.id), pri = s.focus.indexOf(r.id) > -1, every = r.id === "all", list = rooms(), next = list[(list.indexOf(list.filter(function (x) { return x.id === r.id; })[0]) + 1) % list.length];
    view.room = r.id;
    tabs.update(s, { selected: r.id, skip: skipMap() });
    var t = $("#tab-all"); t.setAttribute("aria-selected", String(every)); t.tabIndex = every ? 0 : -1;
    var panel = $("#room-panel"); panel.setAttribute("aria-labelledby", "tab-" + r.id);
    var had = document.activeElement && panel.contains(document.activeElement) ? document.activeElement.getAttribute("data-key") : "";
    panel.innerHTML = "<h3>" + TT.esc(r.name) + "</h3>" +
      (every ? "" : '<div class="room-acts"><button type="button" class="pill" data-key="focus" aria-pressed="' + pri + '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-spark"></use></svg>Priority</button>' +
        '<button type="button" class="pill" data-key="skip" aria-pressed="' + off + '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-minus"></use></svg>Skip this room</button></div>') +
      '<ul class="tasks">' + all.map(function (k) {
        var on = !off && skipped(r.id).indexOf(k.id) < 0;
        return '<li><label class="task"><input type="checkbox" data-key="t-' + k.id + '" value="' + k.id + '"' + (on ? " checked" : "") + '><span class="tick"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-check"></use></svg></span><span>' + TT.esc(k.name) + "</span></label></li>";
      }).join("") + "</ul>" + adds(r) +
      '<button type="button" class="btn btn-text" data-key="next" data-room-next="' + next.id + '">Next: ' + TT.esc(next.name) + "</button>";
    if (had) { var f = $('[data-key="' + had + '"]', panel); if (f) f.focus(); }
  }
  function adds(r) {
    var list = P.ADDONS.filter(function (a) { return (ROOM_EXTRAS[r.type] || []).indexOf(a.id) > -1 && a.includedIn.indexOf(s.service) < 0; });
    return !list.length ? "" : '<p class="group-name adds-name">Add an extra</p><ul class="tasks adds">' + list.map(function (a) {
      return '<li><label class="task"><input type="checkbox" data-add="' + a.id + '" data-key="x-' + a.id + '"' + (s.addons.indexOf(a.id) > -1 ? " checked" : "") + '><span class="tick"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-plus"></use></svg><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-check"></use></svg></span><span>' + TT.esc(a.name) + "</span>" + (a.price === null ? "<small>In your quote</small>" : "<b>+" + P.dollars(a.price) + "</b>") + "</label></li>";
    }).join("") + "</ul>";
  }
  $("#room-panel").addEventListener("click", function (e) {
    var x = e.target.closest("button"), id = view.room; if (!x) return;
    var key = x.getAttribute("data-key");
    if (key === "focus") {
      var on = s.focus.indexOf(id) > -1;
      s.focus = on ? s.focus.filter(function (y) { return y !== id; }) : s.focus.concat(id);
      if (!on) { delete b.skip[id]; changed("focus"); tabs.tidy(id); } else changed("focus");
    }
    if (key === "skip") { if (skipsRoom(id)) delete b.skip[id]; else b.skip[id] = ["*"]; changed("skip"); }
    if (key === "next") { view.room = x.getAttribute("data-room-next"); drawRooms(); var t = $("#tab-" + view.room); t.focus({ preventScroll: true }); if (t.getBoundingClientRect().top < 70) $("#rooms-plan").scrollIntoView({ block: "start" }); }
  });
  $("#room-panel").addEventListener("change", function (e) {
    var r = room(view.room), add = e.target.getAttribute("data-add");
    e.stopPropagation();
    if (add) { s.addons = e.target.checked ? s.addons.concat(add) : s.addons.filter(function (x) { return x !== add; }); changed("addon"); return; }
    b.skip[r.id] = $$("input[value]:not([data-add])", this).filter(function (i) { return !i.checked; }).map(function (i) { return i.value; });
    changed("skip");
  });

  /* ---------- Calendar ---------- */
  function monthOf(iso) { return iso.slice(0, 7); }
  function lastDay() { return time.add(time.today(), C.DAYS_AHEAD || 60); }
  function closedWhy(iso) {
    if (iso < time.today()) return "has passed";
    if (iso > lastDay()) return "is too far ahead. You can book up to " + (C.DAYS_AHEAD || 60) + " days ahead";
    if (iso === time.today()) return "has no times left";
    return time.blocked.dates.indexOf(iso) > -1 ? "is closed" : "has no times left";
  }
  function drawTime() {
    var first = b.date || time.firstScheduled() || time.today(), today = time.today();
    if (!view.month) view.month = monthOf(first);
    if (view.month < monthOf(today)) view.month = monthOf(today);
    var y = +view.month.slice(0, 4), m = +view.month.slice(5) - 1, start = view.month + "-01", pad = time.parts(start).w, days = time.parts(time.add((m === 11 ? y + 1 + "-01" : y + "-" + ("0" + (m + 2)).slice(-2)) + "-01", -1)).d;
    say("#cal-h", time.month(y, m));
    $('[data-month="-1"]').setAttribute("aria-disabled", String(view.month <= monthOf(today)));
    $('[data-month="1"]').setAttribute("aria-disabled", String(view.month >= monthOf(lastDay())));
    var html = "", focusable = "", i, iso;
    for (i = 1; i <= days; i++) { iso = view.month + "-" + ("0" + i).slice(-2); if (time.dayOpen(iso) && (!focusable || iso === b.date)) focusable = iso; }
    for (i = 0; i < Math.ceil((pad + days) / 7) * 7; i++) {
      if (i % 7 === 0) html += "<tr>";
      var d = i - pad + 1;
      if (d < 1 || d > days) html += "<td></td>";
      else {
        iso = view.month + "-" + ("0" + d).slice(-2);
        var open = time.dayOpen(iso), hol = open && time.holiday(iso), tier = open ? time.tier(iso) : "", pct = tier === "sameday" || tier === "nextday" ? P.word(tier) : "";
        html += '<td><button type="button" class="day' + (hol ? " is-holiday" : "") + (iso < today ? " is-past" : "") + '" data-day="' + iso + '" tabindex="' + (iso === focusable ? 0 : -1) + '" aria-pressed="' + (iso === b.date) + '"' + (open ? "" : ' aria-disabled="true"') +
          '><span class="sr-only">' + time.long(iso).replace(/\d+$/, "") + "</span><span>" + d + "</span>" + (pct ? "<small>" + pct + "</small>" : "") +
          '<span class="sr-only">' + (iso === today ? ", today" : "") + (hol ? ", " + TT.esc(hol.name) + ", holiday premium" : "") + (open ? "" : iso < today ? ", past" : ", closed") + "</span>" + "</button></td>";
      }
      if (i % 7 === 6) html += "</tr>";
    }
    var body = $("#cal-body"), active = document.activeElement, day = body.contains(active) ? active.getAttribute("data-day") : "";
    body.innerHTML = html;
    if (day) { var back = $('[data-day="' + day + '"]', body); if (back) back.focus(); }
    drawSlots();
  }
  function drawSlots() {
    var box = $("#slots"), hol = b.date && time.holiday(b.date);
    box.hidden = !b.date; $("#slots-first").hidden = !!b.date;
    if (!b.date) return;
    $("legend span", box).textContent = time.long(b.date);
    var had = box.contains(document.activeElement) ? document.activeElement.value : "";
    $(".slots", box).innerHTML = (C.SLOTS || []).map(function (t) {
      var open = time.slotOpen(b.date, t), late = time.afterHours(t);
      return '<label class="slot' + (open ? "" : " is-off") + '"><input type="radio" name="slot" value="' + t + '"' + (t === b.slot ? " checked" : "") + (open ? "" : " disabled") + '><span class="face"><b>' + time.clock(t) + "</b>" +
        (open ? late ? "<small>After-hours</small>" : "" : "<small>" + ((time.blocked.slots[b.date] || []).indexOf(t) > -1 ? "Taken" : "Too soon") + "</small>") + "</span></label>";
    }).join("");
    if (had) { var f = $('input[value="' + had + '"]', box); if (f) f.focus(); }
    var note = [];
    if (hol) note.push(hol.name + " is " + (hol.stat ? "a statutory holiday" : "a peak date") + ", so it\u2019s prepaid" + (P.RATES.HOLIDAY_PERCENT === null ? ", and a holiday premium applies. You\u2019ll see it in your final price." : ".") + (hol.stat ? " Cancelling it has a " + P.word("holidaycancel") + " fee." : ""));
    if (time.afterHours(b.slot) && P.RATES.AFTER_HOURS_FEE === null) note.push("An after-hours premium applies. You\u2019ll see it in your final price.");
    var n = $("#slot-note"); n.hidden = !note.length; n.textContent = note.join(" ");
  }
  function pickDay(iso) {
    if (!time.dayOpen(iso)) { say("#time-said", time.long(iso) + " " + closedWhy(iso) + "."); return; }
    say("#time-said", ""); useDate(iso); TT.showError($("#slots"), ""); changed("date");
    $("#slots").scrollIntoView({ block: "nearest" });
  }
  function moveMonth(n) {
    var y = +view.month.slice(0, 4), m = +view.month.slice(5) - 1 + n, t = (y + Math.floor(m / 12)) + "-" + ("0" + (((m % 12) + 12) % 12 + 1)).slice(-2);
    if (t < monthOf(time.today()) || t > monthOf(lastDay())) return false;
    view.month = t; return true;
  }
  $("#step-time").addEventListener("click", function (e) {
    var m = e.target.closest("[data-month]"), d = e.target.closest("[data-day]");
    if (m && moveMonth(+m.getAttribute("data-month"))) drawTime();
    if (d) pickDay(d.getAttribute("data-day"));
  });
  $("#cal-body").addEventListener("keydown", function (e) {
    var d = e.target.getAttribute("data-day"), by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], to = "";
    if (!d) return;
    if (by) to = time.add(d, by);
    if (e.key === "Home") to = time.add(d, -time.parts(d).w);
    if (e.key === "End") to = time.add(d, 6 - time.parts(d).w);
    if (e.key === "PageDown") to = time.add(d, 28);
    if (e.key === "PageUp") to = time.add(d, -28);
    if (!to) return;
    e.preventDefault();
    if (monthOf(to) !== view.month) { if (monthOf(to) < monthOf(time.today()) || monthOf(to) > monthOf(lastDay())) return; view.month = monthOf(to); drawTime(); }
    $$("[data-day]", this).forEach(function (x) { x.tabIndex = -1; });
    var t = $('[data-day="' + to + '"]', this); t.tabIndex = 0; t.focus();
  });
  form.addEventListener("change", function (e) {
    if (e.target.name === "slot") { b.slot = e.target.value; say("#time-said", ""); TT.showError($("#slots"), ""); changed("slot"); }
  });

  /* ============================================================
     Moving between steps
     ============================================================ */
  function sqftOk() { return !TT.problem($("#b-sqft")); }
  function reach() { return !sqftOk() ? 0 : b.date && b.slot ? 4 : 3; }
  function show(n, quiet) {
    var way = n > step ? "is-next" : "is-back";
    function swap() {
      step = n;
      STEPS.forEach(function (k, i) { $("#step-" + k).hidden = i !== n; });
      $("#step-count").textContent = "Step " + (n + 1) + " of 5: " + NAMES[n];
      $(".steps").style.setProperty("--at", n);
      $("[data-back]").hidden = n === 0;
      $$("[data-next-text]").forEach(function (x) { x.textContent = NEXT[n]; });
      $("#kept").hidden = $("#kept").hidden || !quiet;
      document.title = NAMES[n] + " | Book a clean | Tap & Tidy";
      draw(); save();
      if (!quiet) { window.scrollTo({ top: 0, behavior: "instant" }); $("h2", $("#step-" + STEPS[n])).focus({ preventScroll: true }); }
    }
    if (!quiet && document.startViewTransition && !TT.still.matches) { root.setAttribute("data-way", way); TT.quiet(document.startViewTransition(swap)); }
    else swap();
  }
  function go(n) {
    if (n === step || n < 0 || n > reach()) return;
    history.pushState({ step: n, from: step }, "", "#" + STEPS[n]);
    show(n);
  }
  function back() {
    if (history.state && history.state.from === step - 1) history.back();
    else { history.replaceState({ step: step - 1 }, "", "#" + STEPS[step - 1]); show(step - 1); }
  }
  window.addEventListener("popstate", function () {
    if (sent) { location.replace("index.html"); return; }
    var n = STEPS.indexOf(location.hash.slice(1)); n = Math.min(n < 0 ? 0 : n, reach());
    if (n !== step) show(n);
  });
  root.addEventListener("click", function (e) {
    var g = e.target.closest("[data-go]");
    if (g) {
      var n = +g.getAttribute("data-go");
      if (n > reach()) { if (step === 3 || n === 4 && step < 3) { if (step !== 3) go(3); say("#time-said", "Choose a day and an arrival time first."); } else TT.check($("#step-clean")); return; }
      go(n);
    }
    if (e.target.closest("[data-back]")) back();
    if (e.target.closest("#to-deep")) { s.service = "deep"; Object.assign(s, TT.clean(s)); changed("service"); $('input[name="service"][value="deep"]', form).focus(); }
    if (e.target.closest("[data-again]")) { leaving = true; TT.forget(); location.href = "book.html"; }
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (step === 0 && TT.check($("#step-clean"))) return;
    if (step === 3) {
      freshTime(); draw();
      if (!b.date) { if (!$("#time-said").textContent) say("#time-said", "Choose a day first."); ($('#cal-body [tabindex="0"]') || $('[data-month="1"]')).focus(); return; }
      if (!b.slot) { TT.showError($("#slots"), "Choose an arrival time."); $("input:not(:disabled)", $("#slots")).focus(); return; }
      TT.showError($("#slots"), "");
    }
    if (step < 4) go(step + 1); else submit();
  });

  /* ============================================================
     Details
     ============================================================ */
  form.noValidate = true;
  TT.watch(form);
  $("#b-sqft").addEventListener("change", function () {
    var v = this.value.replace(/[,\s]/g, "");
    if (!TT.problem(this)) { s.sqft = v ? +v : ""; changed("sqft"); }
  });
  $("#b-postal").addEventListener("input", function () {
    var a = TT.area(this.value), out = $("#city-said");
    var words = a.state === "yes" ? a.city + ", Ontario. We clean here." : a.state === "maybe" ? "We cover part of this area. We\u2019ll confirm it with your final price." : "";
    out.setAttribute("data-state", a.state); if (out.textContent !== words) out.textContent = words;
    $("#town").hidden = a.state !== "maybe";
  });
  $$('input[name="pets"]', form).forEach(function (i) { i.addEventListener("change", function () { $("#pet-kind").hidden = i.value !== "Yes"; }); });

  /* Details are never saved on the device, so leaving by accident would lose them. The browser asks first. */
  var leaving = false;
  function guard(e) { if (!sent && !leaving && ["b-name", "b-email", "b-phone", "b-street", "b-notes"].some(val)) { e.preventDefault(); e.returnValue = ""; } }
  form.addEventListener("input", function () { window.addEventListener("beforeunload", guard); }, { once: true });
  document.addEventListener("click", function (e) { if (e.target.closest('a[href^="mailto:"], a[href^="tel:"]')) { leaving = true; setTimeout(function () { leaving = false; }, 1500); } });

  function val(id) { var e = $("#" + id); return e && !e.closest("[data-if][hidden]") && !e.closest(".field[hidden]") ? (e.type === "checkbox" ? (e.checked ? e.value : "") : e.value.trim()) : ""; }
  function pick(name) { var e = $('input[name="' + name + '"]:checked', form); return e ? e.value : ""; }
  function newRef() { var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = "TT-", n = new Uint32Array(6); (window.crypto || { getRandomValues: function (x) { for (var i = 0; i < 6; i++) x[i] = Math.random() * 1e9; } }).getRandomValues(n); for (var i = 0; i < 6; i++) r += a[n[i] % a.length]; return r; }
  function city() { var a = TT.area(val("b-postal")); return a.city || val("b-town"); }

  /* Everything the business needs, in the order it is needed */
  function request() {
    var q = quote(), hol = b.date && time.holiday(b.date), d = {};
    if (!b.ref) { b.ref = newRef(); save(); }
    var ask = s.addons.filter(function (id) { return P.ADDONS.some(function (a) { return a.id === id && a.price === null; }); }).map(function (id) { return P.ADDONS.filter(function (a) { return a.id === id; })[0].name; });
    d["Reference"] = b.ref;
    d["Clean"] = cleanWords();
    d["When"] = whenWords() + (s.speed === "sameday" ? " (today)" : s.speed === "nextday" ? " (tomorrow)" : "") + (hol ? " (" + hol.name + ", prepaid)" : "") + (time.afterHours(b.slot) ? " (after-hours)" : "");
    d["Estimate before HST"] = P.text(q);
    if (P.RATES.SHOW_HST_TOTAL) d["Estimate with HST"] = P.range(q.low + q.hst.low, q.high + q.hst.high, q.custom);
    d["Price details"] = q.lines.map(function (l) { return l.label + ": " + P.range(l.low, l.high, q.custom && l.key === "home"); }).join("; ");
    if (q.unpriced.length) d["Still to price"] = q.unpriced.join(", ");
    if (q.later) d["Later visits"] = laterWords(q);
    d["Home"] = homeWords() + (pick("home") ? ", " + low(pick("home")) : "");
    d["Rooms"] = roomWords();
    d["Extras"] = extraWords() || "None"; if (ask.length) d["Extras to price"] = ask.join(", ");
    d["Cleaners"] = teamWords(q);
    d["Pets"] = pick("pets") + (pick("pets") === "Yes" && val("b-pets") ? ": " + val("b-pets") : "");
    d["Photos"] = val("b-photos") || "No";
    if (val("b-notes")) d["Notes"] = val("b-notes");
    d["Name"] = val("b-name"); d["email"] = val("b-email"); d["Phone"] = val("b-phone"); d["Contact by"] = pick("contact");
    d["Address"] = [val("b-street"), val("b-unit") ? "unit " + val("b-unit") : "", city(), "Ontario", val("b-postal").toUpperCase()].filter(Boolean).join(", ");
    d["Way in"] = pick("entry") || "Not chosen yet";
    d["Agreed to"] = "Booking policy, terms, and privacy policy, " + time.today() + " " + time.clock(("0" + Math.floor(time.now().mins / 60)).slice(-2) + ":" + ("0" + time.now().mins % 60).slice(-2));
    if (TT.FLAGS.offers) d["Offers"] = val("b-offers") || "No";
    return d;
  }
  /* Notes go last, so a long note can't push the address out of an email link */
  function asText(d) { return Object.keys(d).filter(function (k) { return k.charAt(0) !== "_" && k !== "Notes"; }).concat(d.Notes ? ["Notes"] : []).map(function (k) { return (k === "email" ? "Email" : k) + ": " + d[k]; }).join("\n"); }
  function copy(btn, words) {
    var t = $("span", btn), was = t.getAttribute("data-was") || t.textContent; t.setAttribute("data-was", was);
    function tell(ok) { t.textContent = ok ? "Copied" : "Copying is blocked. Use email."; setTimeout(function () { t.textContent = was; }, 2500); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(words).then(function () { tell(true); }, function () { tell(false); }); else tell(false);
  }

  /* ---------- Sending ---------- */
  function busy(on) {
    sending = on;
    $$('button[type="submit"]', root).forEach(function (x) { x.setAttribute("aria-disabled", String(on)); $("[data-next-text]", x).textContent = on ? "Sending\u2026" : NEXT[step]; });
  }
  function submit() {
    if (sending || sent) return;
    var fail = $("#send-fail"); fail.hidden = true;
    var before = P.text(quote());
    if (!freshTime() || !b.date || !b.slot) {
      draw(); save();
      if (!b.slot) { go2time(); return; }
      if (P.text(quote()) !== before) { say("#details-said", "It\u2019s a new day, so your price changed to " + P.text(quote()) + ". Check it, then send your request."); $("#details-said").focus(); return; }
    }
    var n = TT.check($("#step-details"));
    say("#details-said", n ? (n === 1 ? "One answer needs fixing." : n + " answers need fixing.") : "");
    if (n) return;
    var d = request();
    busy(true);
    /* A filled trap or an instant answer means a robot, so nothing is sent and the page says so */
    var robot = !!$('[name="_honey"]', form).value || Date.now() - born < 3000;
    (robot ? Promise.resolve(false) : photos(d).then(function () {
      return TT.send(Object.assign({}, d, { _subject: (s.speed === "sameday" ? "TODAY: " : s.speed === "nextday" ? "TOMORROW: " : "") + "Booking request " + d.Reference + ": " + P.SERVICES[s.service].name + ", " + city() + ", " + time.short(b.date) + ", " + time.clock(b.slot), _template: "table", _replyto: d.email }));
    })).then(function (ok) {
      busy(false);
      if (ok) done(d); else failed(d);
    });
  }
  function go2time() { history.replaceState({ step: 3 }, "", "#time"); var words = $("#time-said").textContent; show(3); say("#time-said", words || "Choose a day and an arrival time."); }
  function failed(d) {
    var fail = $("#send-fail");
    fail.hidden = false;
    $("#fail-why").textContent = navigator.onLine === false ? "You\u2019re offline right now." : "Something between this page and our inbox didn\u2019t answer.";
    $("#fail-mail").href = TT.mailto("Booking request " + d.Reference, asText(d));
    $("#fail-copy").onclick = function () { copy(this, asText(d)); };
    fail.focus(); TT.tally("booking failed");
  }
  function done(d) {
    sent = true; TT.forget();
    root.classList.add("is-sent"); $(".book-grid").hidden = true; $(".book-head").hidden = true; $(".book-bar").hidden = true;
    var box = $("#booked"), by = d["Contact by"];
    $("[data-ref]", box).textContent = d.Reference;
    $("[data-when]", box).textContent = whenWords(); $("[data-total]", box).textContent = d["Estimate before HST"] + (TT.plusWords(quote()) ? ", plus " + TT.plusWords(quote()) : "") + (firstOnly(quote()) ? ", for your first visit" : "");
    $("[data-soon]", box).hidden = s.speed === "scheduled";
    $("[data-mail]", box).textContent = d.email;
    $("[data-by]", box).textContent = by === "Text" ? "by text, to " + d.Phone : by === "Phone call" ? "by phone, at " + d.Phone : "by email";
    $("#done-photos").href = TT.mailto("Photos for " + d.Reference, "Hi, here are photos for booking request " + d.Reference + ".\n\n(Attach your photos here.)");
    $("#done-copy").onclick = function () { copy(this, asText(d)); };
    if (TT.FLAGS.stripe) $("#done-pay").href = C.STRIPE.PAYMENT_LINK + (C.STRIPE.PAYMENT_LINK.indexOf("?") > -1 ? "&" : "?") + "client_reference_id=" + encodeURIComponent(d.Reference) + "&prefilled_email=" + encodeURIComponent(d.email);
    box.hidden = false; history.replaceState({ step: 4 }, "", "#sent"); document.title = "Request sent | Tap & Tidy";
    window.scrollTo({ top: 0, behavior: "instant" }); $("h1", box).focus({ preventScroll: true }); TT.tally("booking sent");
  }

  /* ---------- Photo uploads, once config.js has a place to send them ---------- */
  function photos(d) {
    var i = $("#b-files");
    if (!TT.FLAGS.upload || !i || !i.files.length) return Promise.resolve();
    var data = new FormData(); data.append("reference", d.Reference);
    Array.prototype.forEach.call(i.files, function (f) { data.append("photos", f, f.name); });
    return fetch(C.PHOTO_UPLOAD.ENDPOINT, { method: "POST", body: data }).then(function (r) { return r.ok; }, function () { return false; })
      .then(function (ok) { d.Photos = ok ? i.files.length + " uploaded with reference " + d.Reference : "Upload failed. Ask the customer to email them."; });
  }
  if (TT.FLAGS.upload) $("#b-files").addEventListener("change", function () {
    var n = C.PHOTO_UPLOAD.MAX_FILES || 8, mb = C.PHOTO_UPLOAD.MAX_MB || 10, big = Array.prototype.some.call(this.files, function (f) { return f.size > mb * 1048576; });
    var words = this.files.length > n ? "Choose up to " + n + " photos." : big ? "Each photo can be up to " + mb + " MB." : "";
    if (words) this.value = "";
    TT.showError(this, words);
  });

  /* ---------- The estimate as a sheet on phones ---------- */
  var sheet = $("#sheet");
  $("#open-sheet").addEventListener("click", function () {
    $(".sheet-in", sheet).innerHTML = $(".receipt-in").innerHTML;
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
  });
  sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close ? sheet.close() : sheet.removeAttribute("open"); });

  /* ---------- Real availability, once config.js has a calendar feed ---------- */
  if (C.GOOGLE_CALENDAR && C.GOOGLE_CALENDAR.ENABLED && C.GOOGLE_CALENDAR.FEED_URL) {
    fetch(C.GOOGLE_CALENDAR.FEED_URL).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) {
      (j.blockedDates || []).forEach(function (d) { if (time.blocked.dates.indexOf(d) < 0) time.blocked.dates.push(d); });
      Object.keys(j.blockedSlots || {}).forEach(function (d) { time.blocked.slots[d] = (time.blocked.slots[d] || []).concat(j.blockedSlots[d]); });
      TT.FLAGS.calendar = true; TT.FLAGS.nocalendar = false; TT.flags(root); freshTime(); draw();
    }).catch(function () { /* the page still works, and times are confirmed with the final price */ });
  }

  /* ============================================================
     Start
     ============================================================ */
  if (old.skip && typeof old.skip === "object") Object.keys(old.skip).forEach(function (k) { if (Array.isArray(old.skip[k])) b.skip[k] = old.skip[k].filter(function (x) { return typeof x === "string"; }); });
  if (/^TT-[A-Z0-9]{6}$/.test(old.ref)) b.ref = old.ref;
  tidySkips();
  $("#b-sqft").value = s.sqft;
  if (old.fsa) { $("#b-postal").value = old.fsa + " "; $("#b-postal").dispatchEvent(new Event("input")); }
  /* A saved time is used only if it is still open, and if the link doesn't ask for a different day */
  if (/^\d{4}-\d\d-\d\d$/.test(old.date) && (!TT.link.speed || TT.link.speed === (time.dayOpen(old.date) ? time.tier(old.date) : ""))) {
    b.date = old.date; b.slot = (C.SLOTS || []).indexOf(old.slot) > -1 ? old.slot : ""; freshTime();
  } else useSpeed(s.speed);
  if (b.date) s.speed = time.tier(b.date);
  view.room = "kitchen";

  var want = STEPS.indexOf(location.hash.slice(1)), at = want > -1 ? want : TT.link.bed !== undefined ? 1 : !linked && old.step ? +old.step || 0 : 0;
  at = Math.max(0, Math.min(at, reach(), 4));
  history.replaceState({ step: at }, "", location.pathname + location.search + "#" + STEPS[at]);
  $("#kept").hidden = !(at > 0 && !linked) && !(old.step > 0 && !linked);
  step = at; show(at, true);
  root.classList.add("is-ready");
  setInterval(function () { if (!sent && !sending && !document.hidden) { var t = s.speed, d = b.date, k = b.slot; freshTime(); if (t !== s.speed || d !== b.date || k !== b.slot) { draw(); save(); } } }, 60000);
})();
