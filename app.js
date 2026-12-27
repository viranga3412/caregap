(() => {
  'use strict';
  const C = window.CareGap, M = window.CAREGAP_MODEL, KEY = 'caregap-v1', AVG = 0.28, KINDS = ['vacc', 'dew', 'ster'], VERB = { vacc: 'a vaccination', dew: 'deworming', ster: 'neutering' };
  const STATES = { 41326: 'Selangor', 41401: 'Kuala Lumpur', 41327: 'Pulau Pinang', 41336: 'Johor', 41330: 'Perak', 41324: 'Melaka', 41332: 'Negeri Sembilan', 41325: 'Kedah', 41335: 'Pahang', 41345: 'Sabah', 41342: 'Sarawak', 41361: 'Terengganu', 41367: 'Kelantan', 41380: 'Perlis', 41415: 'Labuan' };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], main = $('#main'), dlg = $('#pay');
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), rm = C.rm, pct = p => Math.round(p * 100) + '%';
  const fresh = () => C.newState(M, window.CAREGAP_PETS);
  let S = load(), filter = 'all', shown = 8, me = 'You', stamped = null;
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && C.audit(s)) return s; } catch (e) { /* unreadable or blocked storage: start fresh */ } return fresh(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { say('This browser is not saving the demo. It will reset when you close the page.'); } }
  const code = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint32Array(8)); const s = [...b].map(n => A[n % A.length]).join(''); return s.slice(0, 4) + '-' + s.slice(4); };
  let sayT; function say(t) { $('#say').textContent = t; clearTimeout(sayT); sayT = setTimeout(() => { $('#say').textContent = ''; }, 6000); }
  const pet = id => S.pets.find(p => p.id === id), when = t => new Date(t).toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const age = m => m < 1 ? 'under a month' : m < 12 ? `${m} month${m === 1 ? '' : 's'}` : m % 12 ? `${Math.floor(m / 12)} yr ${m % 12} mo` : `${m / 12} year${m === 12 ? '' : 's'}`;
  const facts = p => `${p.raw.type === 1 ? 'Dog' : 'Cat'}, ${age(p.raw.age)}, ${STATES[p.raw.state] || 'Malaysia'}`;
  const img = (p, lead) => p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}, a ${p.raw.type === 1 ? 'dog' : 'cat'}"${lead ? '' : ' loading="lazy"'}>` : '<div class="noimg">No photo yet</div>';
  const cheapest = p => C.openNeeds(p).sort((a, b) => C.left(a) - C.left(b)), top = p => C.openNeeds(p).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))[0];

  function boxes(p) {
    return `<ul class="boxes">${KINDS.map(k => {
      const n = p.needs.find(x => x.kind === k), v = +p.raw[k]; let cls = '', body;
      if (n && n.state === 'done') body = `<span class="ink${stamped === p.id + k ? ' new' : ''}">Done</span>`;
      else if (n && n.state === 'funded') body = '<span class="ink paid">Paid for</span>';
      else if (n && n.state === 'open') { cls = ' need'; const got = n.paid + n.match; body = `<span class="state">${got ? `${rm(C.left(n))} of ${rm(n.cost)} left` : `Missing, ${rm(n.cost)}`}</span><i class="fill" data-w="${got / n.cost * 100}"></i>`; }
      else body = v === 1 ? '<span class="ink">Done</span>' : `<span class="state">${v === 3 ? 'Rescuer is not sure' : k === 'ster' && p.raw.age < 6 ? 'Too young' : 'Not requested'}</span>`;
      return `<li class="box${cls}"><b>${C.NAMES[k]}</b>${body}</li>`;
    }).join('')}</ul>`;
  }
  function why(p) {
    const rows = C.explain(M, p.raw).filter(x => Math.abs(x.delta) >= .01).slice(0, 4);
    return `<details><summary>Why ${esc(p.name)} is in this position</summary><p class="small">The model gives a ${pct(p.p)} chance of still being listed after 100 days. The average listing is ${pct(AVG)}. Compared with a typical listing:</p>
      <ul class="why small">${rows.map(x => `<li><span>${x.label}</span><span>${x.delta > 0 ? 'raises' : 'lowers'} it by ${Math.abs(x.delta * 100).toFixed(0)} points</span></li>`).join('') || '<li>No single fact moves it by more than a point.</li>'}</ul>
      <p class="small soft">This is a pattern in past listings, not a reason or a verdict on the pet.</p></details>`;
  }

  const pages = {
    '': () => {
      const q = C.queue(S), lead = q[0];
      if (!lead) return `<h1 tabindex="-1">Every pet in the queue is funded</h1><p class="lede">Clinics are working through the vouchers. New pets appear here when a rescuer lists one with a missing treatment.</p><p><a class="btn" href="#/rescuer">List a pet</a></p>`;
      const n = top(lead), many = C.openNeeds(lead).length, rest = q.slice(1).filter(p => filter === 'all' || (filter === 'small' ? C.left(cheapest(p)[0]) <= 5000 : p.raw.type === +filter));
      const F = [['all', 'All'], ['1', 'Dogs'], ['2', 'Cats'], ['small', 'RM50 or less']];
      return `<div class="stack-l"><section class="lead">${img(lead, 1)}<div class="stack"><h1 tabindex="-1">${esc(lead.name)} is missing ${many > 1 ? `${many} treatments` : VERB[n.kind]}</h1>
        <p class="lede">${facts(lead)}. Pay for one of them, or part of one. The clinic is paid only after the work is done.</p>${boxes(lead)}
        <div class="row">${C.openNeeds(lead).map((x, i) => `<button type="button" class="btn${i ? ' alt' : ''}" data-pay="${lead.id}" data-kind="${x.kind}">${C.NAMES[x.kind]}, ${rm(C.left(x))}</button>`).join('')}</div>${why(lead)}</div></section>
        <section class="stack"><div class="row"><h2>Next in the queue</h2><div class="pick" role="radiogroup" aria-label="Show">${F.map(([v, l]) => `<label><input type="radio" name="filter" value="${v}"${filter === v ? ' checked' : ''}>${l}</label>`).join('')}</div></div>
        <p class="soft">Pets likely to wait longest come first, with no more than two per rescuer.</p>
        ${rest.length ? `<ul class="grid">${rest.slice(0, shown).map(p => { const c = cheapest(p); return `<li class="pet">${img(p)}<div><h3>${esc(p.name)}</h3><p class="small soft">${facts(p)}</p><p class="small">Missing: <span class="needline">${C.openNeeds(p).map(x => C.NAMES[x.kind].toLowerCase()).join(', ')}</span></p><button type="button" class="btn sm" data-pay="${p.id}" data-kind="${c[0].kind}">Help from ${rm(Math.min(500, C.left(c[0])))}</button></div></li>`; }).join('')}</ul>${rest.length > shown ? `<button type="button" class="btn alt" id="more">Show ${Math.min(8, rest.length - shown)} more</button>` : ''}` : '<p>No pets match this filter. Choose All to see the whole queue.</p>'}</section></div>`;
    },
    gifts: () => `<div class="stack"><h1 tabindex="-1">My gifts</h1>${S.gifts.length ? `<p class="lede">You have given ${rm(S.gifts.reduce((a, g) => a + g.amount, 0))} for treatments in this demo.</p><ul class="list">${S.gifts.slice().reverse().map(g => `<li><div class="grow stack"><h3>${rm(g.amount)} on ${when(g.at)}</h3>${g.notes.map(n => `<p class="small">${esc(n.text)}</p>`).join('')}
        ${g.parts.map(q => { const p = pet(q.pet), n = p.needs.find(x => x.kind === q.kind); return `<p>${rm(q.amount)} to ${esc(p.name)}'s ${C.NAMES[q.kind].toLowerCase()}: <span class="${n.state === 'done' ? 'good' : 'soft'}">${n.state === 'done' ? `done on ${when(n.done)}, confirmed by the clinic` : n.state === 'funded' ? 'fully paid for, waiting for the clinic' : `${rm(C.left(n))} still to raise`}</span></p>`; }).join('')}</div></li>`).join('')}</ul>${S.pool ? `<p>${rm(S.pool)} is being held for the next pet that is listed.</p>` : ''}` : '<p class="lede">Nothing here yet. After you give, this page shows when the clinic finishes the treatment.</p><p><a class="btn" href="#/">See who needs help</a></p>'}</div>`,
    clinic: () => { const open = S.vouchers.filter(v => v.state === 'issued'), done = S.vouchers.filter(v => v.state === 'redeemed'); return `<div class="stack-l"><section class="stack"><h1 tabindex="-1">Redeem a treatment voucher</h1><p class="lede">Check the code before you treat the pet. Confirm it afterwards, and the payment is released.</p>
        <form id="check" class="panel stack"><div class="f"><label for="vc">Voucher code</label><input id="vc" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-2345" maxlength="20"></div><button class="btn">Check voucher</button><p class="err" id="vc-err" role="alert"></p><div id="vc-out"></div></form></section>
        <section class="stack"><h2>Open vouchers in this demo</h2><p class="soft">In real use only the rescuer sees the code. It is listed here so you can try this page.</p>${open.length ? `<ul class="list">${open.map(v => `<li><span class="code">${v.code}</span><span class="grow">${esc(pet(v.pet).name)}, ${C.NAMES[v.kind].toLowerCase()}, ${rm(v.amount)}</span><button type="button" class="btn alt sm" data-use="${v.code}">Use this code</button></li>`).join('')}</ul>` : '<p>No vouchers yet. One is issued when a treatment is fully paid for. <a href="#/">Fund a pet</a></p>'}
        <p>Paid to clinics so far: <b>${rm(S.clinicPaid)}</b> for ${done.length} treatment${done.length === 1 ? '' : 's'}.</p></section></div>`; },
    rescuer: () => { const names = ['You', ...new Set(S.pets.map(p => p.rescuer).filter(r => r !== 'You'))], mine = S.pets.filter(p => p.rescuer === me), rev = S.pets.filter(p => p.status === 'review'), opt = (o, d) => Object.entries(o).map(([v, l]) => `<option value="${v}"${String(d) === v ? ' selected' : ''}>${l}</option>`).join(''), sel = (id, l, o, d) => `<div class="f"><label for="${id}">${l}</label><select id="${id}" name="${id}">${opt(o, d)}</select></div>`, num = (id, l, v, max, step = 1) => `<div class="f"><label for="${id}">${l}</label><input id="${id}" name="${id}" type="number" inputmode="decimal" min="0" max="${max}" step="${step}" value="${v}" required></div>`, YN = { 2: 'No', 1: 'Yes', 3: 'Not sure' };
      return `<div class="stack-l"><section class="stack"><h1 tabindex="-1">List a pet that needs a treatment</h1><p class="lede">The model scores the listing as you type and shows where it would join the queue. Nothing you enter leaves this browser.</p>
        <form id="add" class="two" novalidate><div class="panel stack"><div class="fgrid"><div class="f"><label for="name">Name</label><input id="name" name="name" maxlength="24" autocomplete="off"></div>${sel('type', 'Animal', { 1: 'Dog', 2: 'Cat' }, 1)}${num('age', 'Age in months', 8, 255)}${sel('breed', 'Breed', { 307: 'Mixed breed', 266: 'Domestic short hair', 265: 'Domestic medium hair', 264: 'Domestic long hair', 1: 'Other breed' }, 307)}${sel('gender', 'Sex', { 1: 'Male', 2: 'Female' }, 1)}${num('qty', 'Animals in this listing', 1, 20)}</div>
          <fieldset><legend>Care so far</legend><div class="fgrid">${sel('vacc', 'Vaccinated', YN, 2)}${sel('dew', 'Dewormed', YN, 2)}${sel('ster', 'Neutered', YN, 2)}${sel('health', 'Health', { 1: 'Healthy', 2: 'Minor injury', 3: 'Serious injury' }, 1)}</div></fieldset>
          <div class="fgrid">${sel('state', 'State', STATES, 41326)}${sel('size', 'Adult size', { 1: 'Small', 2: 'Medium', 3: 'Large', 4: 'Extra large' }, 2)}${sel('fur', 'Fur', { 1: 'Short', 2: 'Medium', 3: 'Long' }, 1)}${sel('color', 'Main colour', { 1: 'Black', 2: 'Brown', 3: 'Golden', 4: 'Yellow', 5: 'Cream', 6: 'Grey', 7: 'White' }, 1)}</div>
          <div class="f"><label for="photo">Photo</label><input id="photo" type="file" accept="image/*"></div></div>
          <div class="panel stack" id="live" aria-live="polite"></div></form></section>
        ${rev.length ? `<section class="stack"><h2>Held for a staff check</h2><p class="soft">These photos closely match one already listed. PetFinder.my staff would decide.</p><ul class="list">${rev.map(p => `<li>${img(p)}<span class="grow"><b>${esc(p.name)}</b><br>${facts(p)}</span><button type="button" class="btn sm" data-rev="${p.id}" data-ok="1">Approve</button><button type="button" class="btn alt sm" data-rev="${p.id}">Reject</button></li>`).join('')}</ul></section>` : ''}
        <section class="stack"><h2>Your listings</h2><div class="f"><label for="who">View this page as</label><select id="who">${names.map(n => `<option${n === me ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        ${mine.length ? `<ul class="list">${mine.map(p => { const v = S.vouchers.filter(x => x.pet === p.id && x.state === 'issued'), unk = C.unknowns(p.raw); return `<li>${img(p)}<div class="grow stack"><div><b>${esc(p.name)}</b> <span class="soft">${facts(p)}</span></div><p class="small">${{ open: p.needs.length ? 'In the queue' : 'No confirmed treatment needed', review: 'Held for a staff check', adopted: 'Adopted', complete: 'All treatments done', rejected: 'Not accepted' }[p.status]}</p>${v.map(x => `<p>${C.NAMES[x.kind]} voucher: <span class="code">${x.code}</span></p>`).join('')}${p.status === 'open' ? unk.map(k => `<div class="row"><span>Has ${esc(p.name)} had ${VERB[k]}?</span><button type="button" class="btn alt sm" data-conf="${p.id}" data-kind="${k}" data-val="1">Yes</button><button type="button" class="btn alt sm" data-conf="${p.id}" data-kind="${k}" data-val="2">No</button></div>`).join('') : ''}</div>${p.status === 'open' ? `<button type="button" class="btn alt sm" data-adopt="${p.id}">Mark as adopted</button>` : ''}</li>`; }).join('')}</ul>` : '<p>You have not listed a pet yet. Use the form above, or view the page as another rescuer.</p>'}</section></div>`; },
    sponsor: () => `<div class="stack-l"><section class="stack"><h1 tabindex="-1">Match gifts, pay only for finished treatments</h1><p class="lede">Your pledge doubles each gift until it runs out. You are billed when a clinic confirms the work, never for views or clicks.</p>
        <form id="pledge" class="panel stack"><div class="fgrid"><div class="f"><label for="sn">Business name</label><input id="sn" maxlength="40" autocomplete="organization"></div><div class="f"><label for="sa">Pledge (RM)</label><input id="sa" inputmode="decimal" value="500"></div></div><button class="btn">Start matching</button><p class="err" id="sp-err" role="alert"></p></form></section>
        ${S.sponsors.length ? `<section class="tbl"><table><caption>Pledges in this demo</caption><thead><tr><th scope="col">Sponsor</th><th class="n" scope="col">Pledged</th><th class="n" scope="col">Reserved</th><th class="n" scope="col">Billed</th></tr></thead><tbody>${S.sponsors.map(s => `<tr><td>${esc(s.name)}</td><td class="n">${rm(s.pledged)}</td><td class="n">${rm(s.reserved)}</td><td class="n">${rm(s.billed)}</td></tr>`).join('')}</tbody></table><p class="small soft">Reserved money is matched to a treatment that is not finished. If the pet is adopted first, it returns to the pledge.</p></section>` : ''}</div>`,
    how: () => `<div class="stack-l"><section class="stack prose"><h1 tabindex="-1">How CareGap works</h1><ol class="steps"><li>A listing says which treatments a pet has not had.</li><li>The model puts pets likely to wait longest at the front.</li><li>Donors pay for one treatment, in full or in part.</li><li>The rescuer gets a single-use voucher, never cash.</li><li>The clinic treats the pet, confirms it, and is paid.</li></ol></section>
        <section class="stack prose"><h2>We do not promise a faster adoption</h2><p>In the 2019 data, vaccinated pets were not adopted sooner than similar pets without a vaccination. A gift buys a treatment a clinic can confirm. The model only decides who is first in line.</p></section>
        <section class="tbl"><table><caption>How well each method finds long waits</caption><thead><tr><th scope="col">Who goes first</th><th class="n" scope="col">Still listed after 100 days, among the first fifth</th></tr></thead><tbody><tr><td>Random order</td><td class="n">25%</td></tr><tr><td>Age and species only</td><td class="n">38%</td></tr><tr class="on"><td>The model used here, facts about the pet only</td><td class="n">49%</td></tr><tr><td>Same model with photos, description and fee added</td><td class="n">52%</td></tr></tbody></table><p class="small soft">Tested on rescuers the model had not seen: 8,497 listings with a missing treatment. About half of the pets it puts first would not have waited that long. We gave up three points so that nobody can move up the queue by leaving a listing half empty.</p></section>
        <section class="stack"><h2>What it could raise and cost</h2><p class="soft prose">Move the sliders to try your own assumptions. No CareGap donor data exists yet, so these are scenarios.</p><div class="two"><form id="eco" class="panel stack"><div class="f"><label for="e-u">Active users a month: <output id="o-u"></output></label><input type="range" id="e-u" min="500" max="50000" step="500" value="1000"></div><div class="f"><label for="e-r">Users who give: <output id="o-r"></output></label><input type="range" id="e-r" min="0.1" max="3" step="0.1" value="0.8"></div><div class="f"><label for="e-g">Average gift: <output id="o-g"></output></label><input type="range" id="e-g" min="5" max="200" step="5" value="55"></div><div class="f"><label for="e-h">Hosting a month: <output id="o-h"></output></label><input type="range" id="e-h" min="0" max="500" step="5" value="25"></div></form><div class="panel tbl" id="eco-out" aria-live="polite"></div></div></section></div>`
  };

  const route = () => location.hash.replace(/^#\/?/, '').split('?')[0];
  function render(focus) {
    const r = pages[route()] ? route() : ''; main.innerHTML = pages[r](); $$('nav a').forEach(a => a.getAttribute('href') === '#/' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $$('[data-w]', main).forEach(e => { e.style.width = e.dataset.w + '%'; }); stamped = null;
    document.title = (r ? $('h1', main).textContent + ' | ' : '') + 'CareGap'; if (r === 'rescuer') live(); if (r === 'how') eco();
    if (focus) { scrollTo(0, 0); $('h1', main)?.focus({ preventScroll: true }); }
  }

  /* rescuer form */
  let photo = null;
  function draft() { const f = $('#add'), v = n => f.elements[n].value, n = k => Math.min(+f.elements[k].max || 1e9, Math.max(0, Number(v(k)) || 0)); return { type: +v('type'), age: Math.floor(n('age')), breed1: +v('breed'), breed2: 0, gender: +v('gender'), size: +v('size'), fur: +v('fur'), vacc: +v('vacc'), dew: +v('dew'), ster: +v('ster'), health: +v('health'), qty: Math.max(1, Math.floor(n('qty'))), fee: 0, photos: photo ? 1 : 0, video: 0, desc: 0, color: +v('color'), state: +v('state') }; }
  function live() {
    const r = draft(), p = C.score(M, r), g = C.gaps(r), pos = C.queue(S).filter(x => x.p > p).length + 1, u = C.unknowns(r);
    $('#live').innerHTML = `<h2>${pct(p)} chance of a long wait</h2><p class="soft">That is the model's estimate that this pet is still listed after 100 days. The average is ${pct(AVG)}.</p>
      ${r.qty > 1 ? '<p>CareGap funds one animal at a time. List each animal separately to ask for a treatment.</p>' : g.length ? `<p>It can ask for <b>${g.map(x => `${C.NAMES[x.kind].toLowerCase()} (${rm(x.cost)})`).join(', ')}</b> and would join at about place ${pos}.</p>` : '<p>There is no confirmed missing treatment, so it would not ask for money.</p>'}
      ${u.length ? `<p>Not sure about ${u.map(k => C.NAMES[k].toLowerCase()).join(' or ')}? You can list the pet now and confirm later. Donors are asked only for confirmed gaps.</p>` : ''}${+r.ster === 2 && r.age < 6 ? '<p>Neutering can be requested from six months of age.</p>' : ''}
      ${why({ name: 'this pet', raw: r, p })}${photo ? `<img src="${photo.url}" alt="Your photo" width="160">` : '<p class="small">Add a photo if you can, so donors can see who they are helping. It does not change the place in the queue.</p>'}<button class="btn">List this pet</button><p class="err" id="add-err" role="alert"></p>`;
  }
  async function readPhoto(file) {
    if (!file) { photo = null; return; } if (file.size > 15e6) throw new Error('This photo is over 15 MB. Choose a smaller one.');
    let b; try { b = await createImageBitmap(file); } catch (e) { throw new Error('This file could not be read as a photo. Try a JPG or PNG.'); }
    photo = shrink(b);
  }
  function shrink(b) {
    const k = Math.min(1, 480 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    return { url: c.toDataURL('image/jpeg', .72), hash: dhash(b) };
  }
  function dhash(b) { const c = document.createElement('canvas'); c.width = 9; c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, 9, 8); const d = x.getImageData(0, 0, 9, 8).data, g = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; let h = ''; for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) h += g(r * 9 + q) > g(r * 9 + q + 1) ? '1' : '0'; return h; }

  /* economics */
  function eco() {
    const u = +$('#e-u').value, r = +$('#e-r').value, g = +$('#e-g').value, h = +$('#e-h').value, e = C.economics({ users: u, rate: r / 100, gift: g, feeFlat: 1.25, feePct: 0, hosting: h }), R = v => (v < 0 ? '-RM' : 'RM') + Math.abs(Math.round(v)).toLocaleString('en-MY');
    $('#o-u').textContent = u.toLocaleString('en-MY'); $('#o-r').textContent = r.toFixed(1) + '%'; $('#o-g').textContent = 'RM' + g; $('#o-h').textContent = 'RM' + h;
    $('#eco-out').innerHTML = `<table><caption>Each month</caption><tbody><tr><td>Gifts</td><td class="n">${Math.round(e.gifts).toLocaleString('en-MY')}</td></tr><tr><td>Raised</td><td class="n">${R(e.raised)}</td></tr><tr><td>Payment fees, RM1.25 a gift</td><td class="n">${R(-e.fees)}</td></tr><tr><td>Hosting</td><td class="n">${R(-e.hosting)}</td></tr><tr><td>Model, runs in the browser</td><td class="n">RM0</td></tr><tr class="on"><td>Left for treatments</td><td class="n">${R(e.left)}</td></tr></tbody></table>${e.left < 0 ? '<p class="err">At this level, running it costs more than it raises.</p>' : ''}`;
  }

  /* checkout */
  let pay = null;
  function openPay(id, kind) { const p = pet(id), n = p && p.needs.find(x => x.kind === kind); if (!n || n.state !== 'open') { say('This treatment has just been funded.'); return render(); } pay = { id, kind, custom: false, amount: C.left(n), text: '', tip: 0, method: 'DuitNow QR', name: '' }; step1(); if (!dlg.open) dlg.showModal(); $('h2', dlg).focus?.(); }
  function step1(err) {
    const p = pet(pay.id), n = p.needs.find(x => x.kind === pay.kind), l = C.left(n), opts = [...new Set([l, 500, 1000, 2500].filter(a => a <= l))], radio = (nm, v, lab, on) => `<label><input type="radio" name="${nm}" value="${v}"${on ? ' checked' : ''}>${lab}</label>`;
    dlg.innerHTML = `<form class="dlg stack" id="p1" novalidate><h2 id="pay-title" tabindex="-1">${C.NAMES[pay.kind]} for ${esc(p.name)}</h2><p class="soft">${rm(l)} is still needed.${S.sponsors.some(s => s.pledged > s.reserved + s.billed) ? ' A sponsor will match your gift while the pledge lasts.' : ''}</p>
      ${C.openNeeds(p).length > 1 ? `<fieldset><legend>Treatment</legend><div class="pick">${C.openNeeds(p).map(x => radio('kind', x.kind, `${C.NAMES[x.kind]}, ${rm(C.left(x))}`, x.kind === pay.kind)).join('')}</div></fieldset>` : ''}
      <fieldset><legend>Amount</legend><div class="pick">${opts.map(a => radio('amt', a, a === l ? `All of it, ${rm(a)}` : rm(a), !pay.custom && a === pay.amount)).join('')}${radio('amt', 'other', 'Other', pay.custom)}</div></fieldset>
      ${pay.custom ? `<div class="f"><label for="amt-t">Your amount in ringgit</label><input id="amt-t" inputmode="decimal" autocomplete="off" value="${esc(pay.text)}"></div>` : ''}
      <fieldset><legend>Add a tip for PetFinder.my</legend><div class="pick">${[0, 200, 500].map(t => radio('tip', t, t ? rm(t) : 'No tip', t === pay.tip)).join('')}</div></fieldset>
      <fieldset><legend>Pay with</legend><div class="pick">${['DuitNow QR', 'FPX online banking'].map(m => radio('method', m, m, m === pay.method)).join('')}</div></fieldset>
      <p class="small soft">If ${esc(p.name)} is adopted first, your gift moves to the next pet in the queue.</p><p class="err" role="alert">${esc(err || '')}</p><button class="btn" id="go"></button><button type="button" class="link" data-close>Cancel</button></form>`; total();
  }
  const amount = () => pay.custom ? C.parseRM(pay.text) : pay.amount;
  function total() { const a = amount(), b = $('#go', dlg); if (b) b.textContent = a > 0 ? `Pay ${rm(a + pay.tip)}` : 'Pay'; }
  function step2() {
    const a = amount();
    dlg.innerHTML = `<div class="dlg stack"><h2 id="pay-title" tabindex="-1">${esc(pay.method)} (simulated)</h2><p>The payment provider's page would open here. Choose what the bank answers.</p><div class="sum"><div><span>${C.NAMES[pay.kind]}</span><span>${rm(a)}</span></div><div><span>Tip</span><span>${rm(pay.tip)}</span></div><div class="tot"><span>Total</span><span>${rm(a + pay.tip)}</span></div></div><button type="button" class="btn" id="yes">Approve payment</button><button type="button" class="btn alt" id="no">Decline payment</button></div>`; $('h2', dlg).focus();
  }
  function step3() {
    const r = C.give(S, { petId: pay.id, kind: pay.kind, amount: amount(), tip: pay.tip, method: pay.method, now: Date.now(), code }); if (r.error) return step1(r.error); save(); render();
    const p = pet(pay.id), n = p.needs.find(x => x.kind === pay.kind), full = n.state === 'funded';
    dlg.innerHTML = `<div class="dlg stack"><h2 id="pay-title" tabindex="-1">${full ? `${esc(p.name)}'s ${C.NAMES[pay.kind].toLowerCase()} is paid for` : `${rm(r.gift.amount)} added for ${esc(p.name)}`}</h2><p>${full ? 'The rescuer now has a voucher for the clinic. You will see the date here when the treatment is done.' : `${rm(C.left(n))} is still needed. The voucher is issued when the full amount is in.`}</p>${n.match ? `<p>A sponsor added ${rm(n.match)}.</p>` : ''}
      <button type="button" class="btn" data-go="#/gifts">See my gift</button>${full ? `<button type="button" class="btn alt" data-go="#/clinic" data-code="${n.voucher}">Demo: act as the clinic</button>` : ''}<button type="button" class="link" data-close>Back to the queue</button></div>`; $('h2', dlg).focus();
  }

  dlg.addEventListener('change', e => { const t = e.target; if (t.name === 'kind') { pay.kind = t.value; pay.custom = false; pay.amount = C.left(pet(pay.id).needs.find(x => x.kind === t.value)); step1(); $('[name=kind]:checked', dlg).focus(); } if (t.name === 'amt') { pay.custom = t.value === 'other'; if (!pay.custom) pay.amount = +t.value; step1(); (pay.custom ? $('#amt-t', dlg) : $('[name=amt]:checked', dlg)).focus(); } if (t.name === 'tip') pay.tip = +t.value; if (t.name === 'method') pay.method = t.value; total(); });
  dlg.addEventListener('input', e => { if (e.target.id === 'amt-t') { pay.text = e.target.value; total(); } });
  dlg.addEventListener('submit', e => { e.preventDefault(); const a = amount(), n = pet(pay.id).needs.find(x => x.kind === pay.kind), l = C.left(n), min = Math.min(C.LIMITS.minGift, l); if (!(a > 0)) return step1('Enter an amount in ringgit, such as 5 or 12.50.'); if (a < min) return step1(`The smallest gift here is ${rm(min)}.`); if (a > l) return step1(`Only ${rm(l)} is still needed for this.`); if (!C.allowAttempt(S, Date.now())) { save(); return step1('Too many payment attempts. Wait ten minutes and try again.'); } save(); step2(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.pay) openPay(d.pay, d.kind); else if ('close' in d) dlg.close(); else if (b.id === 'yes') { b.disabled = true; step3(); } else if (b.id === 'no') step1('The bank declined the payment. Nothing was charged.');
    else if (d.go) { dlg.close(); const go = () => { if (d.code) { $('#vc').value = d.code; doCheck(); } }; if (location.hash === d.go) { render(1); go(); } else { addEventListener('hashchange', () => setTimeout(go), { once: true }); location.hash = d.go; } }
    else if (b.id === 'more') { const k = shown; shown += 8; render(); $$('.pet .btn', main)[k]?.focus(); } else if (d.use) { $('#vc').value = d.use; doCheck(); $('#vc').scrollIntoView({ block: 'center' }); }
    else if (d.done) { const r = C.redeem(S, d.done, Date.now()); if (r.error) { $('#vc-err').textContent = r.error; return; } save(); render(); $('#vc-out').innerHTML = `<p class="good">Confirmed. ${rm(r.voucher.amount)} is released to the clinic for ${esc(r.pet.name)}'s ${C.NAMES[r.voucher.kind].toLowerCase()}.</p><p><a href="#/gifts">See what the donor sees</a></p>`; say('Treatment confirmed.'); }
    else if (d.adopt) { const p = pet(d.adopt); if (!confirm(`Mark ${p.name} as adopted? Unspent gifts move to the next pet and open vouchers are cancelled.`)) return; const r = C.adopted(S, d.adopt, Date.now(), code); save(); render(); say(r.moved ? `${p.name} is adopted. ${rm(r.moved)} moved to the next pet.` : `${p.name} is adopted.`); }
    else if (d.conf) { const p = pet(d.conf), r = C.confirmStatus(M, S, d.conf, d.kind, +d.val); if (r.error) return; save(); keep(render); say(+d.val === 2 && p.needs.some(n => n.kind === d.kind) ? `${C.NAMES[d.kind]} added to ${p.name}'s card.` : `${p.name}'s record is updated.`); }
    else if (d.rev) { C.review(S, d.rev, !!d.ok); save(); keep(render); say(d.ok ? 'Approved. The pet is in the queue.' : 'Rejected.'); }
    else if (b.id === 'reset') { if (!confirm('Start the demo again? Gifts, vouchers and pets you added will be cleared.')) return; S = fresh(); photo = null; me = 'You'; shown = 8; filter = 'all'; save(); fingerprint(); render(1); say('The demo has been reset.'); }
  });
  function keep(fn) { const f = $('#add'), v = f && [...f.elements].filter(x => x.name).map(x => [x.name, x.value]); fn(); if (v) { v.forEach(([k, x]) => { $('#add').elements[k].value = x; }); live(); } }
  function doCheck() { const r = C.check(S, $('#vc').value); $('#vc-err').textContent = $('#vc').value.trim() ? r.error || '' : 'Enter the code from the rescuer.'; $('#vc-out').innerHTML = r.error ? '' : `<p>Valid for <b>${esc(r.pet.name)}</b> (${facts(r.pet)}).</p><p>${C.NAMES[r.voucher.kind]}, pays ${rm(r.voucher.amount)}.</p><p><button type="button" class="btn" data-done="${r.voucher.code}">Confirm treatment is done</button></p>`; }
  main.addEventListener('submit', e => {
    e.preventDefault(); const id = e.target.id;
    if (id === 'check') doCheck();
    if (id === 'pledge') { const r = C.pledge(S, $('#sn').value, C.parseRM($('#sa').value)); if (r.error) { $('#sp-err').textContent = r.error; return; } save(); render(); say(`${r.sponsor.name} is now matching gifts.`); }
    if (id === 'add') { const f = e.target, name = f.elements.name.value.trim(), bad = ['age', 'qty'].find(k => !f.elements[k].checkValidity()), er = t => { $('#add-err').textContent = t; }; if (!name) { er('Give the pet a name.'); f.elements.name.focus(); return; } if (bad) { er(`Check the ${{ age: 'age', qty: 'number of animals' }[bad]}. It must be a whole number from 0 to ${f.elements[bad].max}.`); f.elements[bad].focus(); return; }
      const p = C.addPet(M, S, { name, rescuer: 'You', photo: photo?.url, hash: photo?.hash, raw: draft(), added: Date.now() }); photo = null; me = 'You'; save(); render(1); say(p.status === 'review' ? `${p.name}'s photo matches another listing, so staff will check it first.` : p.needs.length ? `${p.name} is listed.` : `${p.name} is saved. It has no confirmed treatment to fund.`); }
  });
  main.addEventListener('change', async e => { const t = e.target; if (t.name === 'filter') { filter = t.value; shown = 8; render(); $('[name=filter]:checked').focus(); } if (t.id === 'who') { me = t.value; keep(render); $('#who').focus(); } if (t.id === 'photo') { try { await readPhoto(t.files[0]); live(); } catch (x) { photo = null; t.value = ''; live(); $('#add-err').textContent = x.message; } } });
  main.addEventListener('input', e => { if (e.target.closest('#add') && e.target.type !== 'file') live(); if (e.target.closest('#eco')) eco(); });
  addEventListener('hashchange', () => { if (dlg.open) dlg.close(); if (!location.hash.startsWith('#/')) return; render(1); });
  addEventListener('storage', e => { if (e.key === KEY) { S = load(); if (!dlg.open) keep(render); } });
  // fingerprints of the listed photos, so a copied photo is caught
  function fingerprint() { S.pets.filter(p => p.photo && !p.hash).forEach(p => { const i = new Image(); i.onload = () => { try { const q = pet(p.id); if (q) { q.hash = dhash(i); save(); } } catch (e) { /* file:// blocks reading pixels */ } }; i.src = p.photo; }); }
  fingerprint(); render();
})();
