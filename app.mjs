import { lintEmail } from './engine/lint.mjs';
import { SAMPLES } from './engine/templates.mjs';
import { christmasCutoffs, reminderSends, weekday, AUSPOST_FROM_TAS_2026 } from './engine/calendar.mjs';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-AU');
const pct = (x, dp = 0) => `${(x * 100).toFixed(dp)}%`;
const D = await (await fetch('data/results.json')).json();

const BASE = Date.UTC(2023, 10, 20); // model hour 0 = 20 Nov 2023, local time
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function when(h) {
  const d = new Date(BASE + Math.round(h * 60) * 60000);
  const hr = d.getUTCHours();
  const ampm = hr === 0 ? '12am' : hr < 12 ? `${hr}am` : hr === 12 ? '12pm' : `${hr - 12}pm`;
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${ampm}`;
}
const isoLong = (iso) => { const d = new Date(iso + 'T00:00:00Z'); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };

const GROUP = Object.fromEntries(D.groups.map((g) => [g.id, g.label]));
const FLOW_NAME = { welcome: 'Welcome series', abandoned: 'Abandoned checkout', postPurchase: 'Post-purchase', clubShipment: 'Club shipment', clubWelcome: 'Club welcome', campaign: 'Campaign' };
const MIS = D.misfireInfo;

// ---------- Follow one customer ----------
const EVENT_TEXT = (e) => {
  if (e.type === 'subscribed') return { checkout: 'Ticked "keep me updated" at checkout', cellar_form: 'Signed up on the cellar-door tablet', event_form: 'Signed up at a market stall', club_form: 'Joined the list with the club' }[e.via] || 'Joined the Newsletter list';
  if (e.type === 'clubJoined') return 'Joined the wine club';
  if (e.type === 'startedCheckout') return 'Started a checkout and left';
  if (e.type === 'placedOrder') return { web: 'Ordered online', pos: 'Bought at the cellar door', club: 'Club case charged and packed' }[e.source];
  if (e.type === 'unsubscribed') return 'Unsubscribed';
  return e.type;
};
const CONSENT_TEXT = (p) => {
  if (p.consentRecord === 'import_no_record') return 'Imported from an older list as "subscribed", with no record of how or when they agreed, and no age check.';
  if (p.consent === 'never') return 'Gave an email to buy but never ticked the marketing box.';
  if (p.consentRecord === 'checkout') return 'Ticked the marketing box at checkout.';
  if (p.consentRecord === 'cellar_form') return 'Signed up on the cellar-door tablet after a tasting.';
  if (p.consentRecord === 'club_form') return 'Joined the list through the club sign-up.';
  return 'Signed up through a form.';
};
let personaIdx = 0;
function renderPersona() {
  const p = D.personas[personaIdx];
  for (const [i, b] of [...document.querySelectorAll('#persona-pick button')].entries()) { b.setAttribute('aria-checked', String(i === personaIdx)); b.tabIndex = i === personaIdx ? 0 : -1; }
  $('#persona-who').textContent = `${GROUP[p.group]}, ${p.state}. ${CONSENT_TEXT(p)} ${p.club ? 'Active club member. ' : ''}${p.ordersBefore ? `${p.ordersBefore} order${p.ordersBefore > 1 ? 's' : ''} before these eight weeks.` : 'No orders before these eight weeks.'}`;
  for (const [key, laneSel, h] of [['basic', '#lane-basic', '#lane-basic-h'], ['recommended', '#lane-rec', '#lane-rec-h']]) {
    const el = $(laneSel);
    const rows = [
      ...p.events.filter((e) => !(e.type === 'startedCheckout' && e.completed)).map((e) => ({ t: e.t, kind: 'event', text: EVENT_TEXT(e) })),
      ...p.sends[key].map((s) => ({ t: s.t, kind: 'email', text: s.subject, from: FLOW_NAME[s.source], misfires: s.misfires })),
    ].sort((a, b) => a.t - b.t || (a.kind === 'event' ? -1 : 1));
    const n = p.sends[key].length;
    const bad = p.sends[key].filter((s) => s.misfires.length).length;
    $(h).innerHTML = `${key === 'basic' ? 'Basic setup' : 'Recommended setup'} <span class="count">${n} email${n === 1 ? '' : 's'}${bad ? `, ${bad} with a problem` : ''}</span>`;
    el.innerHTML = rows.map((r) => {
      const isBad = r.misfires && r.misfires.length;
      const cls = `${r.kind}${isBad ? ' bad' : ''}`;
      const why = isBad ? `<span class="why"><span class="icon-bad" aria-hidden="true">!</span>${esc(r.misfires.map((m) => MIS[m].label).join('; '))}</span>` : '';
      return `<li class="${cls}"><span class="when">${when(r.t)}</span><span class="mark" aria-hidden="true"></span><span class="what">${r.kind === 'email' ? `<span class="sr">Email: </span>` : ''}${esc(r.text)}${r.from ? `<span class="from">${esc(r.from)}</span>` : ''}${why}</span></li>`;
    }).join('') || '<li><span class="none">Nothing</span></li>';
    if (!p.sends[key].length) el.insertAdjacentHTML('beforeend', `<li><span></span><span></span><span class="none">No marketing emails. ${key === 'recommended' ? (p.consentRecord === 'import_no_record' ? 'Held until consent is confirmed.' : 'Order and delivery emails still come from the store.') : ''}</span></li>`);
  }
}
$('#persona-pick').innerHTML = D.personas.map((p, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-i="${i}">${esc(p.title)}</button>`).join('');
$('#persona-pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; personaIdx = Number(b.dataset.i); renderPersona(); });
$('#persona-pick').addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  personaIdx = (personaIdx + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + D.personas.length) % D.personas.length;
  renderPersona();
  document.querySelectorAll('#persona-pick button')[personaIdx].focus();
});
renderPersona();
const SB = D.sims.basic;
const SR = D.sims.recommended;
const robust = D.robustness;
$('#whole-list').innerHTML = `Across the whole list, same eight weeks: the basic setup sends <strong>${fmt(SB.sends)}</strong> marketing emails, <strong>${fmt(SB.anyMisfire)} (${pct(SB.anyMisfire / SB.sends)})</strong> with at least one problem. The recommended setup sends <strong>${fmt(SR.sends)}</strong>, and the only problem left is ${SR.misfires.pileUp} third-email-in-a-day pile-ups. Five differently generated lists give ${pct(Math.min(...robust.map((r) => r.basicShare)))} to ${pct(Math.max(...robust.map((r) => r.basicShare)))} for the basic setup.`;

// ---------- Who is on the list ----------
const sum = (k) => D.groups.reduce((a, g) => a + g[k], 0);
const parts = [
  { key: 'marketable', label: 'Marketable', color: 'var(--s1)', n: sum('marketable'), note: 'Subscribed, with a consent record and an age check.' },
  { key: 'noRecord', label: 'Imported, no consent record', color: 'var(--s2)', n: sum('subscribedNoRecord'), note: 'Marked subscribed in Klaviyo, but nobody can show how they agreed.' },
  { key: 'noAge', label: 'Subscribed, no age check', color: 'var(--s3)', n: sum('subscribedNoAge'), note: 'Signed up on a form without an 18+ box.' },
  { key: 'never', label: 'Never opted in', color: 'var(--s4)', n: sum('never'), note: 'Gave an email to buy or book but never ticked a box: order and delivery emails only.' },
  { key: 'unsub', label: 'Unsubscribed', color: 'var(--rest)', n: sum('unsubscribed'), note: 'Suppressed by Klaviyo.' },
];
const total = parts.reduce((a, p) => a + p.n, 0);
$('#stack').innerHTML = parts.map((p) => `<span role="img" tabindex="0" data-k="${p.key}" style="flex:${p.n} 1 0;background:${p.color}" aria-label="${esc(p.label)}: ${fmt(p.n)}"></span>`).join('');
$('#stack-legend').innerHTML = parts.map((p) => `<li><i style="background:${p.color}"></i>${esc(p.label)} <b>${fmt(p.n)}</b></li>`).join('');
$('#stack-caption').textContent = `${fmt(total)} contacts in the model list. Only ${fmt(parts[0].n)} (${pct(parts[0].n / total)}) can be sent a campaign without a consent or age question hanging over it.`;
const tip = $('#stack-tip');
function showTip(el) {
  const p = parts.find((x) => x.key === el.dataset.k);
  tip.innerHTML = `<strong>${esc(p.label)}</strong><br>${fmt(p.n)} contacts (${pct(p.n / total, 1)})<br>${esc(p.note)}`;
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = $('.stack-wrap').getBoundingClientRect();
  tip.style.left = `${Math.max(0, Math.min(r.left - w.left + r.width / 2 - 120, w.width - 280))}px`;
  tip.style.top = '42px';
}
for (const el of document.querySelectorAll('#stack span')) {
  el.addEventListener('mouseenter', () => showTip(el));
  el.addEventListener('focus', () => showTip(el));
  el.addEventListener('mouseleave', () => { tip.hidden = true; });
  el.addEventListener('blur', () => { tip.hidden = true; });
}
$('#groups-table').innerHTML = `<thead><tr><th scope="col">Group</th><th scope="col" class="n">Contacts</th><th scope="col" class="n">Marketable</th><th scope="col" class="n">Imported, no record</th><th scope="col" class="n">No age check</th><th scope="col" class="n">Never opted in</th><th scope="col" class="n">Unsubscribed</th><th scope="col" class="n">Have bought</th></tr></thead><tbody>${D.groups.map((g) => `<tr><td>${esc(g.label)}</td><td class="n">${fmt(g.profiles)}</td><td class="n">${fmt(g.marketable)}</td><td class="n">${fmt(g.subscribedNoRecord)}</td><td class="n">${fmt(g.subscribedNoAge)}</td><td class="n">${fmt(g.never)}</td><td class="n">${fmt(g.unsubscribed)}</td><td class="n">${fmt(g.buyers)}</td></tr>`).join('')}</tbody>`;

// ---------- Problems ----------
const order = ['noConsentRecord', 'noAgeCheck', 'clubDiscountClash', 'clubShipmentAsPurchase', 'cellarDoorAsOnline', 'welcomeOfferToCustomer', 'pileUp', 'boughtSinceTrigger'];
const maxM = Math.max(...order.map((k) => SB.misfires[k]));
$('#misfire-table').innerHTML = `<thead><tr><th scope="col">Problem</th><th scope="col">Basic setup: emails</th><th scope="col" class="n">People</th><th scope="col" class="n">Recommended</th><th scope="col">Why it happens</th></tr></thead><tbody>${order.map((k) => {
  const b = SB.misfires[k];
  const r = SR.misfires[k];
  return `<tr data-k="${k}"><td>${esc(MIS[k].label)}</td><td><span>${fmt(b)}</span><div class="bar" aria-hidden="true"><i style="width:${maxM ? (100 * b) / maxM : 0}%"></i></div></td><td class="n">${fmt(SB.profilesHit[k])}</td><td class="n">${r === 0 ? '<span class="zero">0</span>' : fmt(r)}</td><td class="note">${esc(MIS[k].why)}${k === 'boughtSinceTrigger' ? ' In this model the filter from Klaviyo\'s template is still in place in both setups; the audit checks it is.' : ''}</td></tr>`;
}).join('')}</tbody>`;
$('#misfire-caption').textContent = `One email can have more than one problem, so the rows add up to more than the ${fmt(SB.anyMisfire)} emails affected. The recommended setup also sends ${fmt(SB.sends - SR.sends)} fewer emails, mostly by leaving the imported list alone.`;

// ---------- Flows ----------
const F = D.filters;
const hours = (h) => (h === 0 ? 'At once' : h < 24 ? `${h} hours` : h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h} hours`);
const flowCard = (rec, basic) => {
  const bFilters = new Set(basic ? basic.flowFilters : []);
  const trigF = (rec.trigger.filters || []).map((f) => F[f]);
  return `<article class="flow" data-flow="${rec.id}"><h3>${esc(rec.name)}</h3>
  <p class="trig">Trigger: ${esc(rec.trigger.label)}${trigF.length ? `. ${esc(trigF.join('; '))}` : ''}${!basic ? ' <span class="new-tag">New</span>' : ''}</p>
  ${rec.flowFilters.length ? `<p class="lbl">Flow filters</p><ul class="filters">${rec.flowFilters.map((f) => `<li class="${bFilters.has(f) ? '' : 'new'}">${esc(F[f])}${bFilters.has(f) ? '' : ' <span class="new-tag">added</span>'}</li>`).join('')}</ul>` : ''}
  <p class="lbl">Emails</p><ol class="steps">${rec.steps.map((s) => `<li><span class="after">${hours(s.atH)}</span><span>${esc(s.email.subject)}${s.onlyIf ? `<span class="only">Only if: ${esc(F[s.onlyIf].replace(/^Split: /, ''))}</span>` : ''}${s.email.smart ? '' : '<span class="only">Smart Sending off</span>'}</span></li>`).join('')}</ol>
  ${basic ? `<details><summary>The basic version</summary><p>${basic.flowFilters.length ? `Filters: ${esc(basic.flowFilters.map((f) => F[f]).join('; '))}.` : 'No flow filters.'} ${(basic.trigger.filters || []).length ? '' : 'No trigger filter.'} Emails: ${esc(basic.steps.map((s) => `${hours(s.atH).toLowerCase()}: "${s.email.subject}"`).join('; '))}.</p></details>` : '<details><summary>The basic version</summary><p>Not in the basic setup.</p></details>'}
  </article>`;
};
const bFlows = Object.fromEntries(D.setups.basic.flows.map((f) => [f.id, f]));
const AUD = D.audiences;
const campCard = `<article class="flow" data-flow="campaigns"><h3>Campaigns</h3><p class="trig">Two a month to Marketable, with club members kept off public discounts.</p><p class="lbl">Audiences, recommended setup</p><ol class="steps">${D.setups.recommended.campaigns.map((c) => `<li><span class="after">${when(c.sendAt).split(',')[0]}</span><span>${esc(c.name)}<span class="only">${esc(AUD[c.audience])}</span></span></li>`).join('')}</ol><details><summary>The basic version</summary><p>Every campaign goes to ${esc(AUD.newsletterList)}.</p></details></article>`;
$('#flow-grid').innerHTML = D.setups.recommended.flows.map((f) => flowCard(f, bFlows[f.id])).join('') + campCard;

// ---------- Segments ----------
$('#seg-table').innerHTML = `<thead><tr><th scope="col">Segment</th><th scope="col">Definition in Klaviyo</th><th scope="col" class="n">Contacts</th><th scope="col">What it is for</th></tr></thead><tbody>${D.segments.map((s) => `<tr><td>${esc(s.label)}</td><td>${esc(s.klaviyo)}</td><td class="n">${fmt(s.count)}</td><td>${esc(s.use)}</td></tr>`).join('')}</tbody>`;
const RO = D.reorder;
$('#reorder-lede').textContent = `Two ways to choose who gets a reorder email, applied ${RO.windowDays} days before the end of the data and scored on who actually ordered in those ${RO.windowDays} days.`;
$('#reorder-table').innerHTML = `<thead><tr><th scope="col">Audience</th><th scope="col" class="n">People</th><th scope="col" class="n">Ordered within ${RO.windowDays} days</th><th scope="col" class="n">Share who ordered</th><th scope="col" class="n">Emails per order</th></tr></thead><tbody>${['all', 'fixed', 'rhythm'].map((k) => { const r = RO.rules[k]; return `<tr><td>${esc(r.label)}</td><td class="n">${fmt(r.size)}</td><td class="n">${fmt(r.ordered)}</td><td class="n">${pct(r.rate, 1)}</td><td class="n">${(r.size / Math.max(1, r.ordered)).toFixed(1)}</td></tr>`; }).join('')}</tbody>`;
$('#reorder-note').textContent = `The rhythm rule reaches fewer people and more of them are ready, so each order costs fewer emails. It also misses customers with a single order, who need the second-order email instead. In the model each customer has their own buying rhythm, which favours this rule; real data decides how much. Klaviyo calculates an "Expected date of next order" itself once an account has 500 customers with orders, 180 days of order history and some customers with 3 or more orders.`;

// ---------- Template check ----------
$('#sample').innerHTML = SAMPLES.map((s, i) => `<option value="${i}">${esc(s.label)}</option>`).join('') + '<option value="own">My own HTML</option>';
const LABEL = { pass: ['icon-ok', '✓', 'Pass'], warn: ['icon-warn', '!', 'Check'], fail: ['icon-bad', '×', 'Fail'] };
let timer;
function runLint() {
  const kind = document.querySelector('input[name="kind"]:checked').value;
  const r = lintEmail($('#html-input').value, { kind });
  $('#lint-sum').textContent = r.fails ? `${r.fails} to fix, ${r.warns} to check (${(r.bytes / 1024).toFixed(1)}KB)` : r.warns ? `Nothing to fix, ${r.warns} to check (${(r.bytes / 1024).toFixed(1)}KB)` : `All ${r.findings.length} checks pass (${(r.bytes / 1024).toFixed(1)}KB)`;
  const rank = { fail: 0, warn: 1, pass: 2 };
  $('#lint-list').innerHTML = [...r.findings].sort((a, b) => rank[a.status] - rank[b.status]).map((f) => `<li data-check="${f.id}" data-status="${f.status}"><span class="${LABEL[f.status][0]}" aria-hidden="true">${LABEL[f.status][1]}</span><span><span class="sr">${LABEL[f.status][2]}: </span>${esc(f.label)}<span class="d">${esc(f.detail)}</span></span></li>`).join('');
}
function loadSample(v) {
  if (v === 'own') { $('#html-input').value = ''; $('#html-input').focus(); runLint(); return; }
  const s = SAMPLES[Number(v)];
  $('#html-input').value = s.html();
  document.querySelector(`input[name="kind"][value="${s.kind}"]`).checked = true;
  runLint();
}
$('#sample').addEventListener('change', (e) => loadSample(e.target.value));
$('#html-input').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(runLint, 150); });
for (const r of document.querySelectorAll('input[name="kind"]')) r.addEventListener('change', runLint);
loadSample('0');

// ---------- Christmas ----------
function renderCutoffs() {
  const packDays = Number($('#pack-days').value);
  const rows = christmasCutoffs({ packDays, sendDaysBefore: 3, counts: D.states });
  $('#cut-table').innerHTML = `<thead><tr><th scope="col">Customers in</th><th scope="col">Australia Post last lodgement</th><th scope="col">Last day to order</th><th scope="col">Reminder goes out</th><th scope="col" class="n">Marketable contacts</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.state}</td><td>${isoLong(r.lodge)}</td><td><strong>${isoLong(r.lastOrder)}</strong></td><td>${isoLong(r.reminder)}</td><td class="n">${fmt(r.count)}</td></tr>`).join('')}</tbody>`;
  $('#cut-sends').innerHTML = reminderSends(rows).map((s) => `<li><strong>${isoLong(s.reminder)}</strong>: to ${s.states.join(', ')} (${fmt(s.count)} contacts). Last day to order: ${isoLong(s.lastOrder)}.</li>`).join('') + `<li>After the last Parcel Post date: Express Post from Tasmania runs to ${isoLong(AUSPOST_FROM_TAS_2026.express)} for most states; a gift-card email covers everyone else.</li>`;
}
$('#pack-days').addEventListener('change', renderCutoffs);
renderCutoffs();
$('#rhythm').innerHTML = D.rhythm.map((r) => `<dt>${esc(r.when)}</dt><dd>${esc(r.what)}</dd>`).join('');

// ---------- Measured ----------
const T = D.tests;
const M = D.mutation;
const Q = D.qa;
const lintBy = Object.fromEntries(D.lint.map((l) => [l.id, l]));
$('#measured-list').innerHTML = [
  `${T.pass} of ${T.tests} tests pass${M ? `; ${M.caught} of ${M.applied} bugs planted one at a time in the code were caught by them` : ''}.`,
  `Flow replay: ${fmt(D.window.events)} events over ${Math.round(D.window.weeks)} weeks through both setups, with Klaviyo's rules for flow filters, trigger filters, re-entry, suppression and ${D.assumptions.smartSendingHours}-hour Smart Sending.`,
  `Basic setup: ${fmt(SB.anyMisfire)} of ${fmt(SB.sends)} emails with a problem. Recommended: ${SR.misfires.pileUp} pile-ups, nothing else. On five generated lists: ${pct(Math.min(...robust.map((r) => r.basicShare)))} to ${pct(Math.max(...robust.map((r) => r.basicShare)))}, against ${Math.max(...robust.map((r) => r.recMisfireExPileUp))} problems apart from ${Math.min(...robust.map((r) => r.recPileUp))} to ${Math.max(...robust.map((r) => r.recPileUp))} pile-ups.`,
  `Template check: the sample newsletter is ${(lintBy.newsletter.bytes / 1024).toFixed(0)}KB and gets clipped by Gmail; the order email with a release banner is flagged; the rebuilt welcome passes all ${lintBy.welcome.findings.length} checks.`,
  `Christmas dates: Australia Post's 2026 Parcel Post lodgement dates from Tasmania, worked back in business days.`,
  Q ? `Site: ${Q.passed} of ${Q.total} checks in headless Chrome, ${Q.axeViolations} accessibility violations (axe-core), desktop and phone.` : 'Site checks: run tools/site-qa.mjs.',
  `Model run: ${(D.runtimeMs / 1000).toFixed(1)} seconds.`,
].map((x) => `<li>${esc(x)}</li>`).join('');
$('#not-measured-list').innerHTML = [
  'Your account. The list, consent records, orders and club are synthetic; every assumption is in the kit.',
  'Which store and club platform you use. Shopify with a club app, Commerce7 and WineDirect send club orders to Klaviyo differently, so the club filter is set once I see your events.',
  'Sales. No revenue uplift is claimed; open and click rates are not modelled.',
  'Deliverability: domain authentication and inbox placement are checked in the audit, not here.',
  'Legal advice. The consent and age checks follow the ACMA\'s and ABAC\'s published guidance and flag questions for you to decide.',
].map((x) => `<li>${esc(x)}</li>`).join('');

document.documentElement.dataset.ready = 'true';
