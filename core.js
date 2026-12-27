/* CareGap core: model scoring, funding queue and ledger. No DOM. Amounts are integer sen (RM1 = 100). */
(function (root) {
  'use strict';
  const PRICE = { vacc: 5000, dew: 500, sterCat: 12000, sterDog: 18000 };          // SPCA Selangor list, December 2026
  const NAMES = { vacc: 'Vaccination', dew: 'Deworming', ster: 'Neutering' };
  const LIMITS = { minGift: 500, maxGift: 100000, perRescuer: 2, openVouchers: 4, attempts: 5, windowMs: 10 * 60 * 1000, similarBits: 6 };

  function features(M, r) {
    // The model asks only for the names in M.features. Photos, text and fee are left out of it on purpose: a rescuer could leave them blank to jump the queue.
    const age = Math.max(0, +r.age || 0), fee = Math.max(0, +r.fee || 0), b1 = +r.breed1, l = Math.log1p;
    const f = { dog: r.type === 1 ? 1 : 0, log_age: l(age), age_u3: age < 3 ? 1 : 0, age_12p: age >= 12 ? 1 : 0,
      mixed: b1 === 307 || +r.breed2 > 0 ? 1 : 0, domestic_cat: b1 >= 264 && b1 <= 266 ? 1 : 0, gender: +r.gender, size: +r.size, fur: +r.fur,
      vacc: +r.vacc, dew: +r.dew, ster: +r.ster, health: +r.health, log_qty: Math.log(Math.max(1, +r.qty || 1)), fee_any: fee > 0 ? 1 : 0, log_fee: l(fee),
      log_photos: l(+r.photos || 0), video: +r.video > 0 ? 1 : 0, log_desc: l(+r.desc || 0), color: +r.color, state: M.states.includes(+r.state) ? +r.state : 0 };
    return M.features.map(k => f[k]);
  }
  function scoreX(M, x) {
    let s = M.baseline;
    for (const t of M.trees) { let n = t[0]; while (n[0] !== -1) n = t[x[n[0]] <= n[1] ? n[2] : n[3]]; s += n[1]; }
    return 1 / (1 + Math.exp(-s));
  }
  const score = (M, r) => scoreX(M, features(M, r));

  // Why this score: replace one group of facts with the typical listing's and see how far the score moves.
  const GROUPS = { 'Age': ['log_age', 'age_u3', 'age_12p'], 'Breed': ['mixed', 'domestic_cat'], 'Care record': ['vacc', 'dew', 'ster', 'health'], 'Location': ['state'], 'Looks': ['gender', 'size', 'fur', 'color'] };
  function explain(M, r) {
    const x = features(M, r), p = scoreX(M, x);
    return Object.entries(GROUPS).map(([label, ks]) => { const z = x.slice(); ks.forEach(k => { const i = M.features.indexOf(k); z[i] = M.typical[i]; }); return { label, delta: p - scoreX(M, z) }; })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }

  function gaps(r) {
    const g = []; if (+r.qty > 1) return g;                                             // litters: status may differ between animals
    if (+r.vacc === 2) g.push({ kind: 'vacc', cost: PRICE.vacc });
    if (+r.dew === 2) g.push({ kind: 'dew', cost: PRICE.dew });
    if (+r.ster === 2 && +r.age >= 6) g.push({ kind: 'ster', cost: +r.type === 1 ? PRICE.sterDog : PRICE.sterCat });
    return g;
  }
  const unknowns = r => ['vacc', 'dew', 'ster'].filter(k => +r[k] === 3);

  function newState(M, pets) {
    const S = { v: 1, seq: 0, pets: [], gifts: [], vouchers: [], sponsors: [], tips: 0, attempts: [], clinicPaid: 0, pool: 0 };
    pets.forEach(p => addPet(M, S, p, true)); return S;
  }
  function addPet(M, S, p, trusted) {
    const pet = { id: p.id || 'P' + (++S.seq), name: String(p.name || '').trim().slice(0, 24), rescuer: p.rescuer, photo: p.photo || '', hash: p.hash || '', raw: p.raw, p: score(M, p.raw), status: 'open', added: p.added || 0,
      needs: gaps(p.raw).map(g => ({ kind: g.kind, cost: g.cost, paid: 0, match: 0, state: 'open', voucher: null })) };
    if (!trusted && pet.hash && S.pets.some(q => q.hash && hamming(q.hash, pet.hash) <= LIMITS.similarBits)) pet.status = 'review';
    S.pets.push(pet); return pet;
  }
  function hamming(a, b) { if (a.length !== b.length) return 99; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }

  const left = n => n.cost - n.paid - n.match;
  const openNeeds = p => p.needs.filter(n => n.state === 'open' && left(n) > 0);
  const openVouchers = (S, r) => S.vouchers.filter(v => v.state === 'issued' && S.pets.find(p => p.id === v.pet).rescuer === r).length;
  function queue(S) {
    const seen = {};
    return S.pets.filter(p => p.status === 'open' && openNeeds(p).length && openVouchers(S, p.rescuer) < LIMITS.openVouchers).sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1))
      .filter(p => (seen[p.rescuer] = (seen[p.rescuer] || 0) + 1) <= LIMITS.perRescuer);
  }

  // Put money on a need. Returns the amount that did not fit. `match` money comes from the sponsor pool, never from the gift itself.
  function applyTo(S, pet, need, amount, giftId, code) {
    const use = Math.min(amount, left(need)); if (use <= 0) return amount;
    need.paid += use; const gift = S.gifts.find(g => g.id === giftId); if (gift) gift.parts.push({ pet: pet.id, kind: need.kind, amount: use });
    let m = Math.min(use, left(need));
    for (const s of S.sponsors) { const a = Math.min(m, s.pledged - s.reserved - s.billed); if (a > 0) { s.reserved += a; need.match += a; (need.by = need.by || []).push([s.id, a]); m -= a; } }
    if (left(need) === 0) { need.state = 'funded'; const v = { code: code(), pet: pet.id, kind: need.kind, amount: need.cost, state: 'issued', at: S.now || 0 }; need.voucher = v.code; S.vouchers.push(v); }
    return amount - use;
  }
  function spread(S, amount, giftId, code, first) {
    const order = first ? [first] : []; let rest = amount;
    for (const [p, n] of order) rest = applyTo(S, p, n, rest, giftId, code);
    while (rest > 0) { const p = queue(S)[0]; if (!p) break; rest = applyTo(S, p, openNeeds(p).sort((a, b) => left(a) - left(b))[0], rest, giftId, code); }
    if (rest > 0) S.pool += rest;                                                      // nothing left to fund: kept for the next pet listed
    return rest;
  }

  function allowAttempt(S, now) { S.attempts = S.attempts.filter(t => now - t < LIMITS.windowMs); if (S.attempts.length >= LIMITS.attempts) return false; S.attempts.push(now); return true; }
  function give(S, o) {   // o: petId, kind, amount, tip, name, method, now, code()
    const pet = S.pets.find(p => p.id === o.petId), need = pet && pet.needs.find(n => n.kind === o.kind);
    if (!Number.isInteger(o.amount) || o.amount <= 0 || !Number.isInteger(o.tip || 0) || (o.tip || 0) < 0) return { error: 'Enter an amount in ringgit, such as 5 or 12.50.' };
    if (!pet || pet.status !== 'open' || !need || need.state !== 'open') return { error: 'This treatment has just been funded. Choose another pet.' };
    const floor = Math.min(LIMITS.minGift, left(need));
    if (o.amount < floor) return { error: `The smallest gift here is ${rm(floor)}.` };
    if (o.amount > left(need)) return { error: `${pet.name} only needs ${rm(left(need))} more for this.` };
    S.now = o.now; const g = { id: 'G' + (++S.seq), name: String(o.name || '').trim().slice(0, 40), amount: o.amount, tip: o.tip || 0, method: o.method, at: o.now, parts: [], notes: [] };
    S.gifts.push(g); S.tips += g.tip; spread(S, o.amount, g.id, o.code, [pet, need]); return { gift: g };
  }
  function check(S, code) {
    const key = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''), v = S.vouchers.find(x => key(x.code) === key(code));
    if (!v) return { error: 'No voucher has this code. Check each letter and try again.' };
    if (v.state === 'redeemed') return { error: 'This voucher has already been used, so it cannot be paid again.' };
    if (v.state !== 'issued') return { error: 'This voucher was cancelled because the pet was adopted. Do not treat against it.' };
    const pet = S.pets.find(p => p.id === v.pet); return { voucher: v, pet, need: pet.needs.find(n => n.kind === v.kind) };
  }
  function redeem(S, code, now) {
    const c = check(S, code); if (c.error) return c; const { voucher: v, pet, need } = c;
    v.state = 'redeemed'; v.done = now; need.state = 'done'; need.done = now; S.clinicPaid += v.amount;
    (need.by || []).forEach(([id, a]) => { const s = S.sponsors.find(x => x.id === id); s.reserved -= a; s.billed += a; });
    if (!openNeeds(pet).length && pet.needs.every(n => n.state === 'done')) pet.status = 'complete';
    return { voucher: v, pet, need };
  }
  function adopted(S, petId, now, code) {   // unspent gift money moves to the next pets in the queue; sponsor money is released
    const pet = S.pets.find(p => p.id === petId); if (!pet || pet.status !== 'open') return { error: 'This pet is not open.' };
    pet.status = 'adopted'; S.now = now; let moved = 0; const back = {};
    pet.needs.filter(n => n.state !== 'done').forEach(n => {
      if (n.voucher) S.vouchers.find(v => v.code === n.voucher).state = 'cancelled';
      (n.by || []).forEach(([id, a]) => { S.sponsors.find(s => s.id === id).reserved -= a; });
      S.gifts.forEach(g => { g.parts = g.parts.filter(q => { if (q.pet === pet.id && q.kind === n.kind) { back[g.id] = (back[g.id] || 0) + q.amount; return false; } return true; }); });
      n.paid = 0; n.match = 0; n.by = []; n.voucher = null; n.state = 'closed';
    });
    for (const id in back) { moved += back[id]; S.gifts.find(g => g.id === id).notes.push({ at: now, text: `${pet.name} was adopted, so ${rm(back[id])} moved to the next pet in the queue.` }); spread(S, back[id], id, code); }
    return { moved };
  }
  function confirmStatus(M, S, petId, kind, value) {   // the rescuer answers a "not sure" field: 1 = yes, 2 = no
    const pet = S.pets.find(p => p.id === petId); if (!pet || +pet.raw[kind] !== 3 || ![1, 2].includes(value)) return { error: 'This was already answered.' };
    pet.raw = { ...pet.raw, [kind]: value }; pet.p = score(M, pet.raw); const g = gaps(pet.raw).find(x => x.kind === kind);
    if (g) { pet.needs.push({ kind, cost: g.cost, paid: 0, match: 0, state: 'open', voucher: null }); if (pet.status === 'complete') pet.status = 'open'; } return { pet };
  }
  function review(S, petId, ok) { const p = S.pets.find(x => x.id === petId); if (!p || p.status !== 'review') return { error: 'Nothing to review.' }; p.status = ok ? 'open' : 'rejected'; return { pet: p }; }
  function pledge(S, name, amount) {
    if (!String(name || '').trim()) return { error: 'Enter the sponsor\'s name.' };
    if (!Number.isInteger(amount) || amount < 5000) return { error: 'The smallest pledge is RM50.' };
    const s = { id: 'S' + (++S.seq), name: String(name).trim().slice(0, 40), pledged: amount, reserved: 0, billed: 0 }; S.sponsors.push(s); return { sponsor: s };
  }
  // Every sen given must be on a need, in the pool, or paid to a clinic.
  function audit(S) {
    const given = S.gifts.reduce((a, g) => a + g.amount, 0), on = S.pets.reduce((a, p) => a + p.needs.reduce((b, n) => b + n.paid, 0), 0), parts = S.gifts.reduce((a, g) => a + g.parts.reduce((b, q) => b + q.amount, 0), 0);
    const match = S.pets.reduce((a, p) => a + p.needs.reduce((b, n) => b + n.match, 0), 0), sp = S.sponsors.reduce((a, s) => a + s.reserved + s.billed, 0), paid = S.vouchers.filter(v => v.state === 'redeemed').reduce((a, v) => a + v.amount, 0);
    return given === on + S.pool && on === parts && match === sp && paid === S.clinicPaid && S.sponsors.every(s => s.reserved >= 0 && s.reserved + s.billed <= s.pledged) && S.pets.every(p => p.needs.every(n => left(n) >= 0));
  }
  function parseRM(t) { const m = /^\s*(?:RM)?\s*(\d{1,6})(?:\.(\d{1,2}))?\s*$/i.exec(String(t)); return m ? +m[1] * 100 + +((m[2] || '0').padEnd(2, '0')) : NaN; }
  function rm(s) { return 'RM' + (s % 100 ? (s / 100).toFixed(2) : (s / 100).toLocaleString('en-MY')); }
  function economics(o) { // users, rate, gift in RM, feeFlat, feePct, hosting
    const gifts = o.users * o.rate, raised = gifts * o.gift, fees = gifts * o.feeFlat + raised * o.feePct; return { gifts, raised, fees, hosting: o.hosting, left: raised - fees - o.hosting };
  }
  const api = { PRICE, NAMES, LIMITS, features, score, scoreX, explain, gaps, unknowns, newState, addPet, hamming, left, openNeeds, queue, allowAttempt, give, check, redeem, confirmStatus, review, adopted, pledge, audit, parseRM, rm, economics };
  if (typeof module !== 'undefined') module.exports = api; else root.CareGap = api;
})(typeof window !== 'undefined' ? window : globalThis);
