/* Greenhouse booking prototype. Everything here is sample data running in the browser:
   no server, no payments, no messages. Bookings, blocked time and edited hours are kept in localStorage
   so the customer side and the artist calendar show the same thing.
   Real: the artists' names and photos, Dre's services and prices (from hair.html), and the $100 tattoo deposit.
   Sample: every other service, all durations, all working hours, the hair deposit, and the existing appointments. */
(function(){
  "use strict";

  var DEPOSITS = {hair:50, tattoo:100};   /* hair is a sample amount; tattoo is the shop's real deposit */
  /* Owner settings. Each can be changed in the Owner view. */
  var SETTINGS = {depHair:DEPOSITS.hair, depTattoo:DEPOSITS.tattoo, cancelHrs:24, leadMins:120, daysAhead:14, remindHrs:48, closures:[], paused:{}, pay:{},
    confirm:"Hi {name}, you’re booked with {artist} at Greenhouse: {service}, {day} at {time}. We’re at 15 Zillicoa St. Reply to this text if anything changes.",
    reminder:"Hi {name}, a reminder that you’re seeing {artist} at Greenhouse on {day} at {time}. Need to move it? Reply at least {cancel} hours ahead to keep your {deposit} deposit."};
  var STORE = "gh-booking-prototype-v4";
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var DOW_LONG = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  var ARTISTS = {
    dre:      {group:"hair", name:"Dre Donoghue", short:"Dre", role:"Founder · stylist · educator", img:"images/booking/dre.jpg", pos:"50% 22%"},
    caitlin:  {group:"hair", name:"Caitlin Cimino", short:"Caitlin", role:"Curl specialist", img:"images/booking/caitlin.jpg", pos:"50% 30%"},
    sam:      {group:"hair", name:"Sam Calderon Colon", short:"Sam", role:"Stylist & colorist", img:"images/booking/sam.jpg", pos:"50% 30%"},
    marykate: {group:"hair", name:"Mary-Kate Hawn", short:"Mary-Kate", role:"Stylist & colorist"},
    valerie:  {group:"hair", name:"Valerie Esperanza", short:"Valerie", role:"Stylist & colorist"},
    chuck:    {group:"tattoo", name:"Chuck Donoghue", short:"Chuck", role:"Founder & tattoo artist", img:"images/booking/chuck.jpg", pos:"50% 40%"},
    sky:      {group:"tattoo", name:"Bianca Sky Kreba", short:"Sky", role:"Tattoo artist", img:"images/booking/sky.jpg", pos:"50% 50%"},
    lauren:   {group:"tattoo", name:"Lauren Alexandra", short:"Lauren", role:"Tattoo artist", img:"images/booking/lauren.jpg", pos:"50% 50%"},
    floyd:    {group:"tattoo", name:"Floyd", short:"Floyd", role:"Tattoo artist", img:"images/booking/floyd.jpg", pos:"50% 50%"}
  };
  var HAIR = ["dre","caitlin","sam","marykate","valerie"], TATTOO = ["chuck","sky","lauren","floyd"];
  var ORDER = HAIR.concat(TATTOO);
  var GROUPS = [{key:"hair", label:"Hair · upstairs", list:HAIR}, {key:"tattoo", label:"Tattoo · downstairs", list:TATTOO}];

  var COLOR = [
    {id:"gloss", name:"Gloss and tone", desc:"Refresh shine and tone between color visits.", price:"from $70", mins:60, sample:true},
    {id:"partial", name:"Partial highlights", desc:"Brightness around the face and part.", price:"from $160", mins:120, sample:true},
    {id:"allover", name:"All-over color", desc:"Root to ends, single process.", price:"from $120", mins:90, sample:true},
    {id:"cut", name:"Haircut", desc:"Shape, layers or a trim.", price:"from $80", mins:60, sample:true}
  ];
  var TAT = [
    {id:"consult", name:"Consultation", desc:"Talk through the idea, placement and size. No tattooing.", price:"Free", mins:30, deposit:0, sample:true},
    {id:"small", name:"Flash or small piece", desc:"Something off the wall, or a simple design.", price:"Quoted by the artist", mins:60, sample:true},
    {id:"half", name:"Half-day session", desc:"A medium piece, or a few hours on a larger one.", price:"Quoted by the artist", mins:180, sample:true},
    {id:"full", name:"Full-day session", desc:"Large work: sleeves, back pieces, big color.", price:"Quoted by the artist", mins:360, sample:true}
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
    sam: COLOR, marykate: COLOR, valerie: COLOR,
    chuck: TAT, sky: TAT, lauren: TAT, floyd: TAT
  };
  /* Minutes from midnight, by day of week (0 = Sunday). Sample hours. */
  function week(days, open, close){ var h = {}; for (var d = 0; d < 7; d++) h[d] = days.indexOf(d) >= 0 ? [open, close] : null; return h; }
  var DEFAULT_HOURS = {
    dre: week([2,3,4,5,6], 660, 1020),
    caitlin: week([3,4,5,6], 600, 1080),
    sam: week([2,3,4,5], 600, 1080),
    marykate: week([2,4,5,6,0], 600, 1020),
    valerie: week([3,4,5,6,0], 660, 1080),
    chuck: week([2,3,4,5,6], 720, 1200),
    sky: week([3,4,5,6,0], 720, 1200),
    lauren: week([2,3,5,6], 720, 1140),
    floyd: week([4,5,6,0], 780, 1200)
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
  function depositFor(artist, s){ return s.deposit != null ? s.deposit : (ARTISTS[artist].group === "tattoo" ? S().depTattoo : S().depHair); }
  function isTattoo(artist){ return ARTISTS[artist].group === "tattoo"; }

  /* ---------- state ---------- */
  var state;
  function fresh(){ return {hours: JSON.parse(JSON.stringify(DEFAULT_HOURS)), me: "dre", bookings: [], blocks: [], cancelled: [], settings: JSON.parse(JSON.stringify(SETTINGS))}; }
  function S(){ return state.settings; }
  /* Who is signed in: "" is a client, otherwise an artist key. Dre and Chuck are the owners. */
  var OWNERS = ["dre","chuck"];
  function me(){ return state.me || ""; }
  function isOwner(){ return OWNERS.indexOf(me()) >= 0; }
  function canSee(artist){ return isOwner() || me() === artist; }
  function closed(day){ return S().closures.indexOf(day) >= 0; }
  function load(){
    try { var s = JSON.parse(localStorage.getItem(STORE));
      if (s && s.hours && s.bookings && s.blocks && s.cancelled && s.settings && ORDER.every(function(k){ return s.hours[k]; })) return s; } catch (e) {}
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
    var hrs = state.hours[artist][parse(day).getDay()]; if (!hrs || closed(day) || S().paused[artist]) return [];
    var taken = busy(artist, day), out = [], isToday = day === ymd(today()), earliest = nowMins() + S().leadMins;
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
    for (var i = 0; i < S().daysAhead; i++){ var d = ymd(addDays(today(), i)), s = slots(artist, d, shortest); if (s.length) return {day:d, start:s[0]}; }
    return null;
  }

  /* ---------- customer flow ---------- */
  var STEPS = ["Artist","Service","Time","Your details","Deposit","Confirmed"];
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
    if (pick.artist) rows.push([isTattoo(pick.artist) ? "Artist" : "Stylist", ARTISTS[pick.artist].name]);
    if (pick.service){ var s = svc(pick.artist, pick.service); rows.push(["Service", s.name], ["Length", dur(s.mins)], ["Price", s.price]); }
    if (pick.day != null && pick.start != null) rows.push(["When", longDate(pick.day) + " at " + time(pick.start)]);
    if (pick.step >= 4){ var dep = depositFor(pick.artist, svc(pick.artist, pick.service)); rows.push(["Deposit", dep ? "$" + dep + (pick.step === 5 ? " paid" : " due now") : "None"]); }
    return '<aside class="sp-summary" aria-label="Your appointment"><h2>Your appointment</h2>' +
      (rows.length ? '<dl>' + rows.map(function(r){ return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'; }).join("") + '</dl>'
                   : '<p class="empty">Pick an artist to start.</p>') +
      '<p class="sp-small" style="color:#fff;opacity:.8">15 Zillicoa St · Montford · Asheville</p></aside>';
  }
  function back(label){ return '<button class="sp-back" type="button" data-act="back">← '+esc(label)+'</button>'; }

  var views = [
    function(){ /* artist */
      function cardFor(k){
        var a = ARTISTS[k], n = nextOpen(k);
        if (S().paused[k]) return '<button type="button" class="sp-person" disabled>'+photo(a)+'<span class="name">'+esc(a.name)+'</span><span class="role">'+esc(a.role)+'</span><span class="next">Not taking online bookings right now</span></button>';
        return '<button type="button" class="sp-person" data-act="artist" data-id="'+k+'">'+photo(a)+
          '<span class="name">'+esc(a.name)+'</span><span class="role">'+esc(a.role)+'</span>'+
          '<span class="next">'+(n ? "Next open: " + esc(DOW[parse(n.day).getDay()] + " " + MON[parse(n.day).getMonth()] + " " + parse(n.day).getDate() + ", " + time(n.start)) : "No openings in the next two weeks")+'</span></button>';
      }
      return '<h1>Book at Greenhouse</h1><p class="lead">Pick who you’d like to see. You’ll get their real open times and book in a few taps.</p>' +
        GROUPS.map(function(g){ return '<h2>'+esc(g.label)+'</h2><div class="sp-people">'+g.list.map(cardFor).join("")+'</div>'; }).join("");
    },
    function(){ /* service */
      var a = ARTISTS[pick.artist], anySample = SERVICES[pick.artist].some(function(s){ return s.sample; });
      return back("Artists") + '<h1>What would you like with '+esc(a.short)+'?</h1>' +
        '<div class="sp-list">' + SERVICES[pick.artist].map(function(s){
          return '<button type="button" class="sp-svc" data-act="service" data-id="'+s.id+'"><span class="t">'+esc(s.name)+'</span>'+
            '<span class="d">'+esc(s.desc)+'</span><span class="p">'+esc(s.price)+'<small>'+esc(dur(s.mins))+'</small></span></button>';
        }).join("") + '</div>' +
        '<p class="sp-small">'+(anySample ? "These services and prices are placeholders. " : "Services and prices are from the hair page. ")+'Appointment lengths are placeholders. Each artist would set their own menu.</p>';
    },
    function(){ /* time */
      var s = svc(pick.artist, pick.service), a = ARTISTS[pick.artist];
      var days = []; for (var i = 0; i < S().daysAhead; i++){ var d = ymd(addDays(today(), i)); days.push({day:d, open:slots(pick.artist, d, s.mins), works:!!state.hours[pick.artist][parse(d).getDay()] && !closed(d)}); }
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
             : '<p class="lead">'+esc(a.short)+' has no openings in the next two weeks. Try another artist, or text the shop at (828) 606-9873.</p>') +
        '<p class="sp-small">Only times long enough for a '+esc(dur(s.mins))+' appointment are shown.</p>';
    },
    function(){ /* details */
      var c = pick.client || {}, a = ARTISTS[pick.artist], tat = isTattoo(pick.artist);
      return back("Times") + '<h1>Your details</h1><p class="lead">So '+esc(a.short)+' knows who’s coming, and where to send the confirmation.</p>' +
        '<form class="sp-form" id="sp-details" novalidate>' +
        '<div class="sp-field"><label for="sp-name">Your name</label><input id="sp-name" type="text" autocomplete="name" value="'+esc(c.name)+'"></div>' +
        '<div class="sp-field"><label for="sp-phone">Mobile number</label><input id="sp-phone" type="tel" autocomplete="tel" value="'+esc(c.phone)+'"></div>' +
        '<div class="sp-field full"><label for="sp-email">Email</label><input id="sp-email" type="email" autocomplete="email" value="'+esc(c.email)+'"></div>' +
        (tat ? '<div class="sp-field full"><label for="sp-notes">The idea</label><textarea id="sp-notes" placeholder="Subject, style, and anything that matters to you about it.">'+esc(c.notes)+'</textarea></div>' +
               '<div class="sp-field"><label for="sp-place">Placement</label><input id="sp-place" type="text" placeholder="Forearm, calf, ribs…" value="'+esc(c.placement)+'"></div>' +
               '<div class="sp-field"><label for="sp-size">Rough size</label><input id="sp-size" type="text" placeholder="About 4 inches" value="'+esc(c.size)+'"></div>' +
               '<label class="sp-check sp-field full"><input type="checkbox" id="sp-age"'+(c.age ? " checked" : "")+'> I’m 18 or older</label>'
             : '<div class="sp-field full"><label for="sp-notes">Anything '+esc(a.short)+' should know? (optional)</label><textarea id="sp-notes">'+esc(c.notes)+'</textarea></div>') +
        '<p class="sp-err sp-field full" id="sp-err" role="alert" hidden></p>' +
        '<div class="sp-field full sp-row"><button class="sp-btn" type="submit">Continue</button></div></form>';
    },
    function(){ /* deposit */
      var dep = depositFor(pick.artist, svc(pick.artist, pick.service)), tat = isTattoo(pick.artist);
      if (!dep) return back("Your details") + '<h1>No deposit needed</h1>' +
        '<p class="lead">Consultations are free. If you go ahead with a tattoo, the $100 deposit is taken when that session is booked.</p>' +
        '<div class="sp-row"><button class="sp-btn" type="button" data-act="pay">Confirm booking</button></div>';
      return back("Your details") + '<h1>Hold your spot</h1>' +
        '<p class="lead">A $'+dep+' deposit holds the appointment and comes off the price'+(tat ? " of your tattoo" : " on the day")+'. Cancel at least '+S().cancelHrs+' hours ahead to get it back.</p>' +
        '<div class="sp-pay"><span class="sp-label">Card payment goes here</span>' +
        '<p>In the real version, a secure card form from the payment provider appears in this box. Card details go straight to them and never touch the Greenhouse site.</p>' +
        '<p class="sp-small">The deposit amount and the cancellation window are set in the Owner view. Nothing is charged in this prototype.</p></div>' +
        '<div class="sp-row"><button class="sp-btn" type="button" data-act="pay">Pretend to pay $'+dep+'</button></div>';
    },
    function(){ /* confirmed */
      var b = pick.booked, a = ARTISTS[b.artist];
      return '<h1>You’re booked with '+esc(a.short)+'</h1>' +
        '<p class="lead">'+esc(longDate(b.day))+' at '+esc(time(b.start))+', '+esc(b.service)+'. In the real version a confirmation would go to '+esc(b.email)+' and '+esc(b.phone)+'.</p>' +
        '<ol class="sp-next"><li><span class="n" aria-hidden="true">1</span><h3>Confirmation</h3><p>A text and an email with the time, the address and a link to change or cancel.</p></li>' +
        '<li><span class="n" aria-hidden="true">2</span><h3>Reminder</h3><p>A text the day before.</p></li>' +
        '<li><span class="n" aria-hidden="true">3</span><h3>On the day</h3><p>'+(b.deposit ? "The deposit comes off the price. The rest is paid at the shop." : "Come by the shop at 15 Zillicoa St.")+'</p></li></ol>' +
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
    else if (act === "see" && !canSee(pick.booked.artist)){ toast("Sign in as " + ARTISTS[pick.booked.artist].short + ", Dre or Chuck to see their calendar."); }
    else if (act === "see"){ cal.artist = pick.booked.artist; cal.date = parse(pick.booked.day); if (cal.mode === "shop") cal.mode = "week"; cal.flash = pick.booked.id; showView("cal"); }
  }
  function onDetails(e){
    if (e.target.id !== "sp-details") return;
    e.preventDefault();
    var c = {name:$("sp-name").value.trim(), phone:$("sp-phone").value.trim(), email:$("sp-email").value.trim(), notes:$("sp-notes").value.trim()};
    var tat = isTattoo(pick.artist), missing = [];
    if (tat){ c.placement = $("sp-place").value.trim(); c.size = $("sp-size").value.trim(); c.age = $("sp-age").checked; }
    if (!c.name) missing.push("your name");
    if (c.phone.replace(/\D/g, "").length < 10) missing.push("a mobile number");
    if (!/^\S+@\S+\.\S+$/.test(c.email)) missing.push("an email address");
    if (tat && !c.notes) missing.push("the idea");
    if (tat && !c.age) missing.push("confirmation that you’re 18 or older");
    pick.client = c;
    if (missing.length){ var err = $("sp-err"); err.textContent = "Add " + missing.join(", ").replace(/, ([^,]*)$/, " and $1") + " to continue."; err.hidden = false; return; }
    go(4);
  }
  function confirmBooking(){
    var s = svc(pick.artist, pick.service);
    if (slots(pick.artist, pick.day, s.mins).indexOf(pick.start) < 0){ toast("That time was just taken. Pick another."); pick.day = pick.start = null; go(2); return; }
    var b = {id:"b:" + Date.now(), artist:pick.artist, day:pick.day, start:pick.start, mins:s.mins, service:s.name, price:s.price,
      name:pick.client.name, phone:pick.client.phone, email:pick.client.email, notes:pick.client.notes,
      placement:pick.client.placement || "", size:pick.client.size || "", deposit:depositFor(pick.artist, s)};
    state.bookings.push(b); save();
    pick.booked = b; go(5);
  }

  /* ---------- artist calendar ---------- */
  function monday(d){ return addDays(d, -((d.getDay() + 6) % 7)); }
  var cal = {artist:"dre", mode: window.innerWidth < 760 ? "day" : "week", date: today(), flash:null};
  var ROW = 30, apptIndex = {};

  function columns(){
    var out = [], i;
    if (cal.mode === "week"){ var m = monday(cal.date); for (i = 0; i < 7; i++) out.push({artist:cal.artist, day:ymd(addDays(m, i))}); }
    else if (cal.mode === "shop") ORDER.forEach(function(k){ out.push({artist:k, day:ymd(cal.date)}); });
    else out.push({artist:cal.artist, day:ymd(cal.date)});
    return out;
  }
  function gridRange(cols){
    var lo = 1440, hi = 0;
    cols.forEach(function(c){
      var h = state.hours[c.artist][parse(c.day).getDay()]; if (h){ lo = Math.min(lo, h[0]); hi = Math.max(hi, h[1]); }
      appts(c.artist, c.day).forEach(function(p){ lo = Math.min(lo, p.start); hi = Math.max(hi, p.start + p.mins); });
    });
    if (hi <= lo){ lo = 600; hi = 1080; }
    return [Math.floor(lo / 60) * 60, Math.ceil(hi / 60) * 60];
  }
  function span(a, b){ return ((a >= 720) === (b >= 720) ? time(a).replace(/am|pm/, "") : time(a)) + "–" + time(b); }
  function timeOptions(sel){ var o = ""; for (var t = 420; t <= 1320; t += 30) o += '<option value="'+t+'"'+(t === sel ? " selected" : "")+'>'+time(t)+'</option>'; return o; }

  function renderCal(){
    var owner = isOwner();
    if (!owner){ cal.artist = me(); if (cal.mode === "shop") cal.mode = "week"; }
    var a = ARTISTS[cal.artist], tdy = ymd(today()), cols = columns(), range = gridRange(cols), lo = range[0], hi = range[1];
    var height = (hi - lo) / 30 * ROW, total = 0, label, title;
    apptIndex = {};
    if (cal.mode === "week"){
      var m = monday(cal.date), end = addDays(m, 6);
      label = MON[m.getMonth()] + " " + m.getDate() + " – " + (end.getMonth() !== m.getMonth() ? MON[end.getMonth()] + " " : "") + end.getDate();
      title = a.short + "’s week";
    } else { label = longDate(ymd(cal.date)); title = cal.mode === "shop" ? "The whole shop" : a.short + "’s day"; }

    var times = ""; for (var t = lo; t <= hi; t += 60) times += '<span style="top:'+((t - lo) / 30 * ROW)+'px">'+time(t)+'</span>';
    var heads = cols.map(function(c){
      var dt = parse(c.day), x = ARTISTS[c.artist];
      if (cal.mode === "shop") return '<div class="hd"><span>'+(x.group === "hair" ? "Hair" : "Tattoo")+'</span><b>'+esc(x.short)+'</b></div>';
      return '<div class="hd'+(c.day === tdy ? " today" : "")+'"><span>'+DOW[dt.getDay()]+'</span><b>'+dt.getDate()+'</b></div>';
    }).join("");
    var body = cols.map(function(c){
      var hrs = closed(c.day) ? null : state.hours[c.artist][parse(c.day).getDay()], col = "";
      for (var t = lo; t < hi; t += 30){
        var off = !hrs || t < hrs[0] || t >= hrs[1], blk = !off && blocked(c.artist, c.day, t);
        col += '<button type="button" class="sp-cell'+(off ? " off" : "")+(blk ? " blocked" : "")+(t % 60 ? " half" : "")+'" data-act="cell" data-artist="'+c.artist+'" data-day="'+c.day+'" data-start="'+t+'"'+
          (off ? ' disabled aria-hidden="true" tabindex="-1"' : ' aria-label="'+(blk ? "Unblock " : "Block ")+esc(ARTISTS[c.artist].short + ", " + longDate(c.day) + " " + time(t))+'"')+'>'+(blk ? "<span>Blocked</span>" : "")+'</button>';
      }
      appts(c.artist, c.day).forEach(function(p){
        total++; apptIndex[p.id] = p;
        var top = (p.start - lo) / 30 * ROW, h = p.mins / 30 * ROW - 3, short = p.mins <= 30;
        col += '<button type="button" class="sp-appt'+(p.sample ? "" : " new")+(short ? " short" : "")+(cal.flash === p.id ? " flash" : "")+'" data-act="appt" data-id="'+esc(p.id)+'" style="top:'+(top + 1)+'px;height:'+h+'px">'+
          (short ? '<span class="tm">'+esc(time(p.start))+'</span> <b>'+esc(p.name)+'</b>'
                 : '<span class="tm">'+esc(span(p.start, p.start + p.mins))+'</span><b>'+esc(p.name)+'</b><span class="sv">'+esc(p.service)+'</span>')+'</button>';
      });
      if (c.day === tdy && nowMins() > lo && nowMins() < hi) col += '<span class="sp-now" style="top:'+((nowMins() - lo) / 30 * ROW)+'px" aria-hidden="true"></span>';
      return '<div class="sp-col" style="height:'+height+'px">'+col+'</div>';
    }).join("");

    var minCol = cal.mode === "day" ? 0 : cal.mode === "shop" ? 96 : 112;
    var gridStyle = 'grid-template-columns:60px repeat('+cols.length+',minmax('+minCol+'px,1fr));' + (minCol ? 'min-width:'+(60 + cols.length * minCol)+'px' : '');

    var panels = "";
    if (cal.mode !== "shop"){
      var hours = ""; [1,2,3,4,5,6,0].forEach(function(d){
        var h = state.hours[cal.artist][d];
        hours += '<label><input type="checkbox" data-act="open" data-dow="'+d+'"'+(h ? " checked" : "")+'> '+DOW[d]+'</label>' +
          (h ? '<select aria-label="'+DOW_LONG[d]+' start" data-act="hstart" data-dow="'+d+'">'+timeOptions(h[0])+'</select><select aria-label="'+DOW_LONG[d]+' end" data-act="hend" data-dow="'+d+'">'+timeOptions(h[1])+'</select>'
             : '<span class="closed">Off</span>');
      });
      var upcoming = []; for (var j = 0; j < S().daysAhead && upcoming.length < 6; j++){ var dd = ymd(addDays(today(), j));
        appts(cal.artist, dd).forEach(function(p){ if (upcoming.length < 6 && (j > 0 || p.start >= nowMins())) upcoming.push(p); }); }
      panels = '<div class="sp-panels">' +
        '<div class="sp-panel"><h3>Coming up for '+esc(a.short)+'</h3>' + (upcoming.length ? '<ul class="sp-upcoming">' + upcoming.map(function(p){
          return '<li><b>'+esc(DOW[parse(p.day).getDay()] + " " + parse(p.day).getDate() + ", " + time(p.start))+'</b><span>'+esc(p.name)+' · '+esc(p.service)+'</span></li>'; }).join("") + '</ul>' : '<p class="sp-small">Nothing booked.</p>') + '</div>' +
        '<div class="sp-panel"><h3>'+esc(a.short)+'’s working hours</h3><div class="sp-hours">'+hours+'</div><p class="sp-small">Placeholder hours. Changes show up in the customer booking times straight away.</p></div>' +
        '</div>';
    }

    function seg(mode, text){ return '<button type="button" class="sp-tab" data-act="mode" data-mode="'+mode+'" aria-pressed="'+(cal.mode === mode)+'">'+text+'</button>'; }
    function opts(list){ return list.map(function(k){ return '<option value="'+k+'"'+(k === cal.artist ? " selected" : "")+'>'+esc(ARTISTS[k].name)+'</option>'; }).join(""); }

    $("sp-cal").innerHTML =
      '<div class="sp-calhead"><div class="who">' + (owner ? '<label class="sp-label" for="sp-who">Calendar for</label><select id="sp-who">' +
        GROUPS.map(function(g){ return '<optgroup label="'+(g.key === "hair" ? "Hair" : "Tattoo")+'">'+opts(g.list)+'</optgroup>'; }).join("") + '</select>'
        : '<span class="sp-label">Your calendar</span><p class="sp-small">Signed in as '+esc(a.name)+'. You can see and change your own calendar and hours, and no one else’s.</p>') + '</div>' +
        '<div class="sp-seg" role="group" aria-label="Calendar view">'+seg("day", "Day")+seg("week", "Week")+(owner ? seg("shop", "Whole shop") : "")+'</div></div>' +
      '<div class="sp-caltitle"><div><h1>'+esc(title)+'</h1><p class="sp-small">'+total+(total === 1 ? " appointment" : " appointments")+(cal.mode === "week" ? " this week" : " this day")+'. Select one for details. Click an open half hour to block it off.</p></div>' +
        '<div class="sp-weeknav"><button type="button" class="sp-icon" data-act="prev" aria-label="'+(cal.mode === "week" ? "Previous week" : "Previous day")+'">←</button><span class="range" aria-live="polite">'+esc(label)+'</span>' +
        '<button type="button" class="sp-icon" data-act="next" aria-label="'+(cal.mode === "week" ? "Next week" : "Next day")+'">→</button><button type="button" class="sp-btn out" data-act="today">Today</button></div></div>' +
      '<div class="sp-gridwrap" tabindex="0" role="region" aria-label="Calendar"><div class="sp-grid'+(cal.mode === "shop" ? " shop" : "")+'" style="'+gridStyle+'"><div class="hd corner"></div>'+heads+
        '<div class="sp-times" style="height:'+height+'px" aria-hidden="true">'+times+'</div>'+body+'</div></div>' +
      '<p class="sp-key"><span><i class="k-appt"></i>Appointment</span><span><i class="k-new"></i>Booked in this prototype</span><span><i class="k-block"></i>Blocked off</span><span><i class="k-off"></i>Outside working hours</span></p>' +
      panels;

    if (cal.flash){ var f = $("sp-cal").querySelector(".sp-appt.flash"); if (f && f.scrollIntoView) f.scrollIntoView({block:"center", inline:"center"}); cal.flash = null; }
  }

  function openAppt(id){
    var p = apptIndex[id]; if (!p) return;
    var rows = [["With", ARTISTS[p.artist].name], ["When", longDate(p.day) + ", " + time(p.start) + " to " + time(p.start + p.mins)], ["Service", p.service], ["Price", p.price],
      ["Deposit", p.sample ? "Paid" : p.deposit ? "$" + p.deposit + " paid" : "None"], ["Phone", p.sample ? "On file" : p.phone], ["Email", p.sample ? "On file" : p.email]];
    if (isTattoo(p.artist) && !p.sample){ rows.push(["Idea", p.notes || "Not given"], ["Placement", p.placement || "Not given"], ["Size", p.size || "Not given"]); }
    else if (!p.sample) rows.push(["Notes", p.notes || "None"]);
    $("sp-dlg-body").innerHTML = '<h2 id="sp-dlg-title">'+esc(p.name)+'</h2><dl>' + rows.map(function(r){ return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'; }).join("") + '</dl>' +
      '<p class="sp-small">'+(p.sample ? "A made-up appointment, to show a working week." : "Booked through this prototype.")+'</p>' +
      '<div class="sp-row"><button class="sp-btn" type="button" data-act="dlg-close">Close</button><button class="sp-btn out" type="button" data-act="cancel" data-id="'+esc(p.id)+'">Cancel appointment</button></div>';
    var d = $("sp-dlg"); if (!d.open) d.showModal();
  }
  function onDlgClick(e){
    var d = $("sp-dlg");
    if (e.target === d){ d.close(); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    if (b.dataset.act === "cancel"){
      var id = b.dataset.id;
      if (id.indexOf("s:") === 0) state.cancelled.push(id); else state.bookings = state.bookings.filter(function(x){ return x.id !== id; });
      save(); d.close(); renderCal(); toast("Appointment cancelled. That time is open again.");
    } else d.close();
  }

  function onCalClick(e){
    var b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
    var act = b.dataset.act, step = cal.mode === "week" ? 7 : 1, refocus = null;
    if (act === "prev"){ cal.date = addDays(cal.date, -step); refocus = '[data-act="prev"]'; }
    else if (act === "next"){ cal.date = addDays(cal.date, step); refocus = '[data-act="next"]'; }
    else if (act === "today"){ cal.date = today(); refocus = '[data-act="today"]'; }
    else if (act === "mode"){ cal.mode = b.dataset.mode; refocus = '[data-act="mode"][data-mode="'+cal.mode+'"]'; }
    else if (act === "appt"){ openAppt(b.dataset.id); return; }
    else if (act === "cell"){
      var who = b.dataset.artist, day = b.dataset.day, start = +b.dataset.start, i = -1;
      state.blocks.forEach(function(x, n){ if (x.artist === who && x.day === day && x.start === start) i = n; });
      if (i >= 0) state.blocks.splice(i, 1);
      else if (appts(who, day).some(function(p){ return start < p.start + p.mins && p.start < start + 30; })) return;
      else state.blocks.push({artist:who, day:day, start:start});
      save(); refocus = '[data-act="cell"][data-artist="'+who+'"][data-day="'+day+'"][data-start="'+start+'"]';
    }
    else return;
    renderCal();
    if (refocus){ var el = $("sp-cal").querySelector(refocus); if (el) el.focus({preventScroll:true}); }
  }
  function onCalChange(e){
    var t = e.target;
    if (t.id === "sp-who"){ cal.artist = t.value; if (cal.mode === "shop") cal.mode = "week"; renderCal(); $("sp-who").focus(); return; }
    var act = t.dataset.act, d = +t.dataset.dow, hrs = state.hours[cal.artist];
    if (act === "open") hrs[d] = t.checked ? (DEFAULT_HOURS[cal.artist][d] || DEFAULT_HOURS[cal.artist][[2,3,4,5,6,0,1].filter(function(x){ return DEFAULT_HOURS[cal.artist][x]; })[0]]).slice() : null;
    else if (act === "hstart"){ hrs[d][0] = +t.value; if (hrs[d][1] <= hrs[d][0]) hrs[d][1] = Math.min(hrs[d][0] + 60, 1320); }
    else if (act === "hend"){ hrs[d][1] = +t.value; if (hrs[d][1] <= hrs[d][0]) hrs[d][0] = Math.max(hrs[d][1] - 60, 420); }
    else return;
    save(); renderCal();
    var el = $("sp-cal").querySelector('[data-act="'+act+'"][data-dow="'+d+'"]'); if (el) el.focus({preventScroll:true});
  }

  /* ---------- owner view ---------- */
  var own = {tab:"overview"};
  var OTABS = [["overview","Overview"],["team","Team"],["settings","Shop settings"],["payments","Payments"],["messages","Messages"]];
  function depositOf(p){
    if (!p.sample) return p.deposit || 0;
    var s = SERVICES[p.artist].filter(function(x){ return x.name === p.service; })[0];
    return s ? depositFor(p.artist, s) : 0;
  }
  function shopAppts(days){
    var out = []; days.forEach(function(d){ ORDER.forEach(function(k){ out = out.concat(appts(k, d)); }); }); return out;
  }
  function thisWeek(){ var m = monday(today()), out = []; for (var i = 0; i < 7; i++) out.push(ymd(addDays(m, i))); return out; }
  function money(n){ return "$" + n.toLocaleString("en-US"); }
  function fill(tpl){
    var map = {name:"Maya", artist:"Dre", service:"Classic cut", day:"Thursday, Dec 10", time:"2pm", deposit:"$" + S().depHair, cancel:S().cancelHrs};
    return tpl.replace(/\{(\w+)\}/g, function(m, k){ return map[k] != null ? map[k] : m; });
  }
  function table(head, rows){
    return '<div class="sp-tablewrap"><table class="sp-table"><thead><tr>'+head.map(function(h){ return '<th scope="col">'+esc(h)+'</th>'; }).join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
  }
  function choice(key, list, label){
    return '<div class="sp-field"><label for="sp-set-'+key+'">'+esc(label)+'</label><select id="sp-set-'+key+'" data-set="'+key+'">'+
      list.map(function(o){ return '<option value="'+o[0]+'"'+(S()[key] === o[0] ? " selected" : "")+'>'+esc(o[1])+'</option>'; }).join("")+'</select></div>';
  }

  var OWNER = {
    overview: function(){
      var tdy = ymd(today()), todays = shopAppts([tdy]).sort(function(a, b){ return a.start - b.start; }), wk = shopAppts(thisWeek());
      var working = ORDER.filter(function(k){ return state.hours[k][today().getDay()] && !closed(tdy); }).length;
      var dep = wk.reduce(function(n, p){ return n + depositOf(p); }, 0);
      function stat(n, label){ return '<div class="sp-stat"><b>'+esc(n)+'</b><span>'+esc(label)+'</span></div>'; }
      return '<div class="sp-stats">'+stat(todays.length, "Appointments today")+stat(working + " of " + ORDER.length, "Artists in today")+stat(wk.length, "Appointments this week")+stat(money(dep), "Deposits this week")+'</div>' +
        '<div class="sp-panel"><div class="sp-panelhead"><h2>Today, '+esc(longDate(tdy))+'</h2><button type="button" class="sp-btn out" data-act="goshop">Open the whole-shop calendar</button></div>' +
        (todays.length ? table(["Time","Client","With","Service"], todays.map(function(p){
          return '<tr><td><b>'+esc(span(p.start, p.start + p.mins))+'</b></td><td>'+esc(p.name)+'</td><td>'+esc(ARTISTS[p.artist].short)+'</td><td>'+esc(p.service)+'</td></tr>'; }))
          : '<p class="sp-small">'+(closed(tdy) ? "The shop is closed today." : "Nothing booked today.")+'</p>') + '</div>';
    },
    team: function(){
      return '<div class="sp-panel"><div class="sp-panelhead"><h2>Team</h2><button type="button" class="sp-btn" data-act="invite">Add an artist</button></div>' +
        table(["Artist","Works","Next opening","Online booking",""], ORDER.map(function(k){
          var a = ARTISTS[k], days = [1,2,3,4,5,6,0].filter(function(d){ return state.hours[k][d]; }).map(function(d){ return DOW[d]; }).join(", "), n = nextOpen(k), off = S().paused[k];
          return '<tr><td><b>'+esc(a.name)+'</b><br><span class="sp-small">'+(a.group === "hair" ? "Hair" : "Tattoo")+'</span></td><td>'+esc(days || "No days set")+'</td>' +
            '<td>'+(off ? "Paused" : n ? esc(DOW[parse(n.day).getDay()] + " " + MON[parse(n.day).getMonth()] + " " + parse(n.day).getDate() + ", " + time(n.start)) : "None in range")+'</td>' +
            '<td><label class="sp-check"><input type="checkbox" data-pause="'+k+'"'+(off ? "" : " checked")+'> '+(off ? "Off" : "On")+'</label></td>' +
            '<td><button type="button" class="sp-btn out sm" data-act="gocal" data-id="'+k+'">Calendar</button></td></tr>'; })) +
        '<p class="sp-small">Turning online booking off hides that artist’s times on the booking page. Their existing appointments stay.</p></div>';
    },
    settings: function(){
      var cl = S().closures.slice().sort();
      return '<div class="sp-panels"><div class="sp-panel"><h2>Booking rules</h2><div class="sp-form">' +
        '<div class="sp-field"><label for="sp-set-depHair">Hair deposit ($)</label><input id="sp-set-depHair" type="number" min="0" step="5" data-set="depHair" value="'+S().depHair+'"></div>' +
        '<div class="sp-field"><label for="sp-set-depTattoo">Tattoo deposit ($)</label><input id="sp-set-depTattoo" type="number" min="0" step="5" data-set="depTattoo" value="'+S().depTattoo+'"></div>' +
        choice("cancelHrs", [[24,"24 hours ahead"],[48,"48 hours ahead"],[72,"72 hours ahead"]], "Free cancellation until") +
        choice("leadMins", [[120,"2 hours"],[240,"4 hours"],[1440,"1 day"]], "Shortest notice to book") +
        choice("daysAhead", [[14,"2 weeks"],[30,"1 month"],[60,"2 months"]], "How far ahead people can book") +
        '</div><p class="sp-small">These change the booking page straight away. Try a different deposit, then book an appointment.</p></div>' +
        '<div class="sp-panel"><h2>Shop closures</h2><p class="sp-small">Days the whole shop is closed. No one can be booked on them.</p>' +
        '<div class="sp-row"><input type="date" id="sp-closure" aria-label="Date to close" min="'+ymd(today())+'"><button type="button" class="sp-btn out" data-act="close-add">Close this day</button></div>' +
        (cl.length ? '<ul class="sp-upcoming">'+cl.map(function(d){ return '<li><b>'+esc(longDate(d))+'</b><span><button type="button" class="sp-link" data-act="close-del" data-id="'+d+'">Reopen</button></span></li>'; }).join("")+'</ul>' : '<p class="sp-small">No closures set.</p>') +
        '</div></div>';
    },
    payments: function(){
      var wk = shopAppts(thisWeek()), nowDay = ymd(today()), past = [];
      for (var i = 0; i <= 3; i++) past = past.concat(shopAppts([ymd(addDays(today(), -i))]));
      past = past.filter(function(p){ return depositOf(p) && (p.day < nowDay || p.start + p.mins <= nowMins()); })
        .sort(function(a, b){ return a.day === b.day ? b.start - a.start : (a.day < b.day ? 1 : -1); }).slice(0, 8);
      var total = 0;
      var per = ORDER.map(function(k){
        var mine = wk.filter(function(p){ return p.artist === k; }), d = mine.reduce(function(n, p){ return n + depositOf(p); }, 0); total += d;
        return '<tr><td><b>'+esc(ARTISTS[k].name)+'</b></td><td>'+mine.length+'</td><td>'+money(d)+'</td><td>Shop account</td></tr>'; });
      per.push('<tr class="total"><td><b>Whole shop</b></td><td>'+wk.length+'</td><td><b>'+money(total)+'</b></td><td></td></tr>');
      var LABEL = {noshow:"Kept (no-show)", refund:"Refunded"};
      return '<div class="sp-panel"><h2>Deposits this week</h2>'+table(["Artist","Appointments","Deposits taken","Pays out to"], per) +
        '<p class="sp-small">In the real version the money sits with the payment provider, and this page is a summary. “Pays out to” is one of the open decisions: one shop account, or each artist’s own.</p></div>' +
        '<div class="sp-panel"><h2>Recent appointments</h2>' + (past.length ? table(["When","Client","With","Deposit","Status",""], past.map(function(p){
          var st = S().pay[p.id];
          return '<tr><td><b>'+esc(DOW[parse(p.day).getDay()] + " " + parse(p.day).getDate() + ", " + time(p.start))+'</b></td><td>'+esc(p.name)+'</td><td>'+esc(ARTISTS[p.artist].short)+'</td><td>'+money(depositOf(p))+'</td>' +
            '<td>'+(st ? '<span class="sp-tag '+st+'">'+LABEL[st]+'</span>' : '<span class="sp-tag">Applied to bill</span>')+'</td>' +
            '<td class="acts">'+(st ? '<button type="button" class="sp-link" data-act="pay" data-id="'+esc(p.id)+'" data-to="">Undo</button>'
              : '<button type="button" class="sp-link" data-act="pay" data-id="'+esc(p.id)+'" data-to="noshow">No-show</button><button type="button" class="sp-link" data-act="pay" data-id="'+esc(p.id)+'" data-to="refund">Refund</button>')+'</td></tr>'; }))
          : '<p class="sp-small">No finished appointments in the last few days.</p>') +
        '<p class="sp-small">Nothing is charged or refunded in this prototype.</p></div>';
    },
    messages: function(){
      function box(key, title, help){
        return '<div class="sp-panel"><h2>'+esc(title)+'</h2><p class="sp-small">'+esc(help)+'</p>' +
          '<div class="sp-field"><label for="sp-msg-'+key+'">Wording</label><textarea id="sp-msg-'+key+'" data-msg="'+key+'" rows="5">'+esc(S()[key])+'</textarea></div>' +
          '<div><span class="sp-label">What the client gets</span><p class="sp-bubble" id="sp-prev-'+key+'">'+esc(fill(S()[key]))+'</p></div></div>';
      }
      return '<div class="sp-panels">'+box("confirm", "Booking confirmation", "Sent by text and email as soon as the deposit goes through.") +
        '<div>'+box("reminder", "Reminder", "Sent ahead of the appointment.") +
        '<div class="sp-panel" style="margin-top:24px">'+choice("remindHrs", [[24,"1 day before"],[48,"2 days before"],[72,"3 days before"]], "Send the reminder")+'</div></div></div>' +
        '<p class="sp-small">Words in curly brackets are filled in for each client: {name}, {artist}, {service}, {day}, {time}, {deposit}, {cancel}. No messages go out in this prototype.</p>';
    }
  };

  function renderOwn(){
    $("sp-own").innerHTML = '<div class="sp-calhead"><div><h1>Owner view</h1><p class="sp-small">What Dre and Chuck would see. Artists only get their own calendar.</p></div></div>' +
      '<div class="sp-seg sp-otabs" role="group" aria-label="Owner section">'+OTABS.map(function(t){
        return '<button type="button" class="sp-tab" data-act="otab" data-id="'+t[0]+'" aria-pressed="'+(own.tab === t[0])+'">'+t[1]+'</button>'; }).join("")+'</div>' +
      '<div class="sp-ownbody">'+OWNER[own.tab]()+'</div>';
  }
  function onOwnClick(e){
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.dataset.act, focus = null;
    if (act === "otab"){ own.tab = b.dataset.id; focus = '[data-act="otab"][data-id="'+own.tab+'"]'; }
    else if (act === "goshop"){ cal.mode = "shop"; cal.date = today(); showView("cal"); return; }
    else if (act === "gocal"){ cal.artist = b.dataset.id; cal.mode = "week"; cal.date = today(); showView("cal"); return; }
    else if (act === "invite"){ toast("In the real version, this emails them an invite to set up a login."); return; }
    else if (act === "close-add"){
      var v = $("sp-closure").value; if (!v){ toast("Pick a date first."); return; }
      if (S().closures.indexOf(v) < 0) S().closures.push(v); save(); toast("Closed " + longDate(v) + ".");
    }
    else if (act === "close-del"){ S().closures = S().closures.filter(function(d){ return d !== b.dataset.id; }); save(); }
    else if (act === "pay"){ if (b.dataset.to) S().pay[b.dataset.id] = b.dataset.to; else delete S().pay[b.dataset.id]; save(); }
    else return;
    renderOwn();
    if (focus){ var el = $("sp-own").querySelector(focus); if (el) el.focus({preventScroll:true}); }
  }
  function onOwnChange(e){
    var t = e.target, id = t.id;
    if (t.dataset.pause){ if (t.checked) delete S().paused[t.dataset.pause]; else S().paused[t.dataset.pause] = true; id = null; var sel = '[data-pause="'+t.dataset.pause+'"]'; save(); renderOwn(); var el = $("sp-own").querySelector(sel); if (el) el.focus({preventScroll:true}); return; }
    if (!t.dataset.set) return;
    var n = Math.max(0, Math.round(+t.value) || 0); S()[t.dataset.set] = n; save(); renderOwn();
    var again = $(id); if (again) again.focus({preventScroll:true});
    toast("Saved.");
  }
  function onOwnInput(e){
    var t = e.target; if (!t.dataset.msg) return;
    S()[t.dataset.msg] = t.value; save(); $("sp-prev-" + t.dataset.msg).textContent = fill(t.value);
  }

  /* ---------- shell ---------- */
  function current(){ return !$("sp-cal").hidden ? "cal" : !$("sp-own").hidden ? "own" : "book"; }
  function showView(v){
    if ((v === "cal" && !me()) || (v === "own" && !isOwner())) v = "book";
    document.querySelectorAll(".sp-tab[data-view]").forEach(function(b){
      b.setAttribute("aria-pressed", b.dataset.view === v);
      if (b.dataset.view === "cal"){ b.hidden = !me(); b.textContent = isOwner() ? "Artist calendars" : "My calendar"; }
      if (b.dataset.view === "own") b.hidden = !isOwner();
    });
    $("sp-book").hidden = v !== "book"; $("sp-cal").hidden = v !== "cal"; $("sp-own").hidden = v !== "own";
    if (v === "cal") renderCal(); else if (v === "own") renderOwn(); else renderBook(false);
    window.scrollTo(0, 0);
  }
  function fillMe(){
    function o(k){ return '<option value="'+k+'"'+(me() === k ? " selected" : "")+'>'+esc(ARTISTS[k].name)+'</option>'; }
    $("sp-me").innerHTML = '<option value=""'+(me() ? "" : " selected")+'>No one (a client)</option><optgroup label="Owners">'+OWNERS.map(o).join("")+'</optgroup>' +
      '<optgroup label="Artists">'+ORDER.filter(function(k){ return OWNERS.indexOf(k) < 0; }).map(o).join("")+'</optgroup>';
  }
  function init(){
    state = load();
    $("sp-book").addEventListener("click", onBookClick);
    $("sp-book").addEventListener("submit", onDetails);
    $("sp-cal").addEventListener("click", onCalClick);
    $("sp-cal").addEventListener("change", onCalChange);
    $("sp-dlg").addEventListener("click", onDlgClick);
    $("sp-own").addEventListener("click", onOwnClick);
    $("sp-own").addEventListener("change", onOwnChange);
    $("sp-own").addEventListener("input", onOwnInput);
    document.querySelectorAll(".sp-tab[data-view]").forEach(function(b){ b.addEventListener("click", function(){ showView(b.dataset.view); }); });
    $("sp-reset").addEventListener("click", function(){
      var who = me(); state = fresh(); state.me = who; save(); pick = {step:0}; cal.date = today();
      showView(current()); toast("Sample data reset.");
    });
    fillMe();
    $("sp-me").addEventListener("change", function(){
      state.me = this.value; save(); if (me()) cal.artist = me();
      showView(current());
      toast(!me() ? "Viewing as a client." : isOwner() ? "Signed in as an owner: everything is open." : "Signed in as " + ARTISTS[me()].short + ": their own calendar only.");
    });
    showView("book");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
