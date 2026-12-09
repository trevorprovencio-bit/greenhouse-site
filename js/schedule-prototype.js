/* Greenhouse booking prototype. Everything here is sample data running in the browser:
   no server, no payments, no messages. Bookings, blocked time and edited hours are kept in localStorage
   so the customer side and the artist calendar show the same thing.
   Real: the stylists' names and photos, and Dre's services and prices (from hair.html).
   Sample: every other service, all durations, all working hours, the deposit amount, and the existing appointments. */
(function(){
  "use strict";

  var DEPOSIT = 50;            /* sample amount */
  var LEAD_MINS = 120;         /* can't book closer than this to now */
  var DAYS_AHEAD = 14;
  var STORE = "gh-booking-prototype-v1";
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var DOW_LONG = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  var ARTISTS = {
    dre:      {name:"Dre Donoghue", short:"Dre", role:"Founder · stylist · educator", img:"images/booking/dre.jpg", pos:"50% 22%"},
    caitlin:  {name:"Caitlin Cimino", short:"Caitlin", role:"Curl specialist", img:"images/booking/caitlin.jpg", pos:"50% 30%"},
    sam:      {name:"Sam Calderon Colon", short:"Sam", role:"Stylist & colorist", img:"images/booking/sam.jpg", pos:"50% 30%"},
    marykate: {name:"Mary-Kate Hawn", short:"Mary-Kate", role:"Stylist & colorist"},
    valerie:  {name:"Valerie Esperanza", short:"Valerie", role:"Stylist & colorist"}
  };
  var ORDER = ["dre","caitlin","sam","marykate","valerie"];

  var COLOR = [
    {id:"gloss", name:"Gloss and tone", desc:"Refresh shine and tone between color visits.", price:"from $70", mins:60, sample:true},
    {id:"partial", name:"Partial highlights", desc:"Brightness around the face and part.", price:"from $160", mins:120, sample:true},
    {id:"allover", name:"All-over color", desc:"Root to ends, single process.", price:"from $120", mins:90, sample:true},
    {id:"cut", name:"Haircut", desc:"Shape, layers or a trim.", price:"from $80", mins:60, sample:true}
  ];
  var SERVICES = {
    dre: [
      {id:"transformative", name:"Transformative cut", desc:"New clients, or a big change: shags, length shifts, debulking.", price:"from $175", mins:90},
      {id:"classic", name:"Classic cut", desc:"Existing clients keeping their shape.", price:"from $150", mins:60},
      {id:"blowdry", name:"Add on shampoo & blowdry", desc:"For new and existing clients.", price:"$60", mins:30}
    ],
    caitlin: [
      {id:"curlcut", name:"Curl cut", desc:"Cut dry, curl by curl, then washed and styled.", price:"from $120", mins:90, sample:true},
      {id:"curlcare", name:"Curl care and style", desc:"Wash, treatment and a styling lesson.", price:"from $85", mins:60, sample:true},
      {id:"curlconsult", name:"Curl consultation", desc:"Talk through your routine and goals.", price:"$30", mins:30, sample:true}
    ],
    sam: COLOR, marykate: COLOR, valerie: COLOR
  };
  /* Minutes from midnight, by day of week (0 = Sunday). Sample hours. */
  function week(days, open, close){ var h = {}; for (var d = 0; d < 7; d++) h[d] = days.indexOf(d) >= 0 ? [open, close] : null; return h; }
  var DEFAULT_HOURS = {
    dre: week([2,3,4,5,6], 660, 1020),
    caitlin: week([3,4,5,6], 600, 1080),
    sam: week([2,3,4,5], 600, 1080),
    marykate: week([2,4,5,6,0], 600, 1020),
    valerie: week([3,4,5,6,0], 660, 1080)
  };
  var CLIENTS = ["Maya R.","Jordan P.","Elena V.","Sasha T.","Priya N.","Hollis W.","Noor A.","Tessa B.","Camille D.","Wren K.","Imani S.","Lucía G.","Rowan F.","Ada M.","Bea L."];

  /* ---------- helpers ---------- */
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function pad(n){ return (n < 10 ? "0" : "") + n; }
  function ymd(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s){ var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n){ var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function today(){ var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function nowMins(){ var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function time(m){ var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return h + (mm ? ":" + pad(mm) : "") + ap; }
  function longDate(s){ var d = parse(s); return DOW_LONG[d.getDay()] + ", " + MON[d.getMonth()] + " " + d.getDate(); }
  function dur(m){ var h = Math.floor(m / 60), r = m % 60; return (h ? h + " hr" : "") + (h && r ? " " : "") + (r ? r + " min" : ""); }
  function rng(seed){ var h = 2166136261; for (var i = 0; i < seed.length; i++){ h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function(){ h += 0x6D2B79F5; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function toast(msg){ var t = $("sp-toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function(){ t.hidden = true; }, 2800); }
  function svc(artist, id){ return SERVICES[artist].filter(function(s){ return s.id === id; })[0]; }

  /* ---------- state ---------- */
  var state;
  function fresh(){ return {hours: JSON.parse(JSON.stringify(DEFAULT_HOURS)), bookings: [], blocks: [], cancelled: []}; }
  function load(){
    try { var s = JSON.parse(localStorage.getItem(STORE)); if (s && s.hours && s.bookings && s.blocks && s.cancelled) return s; } catch (e) {}
    return fresh();
  }
  function save(){ try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  /* Existing appointments, made up the same way every time for a given artist and day. */
  var sampleCache = {};
  function samples(artist, day){
    var key = artist + "|" + day; if (sampleCache[key]) return sampleCache[key];
    var hrs = DEFAULT_HOURS[artist][parse(day).getDay()], out = [];
    if (hrs){
      var r = rng(key), want = 1 + Math.floor(r() * 3), tries = 0;
      while (out.length < want && tries++ < 20){
        var list = SERVICES[artist], s = list[Math.floor(r() * list.length)];
        var steps = Math.floor((hrs[1] - hrs[0] - s.mins) / 30) + 1; if (steps < 1) continue;
        var start = hrs[0] + Math.floor(r() * steps) * 30;
        if (out.some(function(a){ return start < a.start + a.mins && a.start < start + s.mins; })) continue;
        out.push({id:"s:" + key + ":" + start, artist:artist, day:day, start:start, mins:s.mins, service:s.name, price:s.price,
          name:CLIENTS[Math.floor(r() * CLIENTS.length)], sample:true});
      }
    }
    return (sampleCache[key] = out);
  }
  function appts(artist, day){
    return samples(artist, day).filter(function(a){ return state.cancelled.indexOf(a.id) < 0; })
      .concat(state.bookings.filter(function(b){ return b.artist === artist && b.day === day; }))
      .sort(function(a, b){ return a.start - b.start; });
  }
  function blocked(artist, day, start){ return state.blocks.some(function(b){ return b.artist === artist && b.day === day && b.start === start; }); }
  function busy(artist, day){
    return appts(artist, day).map(function(a){ return [a.start, a.start + a.mins]; })
      .concat(state.blocks.filter(function(b){ return b.artist === artist && b.day === day; }).map(function(b){ return [b.start, b.start + 30]; }));
  }
  function slots(artist, day, mins){
    var hrs = state.hours[artist][parse(day).getDay()]; if (!hrs) return [];
    var taken = busy(artist, day), out = [], isToday = day === ymd(today()), earliest = nowMins() + LEAD_MINS;
    if (parse(day) < today()) return [];
    for (var t = hrs[0]; t + mins <= hrs[1]; t += 30){
      if (isToday && t < earliest) continue;
      if (taken.some(function(b){ return t < b[1] && b[0] < t + mins; })) continue;
      out.push(t);
    }
    return out;
  }
  function nextOpen(artist){
    var shortest = Math.min.apply(null, SERVICES[artist].map(function(s){ return s.mins; }));
    for (var i = 0; i < DAYS_AHEAD; i++){ var d = ymd(addDays(today(), i)), s = slots(artist, d, shortest); if (s.length) return {day:d, start:s[0]}; }
    return null;
  }

  /* ---------- customer flow ---------- */
  var STEPS = ["Stylist","Service","Time","Your details","Deposit","Confirmed"];
  var pick = {step:0};

  function photo(a){
    return a.img ? '<img class="ph" src="'+esc(a.img)+'" alt="" loading="lazy" style="object-position:'+esc(a.pos || "50% 30%")+'">'
                 : '<span class="ph mono" aria-hidden="true">'+esc(a.name[0])+'</span>';
  }
  function stepper(){
    return '<ol class="sp-steps">' + STEPS.map(function(s, i){
      return '<li'+(i === pick.step ? ' aria-current="step"' : '')+(i < pick.step ? ' class="done"' : '')+'><span class="n" aria-hidden="true">'+(i < pick.step ? "✓" : i + 1)+'</span>'+esc(s)+'</li>';
    }).join("") + '</ol>';
  }
  function summary(){
    var rows = [];
    if (pick.artist) rows.push(["Stylist", ARTISTS[pick.artist].name]);
    if (pick.service){ var s = svc(pick.artist, pick.service); rows.push(["Service", s.name], ["Length", dur(s.mins)], ["Price", s.price]); }
    if (pick.day != null && pick.start != null) rows.push(["When", longDate(pick.day) + " at " + time(pick.start)]);
    if (pick.step >= 4) rows.push(["Deposit", "$" + DEPOSIT + (pick.step === 5 ? " paid" : " due now")]);
    return '<aside class="sp-summary" aria-label="Your appointment"><h2>Your appointment</h2>' +
      (rows.length ? '<dl>' + rows.map(function(r){ return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'; }).join("") + '</dl>'
                   : '<p class="empty">Pick a stylist to start.</p>') +
      '<p class="sp-small" style="color:#fff;opacity:.8">15 Zillicoa St · Montford · Asheville</p></aside>';
  }
  function back(label){ return '<button class="sp-back" type="button" data-act="back">← '+esc(label)+'</button>'; }

  var views = [
    function(){ /* stylist */
      return '<h1>Book hair at Greenhouse</h1><p class="lead">Pick your stylist. You’ll see their real open times and book in a few taps.</p>' +
        '<div class="sp-people">' + ORDER.map(function(k){
          var a = ARTISTS[k], n = nextOpen(k);
          return '<button type="button" class="sp-person" data-act="artist" data-id="'+k+'">'+photo(a)+
            '<span class="name">'+esc(a.name)+'</span><span class="role">'+esc(a.role)+'</span>'+
            '<span class="next">'+(n ? "Next open: " + esc(DOW[parse(n.day).getDay()] + " " + MON[parse(n.day).getMonth()] + " " + parse(n.day).getDate() + ", " + time(n.start)) : "No openings in the next two weeks")+'</span></button>';
        }).join("") + '</div>' +
        '<p class="sp-small">Tattoos would keep the request form in this version, since most need a conversation and a quote first.</p>';
    },
    function(){ /* service */
      var a = ARTISTS[pick.artist], anySample = SERVICES[pick.artist].some(function(s){ return s.sample; });
      return back("Stylists") + '<h1>What would you like with '+esc(a.short)+'?</h1>' +
        '<div class="sp-list">' + SERVICES[pick.artist].map(function(s){
          return '<button type="button" class="sp-svc" data-act="service" data-id="'+s.id+'"><span class="t">'+esc(s.name)+'</span>'+
            '<span class="d">'+esc(s.desc)+'</span><span class="p">'+esc(s.price)+'<small>'+esc(dur(s.mins))+'</small></span></button>';
        }).join("") + '</div>' +
        '<p class="sp-small">'+(anySample ? "These services and prices are placeholders. " : "Services and prices are from the hair page. ")+'Appointment lengths are placeholders. Each stylist would set their own menu.</p>';
    },
    function(){ /* time */
      var s = svc(pick.artist, pick.service), a = ARTISTS[pick.artist];
      var days = []; for (var i = 0; i < DAYS_AHEAD; i++){ var d = ymd(addDays(today(), i)); days.push({day:d, open:slots(pick.artist, d, s.mins), works:!!state.hours[pick.artist][parse(d).getDay()]}); }
      if (pick.viewDay == null || !days.some(function(d){ return d.day === pick.viewDay && d.open.length; })){
        var first = days.filter(function(d){ return d.open.length; })[0]; pick.viewDay = first ? first.day : null;
      }
      var cur = days.filter(function(d){ return d.day === pick.viewDay; })[0];
      var am = cur ? cur.open.filter(function(t){ return t < 720; }) : [], pm = cur ? cur.open.filter(function(t){ return t >= 720; }) : [];
      function group(label, list){ return list.length ? '<div class="sp-slotgroup"><span class="sp-label">'+label+'</span><div class="sp-slots">'+
        list.map(function(t){ return '<button type="button" class="sp-slot" data-act="slot" data-start="'+t+'">'+time(t)+'</button>'; }).join("")+'</div></div>' : ""; }
      return back("Services") + '<h1>Pick a time with '+esc(a.short)+'</h1>' +
        '<div class="sp-days" role="group" aria-label="Day">' + days.map(function(d){
          var dt = parse(d.day);
          return '<button type="button" class="sp-day" data-act="day" data-day="'+d.day+'" aria-pressed="'+(d.day === pick.viewDay)+'"'+(d.open.length ? "" : " disabled")+'>'+
            '<span class="dow">'+DOW[dt.getDay()]+'</span><span class="num">'+dt.getDate()+'</span><span class="open">'+(d.open.length ? d.open.length + " open" : d.works ? "Full" : "Off")+'</span></button>';
        }).join("") + '</div>' +
        (cur ? '<h2>'+esc(longDate(cur.day))+'</h2>' + group("Morning", am) + group("Afternoon", pm)
             : '<p class="lead">'+esc(a.short)+' has no openings in the next two weeks. Try another stylist, or text the shop at (828) 606-9873.</p>') +
        '<p class="sp-small">Only times long enough for a '+esc(dur(s.mins))+' appointment are shown.</p>';
    },
    function(){ /* details */
      var c = pick.client || {};
      return back("Times") + '<h1>Your details</h1><p class="lead">So '+esc(ARTISTS[pick.artist].short)+' knows who’s coming, and where to send the confirmation.</p>' +
        '<form class="sp-form" id="sp-details" novalidate>' +
        '<div class="sp-field"><label for="sp-name">Your name</label><input id="sp-name" type="text" autocomplete="name" value="'+esc(c.name)+'"></div>' +
        '<div class="sp-field"><label for="sp-phone">Mobile number</label><input id="sp-phone" type="tel" autocomplete="tel" value="'+esc(c.phone)+'"></div>' +
        '<div class="sp-field full"><label for="sp-email">Email</label><input id="sp-email" type="email" autocomplete="email" value="'+esc(c.email)+'"></div>' +
        '<div class="sp-field full"><label for="sp-notes">Anything '+esc(ARTISTS[pick.artist].short)+' should know? (optional)</label><textarea id="sp-notes">'+esc(c.notes)+'</textarea></div>' +
        '<p class="sp-err sp-field full" id="sp-err" role="alert" hidden></p>' +
        '<div class="sp-field full sp-row"><button class="sp-btn" type="submit">Continue to deposit</button></div></form>';
    },
    function(){ /* deposit */
      return back("Your details") + '<h1>Hold your spot</h1>' +
        '<p class="lead">A $'+DEPOSIT+' deposit holds the appointment and comes off the price on the day. Cancel at least 24 hours ahead to get it back.</p>' +
        '<div class="sp-pay"><span class="sp-label">Card payment goes here</span>' +
        '<p>In the real version, a secure card form from the payment provider appears in this box. Card details go straight to them and never touch the Greenhouse site.</p>' +
        '<p class="sp-small">The $'+DEPOSIT+' amount and the 24-hour rule are placeholders for hair. Nothing is charged in this prototype.</p></div>' +
        '<div class="sp-row"><button class="sp-btn" type="button" data-act="pay">Pretend to pay $'+DEPOSIT+'</button></div>';
    },
    function(){ /* confirmed */
      var b = pick.booked, a = ARTISTS[b.artist];
      return '<h1>You’re booked with '+esc(a.short)+'</h1>' +
        '<p class="lead">'+esc(longDate(b.day))+' at '+esc(time(b.start))+', '+esc(b.service)+'. In the real version a confirmation would go to '+esc(b.email)+' and '+esc(b.phone)+'.</p>' +
        '<ol class="sp-next"><li><span class="n" aria-hidden="true">1</span><h3>Confirmation</h3><p>A text and an email with the time, the address and a link to change or cancel.</p></li>' +
        '<li><span class="n" aria-hidden="true">2</span><h3>Reminder</h3><p>A text the day before.</p></li>' +
        '<li><span class="n" aria-hidden="true">3</span><h3>On the day</h3><p>The deposit comes off the price. The rest is paid at the shop.</p></li></ol>' +
        '<div class="sp-row"><button class="sp-btn" type="button" data-act="see">See it on '+esc(a.short)+'’s calendar</button><button class="sp-btn out" type="button" data-act="again">Book another</button></div>';
    }
  ];

  function renderBook(focus){
    $("sp-book").innerHTML = '<div class="sp-flow"><div>' + stepper() + '<div class="sp-stage">' + views[pick.step]() + '</div></div>' + summary() + '</div>';
    if (focus){ var h = $("sp-book").querySelector("h1"); if (h){ h.setAttribute("tabindex", "-1"); h.focus({preventScroll:true}); } window.scrollTo(0, 0); }
  }
  function go(step){ pick.step = step; renderBook(true); }

  function onBookClick(e){
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.dataset.act;
    if (act === "artist"){ pick = {step:1, artist:b.dataset.id}; renderBook(true); }
    else if (act === "service"){ pick.service = b.dataset.id; pick.day = pick.start = pick.viewDay = null; go(2); }
    else if (act === "day"){ pick.viewDay = b.dataset.day; renderBook(false); var d = $("sp-book").querySelector('.sp-day[aria-pressed="true"]'); if (d) d.focus(); }
    else if (act === "slot"){ pick.day = pick.viewDay; pick.start = +b.dataset.start; go(3); }
    else if (act === "back"){ if (pick.step === 3){ pick.day = pick.start = null; } go(pick.step - 1); }
    else if (act === "pay"){ confirmBooking(); }
    else if (act === "again"){ pick = {step:0}; renderBook(true); }
    else if (act === "see"){ cal.artist = pick.booked.artist; cal.week = monday(parse(pick.booked.day)); cal.selected = pick.booked.id; showView("cal"); }
  }
  function onDetails(e){
    if (e.target.id !== "sp-details") return;
    e.preventDefault();
    var c = {name:$("sp-name").value.trim(), phone:$("sp-phone").value.trim(), email:$("sp-email").value.trim(), notes:$("sp-notes").value.trim()};
    var missing = [];
    if (!c.name) missing.push("your name");
    if (c.phone.replace(/\D/g, "").length < 10) missing.push("a mobile number");
    if (!/^\S+@\S+\.\S+$/.test(c.email)) missing.push("an email address");
    pick.client = c;
    if (missing.length){ var err = $("sp-err"); err.textContent = "Add " + missing.join(", ").replace(/, ([^,]*)$/, " and $1") + " to continue."; err.hidden = false; return; }
    go(4);
  }
  function confirmBooking(){
    var s = svc(pick.artist, pick.service);
    if (slots(pick.artist, pick.day, s.mins).indexOf(pick.start) < 0){ toast("That time was just taken. Pick another."); pick.day = pick.start = null; go(2); return; }
    var b = {id:"b:" + Date.now(), artist:pick.artist, day:pick.day, start:pick.start, mins:s.mins, service:s.name, price:s.price,
      name:pick.client.name, phone:pick.client.phone, email:pick.client.email, notes:pick.client.notes, deposit:DEPOSIT};
    state.bookings.push(b); save();
    pick.booked = b; go(5);
  }

  /* ---------- artist calendar ---------- */
  function monday(d){ return addDays(d, -((d.getDay() + 6) % 7)); }
  var cal = {artist:"dre", week:monday(today()), selected:null};
  var GRID_START = 540, GRID_END = 1140, ROW = 26; /* 9am to 7pm */

  function find(id){
    var b = state.bookings.filter(function(x){ return x.id === id; })[0]; if (b) return b;
    for (var i = 0; i < 7; i++){ var day = ymd(addDays(cal.week, i)); var s = samples(cal.artist, day).filter(function(x){ return x.id === id; })[0]; if (s) return s; }
    return null;
  }
  function timeOptions(sel){ var o = ""; for (var t = 420; t <= 1260; t += 30) o += '<option value="'+t+'"'+(t === sel ? " selected" : "")+'>'+time(t)+'</option>'; return o; }

  function renderCal(){
    var a = ARTISTS[cal.artist], tdy = ymd(today()), days = [];
    for (var i = 0; i < 7; i++) days.push(ymd(addDays(cal.week, i)));
    var end = addDays(cal.week, 6);
    var range = MON[cal.week.getMonth()] + " " + cal.week.getDate() + " – " + (end.getMonth() !== cal.week.getMonth() ? MON[end.getMonth()] + " " : "") + end.getDate();

    var times = ""; for (var t = GRID_START; t <= GRID_END; t += 60) times += '<span style="top:'+((t - GRID_START) / 30 * ROW)+'px">'+time(t)+'</span>';
    var grid = '<div class="hd corner"></div>' + days.map(function(d){ var dt = parse(d);
      return '<div class="hd'+(d === tdy ? " today" : "")+'">'+DOW[dt.getDay()]+'<b>'+dt.getDate()+'</b></div>'; }).join("") +
      '<div class="sp-times" aria-hidden="true">'+times+'</div>' +
      days.map(function(d){
        var hrs = state.hours[cal.artist][parse(d).getDay()], col = "";
        for (var t = GRID_START; t < GRID_END; t += 30){
          var off = !hrs || t < hrs[0] || t >= hrs[1], blk = !off && blocked(cal.artist, d, t);
          col += '<button type="button" class="sp-cell'+(off ? " off" : "")+(blk ? " blocked" : "")+'" data-act="cell" data-day="'+d+'" data-start="'+t+'"'+
            (off ? ' disabled aria-hidden="true" tabindex="-1"' : ' aria-label="'+(blk ? "Unblock " : "Block ")+esc(longDate(d))+" "+time(t)+'"')+'></button>';
        }
        col += appts(cal.artist, d).map(function(p){
          var top = (p.start - GRID_START) / 30 * ROW, h = p.mins / 30 * ROW - 2;
          return '<button type="button" class="sp-appt'+(p.sample ? "" : " new")+'" data-act="appt" data-id="'+esc(p.id)+'" aria-pressed="'+(cal.selected === p.id)+'" style="top:'+(top + 1)+'px;height:'+h+'px">'+
            '<b>'+esc(time(p.start))+' '+esc(p.name)+'</b>'+esc(p.service)+'</button>';
        }).join("");
        return '<div class="sp-col">'+col+'</div>';
      }).join("");

    var sel = cal.selected && find(cal.selected), detail;
    if (sel){
      detail = '<div class="sp-panel"><h3>'+esc(sel.name)+'</h3><dl>' +
        [["When", longDate(sel.day) + ", " + time(sel.start) + " to " + time(sel.start + sel.mins)], ["Service", sel.service], ["Price", sel.price],
         ["Deposit", sel.sample ? "Paid" : "$" + sel.deposit + " paid"], ["Phone", sel.sample ? "On file" : sel.phone], ["Email", sel.sample ? "On file" : sel.email], ["Notes", sel.notes || "None"]]
          .map(function(r){ return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'; }).join("") + '</dl>' +
        '<div class="sp-row"><button class="sp-btn out" type="button" data-act="cancel" data-id="'+esc(sel.id)+'">Cancel appointment</button></div>' +
        (sel.sample ? '<p class="sp-small">A made-up appointment, to show a working week.</p>' : '<p class="sp-small">Booked through this prototype.</p>') + '</div>';
    } else {
      detail = '<div class="sp-panel"><h3>Appointment</h3><p class="sp-small">Select an appointment to see the client and service. Click an open half hour to block it off, and click it again to open it back up.</p></div>';
    }

    var hours = ""; [1,2,3,4,5,6,0].forEach(function(d){
      var h = state.hours[cal.artist][d];
      hours += '<label><input type="checkbox" data-act="open" data-dow="'+d+'"'+(h ? " checked" : "")+'> '+DOW[d]+'</label>' +
        (h ? '<select aria-label="'+DOW_LONG[d]+' start" data-act="hstart" data-dow="'+d+'">'+timeOptions(h[0])+'</select><select aria-label="'+DOW_LONG[d]+' end" data-act="hend" data-dow="'+d+'">'+timeOptions(h[1])+'</select>'
           : '<span class="closed">Off</span>');
    });

    var upcoming = []; for (var j = 0; j < DAYS_AHEAD && upcoming.length < 5; j++){ var dd = ymd(addDays(today(), j));
      appts(cal.artist, dd).forEach(function(p){ if (upcoming.length < 5 && (j > 0 || p.start >= nowMins())) upcoming.push(p); }); }

    $("sp-cal").innerHTML =
      '<div class="sp-calhead"><div class="who"><label class="sp-label" for="sp-who">Signed in as</label><select id="sp-who">' +
        ORDER.map(function(k){ return '<option value="'+k+'"'+(k === cal.artist ? " selected" : "")+'>'+esc(ARTISTS[k].name)+'</option>'; }).join("") + '</select></div>' +
        '<div class="sp-weeknav"><button type="button" class="sp-icon" data-act="prev" aria-label="Previous week">←</button><span class="range" aria-live="polite">'+esc(range)+'</span>' +
        '<button type="button" class="sp-icon" data-act="next" aria-label="Next week">→</button><button type="button" class="sp-btn out" data-act="thisweek">This week</button></div></div>' +
      '<div class="sp-callayout"><div><h1 style="margin-bottom:20px">'+esc(a.short)+'’s week</h1><div class="sp-gridwrap" tabindex="0" role="region" aria-label="Week calendar"><div class="sp-grid">'+grid+'</div></div>' +
        '<p class="sp-key"><span><i style="background:#1C4A46"></i>Appointment</span><span><i style="background:#7FCB2B"></i>Booked in this prototype</span><span><i style="background:#ECCCC4"></i>Blocked off</span><span><i style="background:#ececec"></i>Outside working hours</span></p></div>' +
      '<div class="sp-side">' + detail +
        '<div class="sp-panel"><h3>Working hours</h3><div class="sp-hours">'+hours+'</div><p class="sp-small">Placeholder hours. Changes show up in the customer booking times straight away.</p></div>' +
        '<div class="sp-panel"><h3>Coming up</h3>' + (upcoming.length ? '<ul class="sp-upcoming">' + upcoming.map(function(p){
          return '<li><b>'+esc(DOW[parse(p.day).getDay()]+" "+time(p.start))+'</b> · '+esc(p.name)+' · '+esc(p.service)+'</li>'; }).join("") + '</ul>' : '<p class="sp-small">Nothing booked.</p>') + '</div>' +
      '</div></div>';
  }

  function onCalClick(e){
    var b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
    var act = b.dataset.act, refocus = null;
    if (act === "prev"){ cal.week = addDays(cal.week, -7); cal.selected = null; refocus = '[data-act="prev"]'; }
    else if (act === "next"){ cal.week = addDays(cal.week, 7); cal.selected = null; refocus = '[data-act="next"]'; }
    else if (act === "thisweek"){ cal.week = monday(today()); cal.selected = null; refocus = '[data-act="thisweek"]'; }
    else if (act === "appt"){ cal.selected = cal.selected === b.dataset.id ? null : b.dataset.id; refocus = '[data-act="appt"][data-id="'+b.dataset.id.replace(/"/g, "")+'"]'; }
    else if (act === "cell"){
      var day = b.dataset.day, start = +b.dataset.start, i = -1;
      state.blocks.forEach(function(x, n){ if (x.artist === cal.artist && x.day === day && x.start === start) i = n; });
      if (i >= 0) state.blocks.splice(i, 1);
      else if (appts(cal.artist, day).some(function(p){ return start < p.start + p.mins && p.start < start + 30; })) return;
      else state.blocks.push({artist:cal.artist, day:day, start:start});
      save(); refocus = '[data-act="cell"][data-day="'+day+'"][data-start="'+start+'"]';
    }
    else if (act === "cancel"){
      var id = b.dataset.id;
      if (id.indexOf("s:") === 0) state.cancelled.push(id); else state.bookings = state.bookings.filter(function(x){ return x.id !== id; });
      cal.selected = null; save(); toast("Appointment cancelled. That time is open again.");
    }
    else return;
    renderCal();
    if (refocus){ var el = $("sp-cal").querySelector(refocus); if (el) el.focus({preventScroll:true}); }
  }
  function onCalChange(e){
    var t = e.target;
    if (t.id === "sp-who"){ cal.artist = t.value; cal.selected = null; renderCal(); $("sp-who").focus(); return; }
    var act = t.dataset.act, d = +t.dataset.dow, hrs = state.hours[cal.artist];
    if (act === "open") hrs[d] = t.checked ? (DEFAULT_HOURS[cal.artist][d] || [600, 1020]).slice() : null;
    else if (act === "hstart"){ hrs[d][0] = +t.value; if (hrs[d][1] <= hrs[d][0]) hrs[d][1] = Math.min(hrs[d][0] + 60, 1260); }
    else if (act === "hend"){ hrs[d][1] = +t.value; if (hrs[d][1] <= hrs[d][0]) hrs[d][0] = Math.max(hrs[d][1] - 60, 420); }
    else return;
    save(); renderCal();
    var el = $("sp-cal").querySelector('[data-act="'+act+'"][data-dow="'+d+'"]'); if (el) el.focus({preventScroll:true});
  }

  /* ---------- shell ---------- */
  function showView(v){
    document.querySelectorAll(".sp-tab").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.view === v); });
    $("sp-book").hidden = v !== "book"; $("sp-cal").hidden = v !== "cal";
    if (v === "cal") renderCal(); else renderBook(false);
    window.scrollTo(0, 0);
  }
  function init(){
    state = load();
    $("sp-book").addEventListener("click", onBookClick);
    $("sp-book").addEventListener("submit", onDetails);
    $("sp-cal").addEventListener("click", onCalClick);
    $("sp-cal").addEventListener("change", onCalChange);
    document.querySelectorAll(".sp-tab").forEach(function(b){ b.addEventListener("click", function(){ showView(b.dataset.view); }); });
    $("sp-reset").addEventListener("click", function(){
      state = fresh(); save(); pick = {step:0}; cal.selected = null; cal.week = monday(today());
      showView($("sp-cal").hidden ? "book" : "cal"); toast("Sample data reset.");
    });
    renderBook(false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
