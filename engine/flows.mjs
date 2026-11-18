// Klaviyo flows and campaigns as data, and a simulator that replays the same events through
// two setups. The rules follow Klaviyo's documented behaviour: flow filters are checked at the
// trigger and again before every email; Smart Sending skips a marketing email if the profile
// received one in the last 16 hours; suppressed (unsubscribed) profiles get no marketing.
import { DAY, hourOf, toDay, WINERY } from './winery.mjs';

export const SMART_SENDING_HOURS = 16;

// Klaviyo wording for each filter and split used below.
export const FILTERS = {
  placedOrderSinceStart0: 'Placed Order zero times since starting this flow',
  canReceiveMarketing: 'Can receive email marketing because person subscribed',
  inMarketable: 'Is in segment "Marketable" (subscribed, consent record, age check)',
  notInFlow7d: 'Has not been in this flow in the last 7 days',
  notActiveClub: 'Properties about someone: club_status is not "active"',
  sourceNotClub: 'Trigger filter: Source Name is not "club"',
  sourceIsClub: 'Trigger filter: Source Name equals "club"',
  noOrdersEver: 'Split: Placed Order zero times over all time',
  hasOrdered: 'Split: Placed Order at least once over all time',
  triggerWeb: 'Split: trigger Source Name equals "web"',
  triggerPos: 'Split: trigger Source Name equals "pos"',
  firstOrder: 'Split: Placed Order equals 1 over all time',
  repeatOrder: 'Split: Placed Order at least 2 over all time',
};

export const AUDIENCES = {
  newsletterList: 'Newsletter list (everyone marked subscribed, including the imported list)',
  marketable: 'Segment: subscribed with a consent record and an age check',
  marketableNonClub: 'Marketable, and club_status is not "active"',
  clubActive: 'Active club members',
};

const at = (iso, hour) => hourOf(toDay(iso), hour);

export const SETUPS = {
  basic: {
    label: 'Basic setup',
    flows: [
      {
        id: 'welcome', name: 'Welcome series', trigger: { kind: 'list', list: 'Newsletter', label: 'Added to Newsletter list' }, reentry: 'once', flowFilters: [],
        steps: [
          { atH: 0, email: { id: 'w1', subject: 'Welcome to the cellar: 10% off your first order', kind: 'marketing', offer: 'firstOrder', smart: false } },
          { atH: 48, email: { id: 'w2', subject: 'Our family and our vineyard', kind: 'marketing', smart: true } },
          { atH: 120, email: { id: 'w3', subject: 'Three wines to start with', kind: 'marketing', smart: true } },
        ],
      },
      {
        id: 'abandoned', name: 'Abandoned checkout', trigger: { kind: 'metric', metric: 'startedCheckout', label: 'Started Checkout' }, reentry: 'always', flowFilters: ['placedOrderSinceStart0'], abandon: true,
        steps: [
          { atH: 4, email: { id: 'a1', subject: 'Your wine is still in the cart', kind: 'marketing', smart: true } },
          { atH: 24, email: { id: 'a2', subject: 'Still deciding? Here is what is in it', kind: 'marketing', smart: true } },
        ],
      },
      {
        id: 'postPurchase', name: 'Post-purchase', trigger: { kind: 'metric', metric: 'placedOrder', label: 'Placed Order' }, reentry: 'always', flowFilters: [], postPurchase: true,
        steps: [
          { atH: 72, email: { id: 'p1', subject: 'Thanks for your online order: how to cellar it', kind: 'marketing', copy: 'online', smart: false } },
          { atH: 336, email: { id: 'p2', subject: 'How was it? Leave a review and reorder', kind: 'marketing', copy: 'online', smart: true } },
        ],
      },
    ],
    campaigns: [
      { id: 'c1', name: 'Spring in the vineyard', sendAt: at('2026-09-24', 9), audience: 'newsletterList' },
      { id: 'c2', name: 'Pinot Noir release', sendAt: at('2026-10-08', 9), audience: 'newsletterList' },
      { id: 'c3', name: 'Spring sale: 15% off mixed dozens', sendAt: at('2026-10-15', 9), audience: 'newsletterList', offer: 'public' },
      { id: 'c4', name: 'Budburst: behind the scenes', sendAt: at('2026-10-22', 9), audience: 'newsletterList' },
      { id: 'c5', name: 'Christmas gift guide', sendAt: at('2026-11-05', 9), audience: 'newsletterList' },
      { id: 'c6', name: 'Summer release preview', sendAt: at('2026-11-12', 9), audience: 'newsletterList' },
    ],
  },
  recommended: {
    label: 'Recommended setup',
    flows: [
      {
        id: 'welcome', name: 'Welcome series', trigger: { kind: 'list', list: 'Newsletter', label: 'Added to Newsletter list' }, reentry: 'once', flowFilters: ['inMarketable', 'notActiveClub'],
        steps: [
          { atH: 0, onlyIf: 'noOrdersEver', email: { id: 'w1', subject: 'Welcome: 10% off your first online order', kind: 'marketing', offer: 'firstOrder', smart: false } },
          { atH: 0, onlyIf: 'hasOrdered', email: { id: 'w1b', subject: 'Welcome to the list: you already know our wine', kind: 'marketing', smart: false } },
          { atH: 48, email: { id: 'w2', subject: 'Our family and our vineyard', kind: 'marketing', smart: true } },
          { atH: 120, onlyIf: 'noOrdersEver', email: { id: 'w3', subject: 'Three wines to start with', kind: 'marketing', smart: true } },
        ],
      },
      {
        id: 'abandoned', name: 'Abandoned checkout', trigger: { kind: 'metric', metric: 'startedCheckout', label: 'Started Checkout' }, reentry: 'always', flowFilters: ['placedOrderSinceStart0', 'inMarketable', 'notInFlow7d'], abandon: true,
        steps: [
          { atH: 4, email: { id: 'a1', subject: 'Your wine is still in the cart', kind: 'marketing', smart: false } },
          { atH: 24, email: { id: 'a2', subject: 'Still deciding? Here is what is in it', kind: 'marketing', smart: true } },
        ],
      },
      {
        id: 'postPurchase', name: 'Post-purchase', trigger: { kind: 'metric', metric: 'placedOrder', label: 'Placed Order', filters: ['sourceNotClub'] }, reentry: 'always', flowFilters: ['inMarketable'], postPurchase: true,
        steps: [
          { atH: 24, onlyIf: 'triggerPos', email: { id: 'p1c', subject: 'Thanks for visiting the cellar door', kind: 'marketing', copy: 'cellar', smart: true } },
          { atH: 72, onlyIf: 'triggerWeb', email: { id: 'p1w', subject: 'Your order: how to store and serve it', kind: 'marketing', copy: 'online', smart: true } },
          { atH: 336, onlyIf: 'firstOrder', email: { id: 'p2f', subject: 'Your second order: what to try next', kind: 'marketing', smart: true } },
          { atH: 336, onlyIf: 'repeatOrder', email: { id: 'p2r', subject: 'How was it? A one-line review helps a small winery', kind: 'marketing', smart: true } },
        ],
      },
      {
        id: 'clubShipment', name: 'Club shipment', trigger: { kind: 'metric', metric: 'placedOrder', label: 'Placed Order', filters: ['sourceIsClub'] }, reentry: 'always', flowFilters: ['canReceiveMarketing'],
        steps: [
          { atH: 48, email: { id: 'k1', subject: 'Your club case is on its way: tasting notes inside', kind: 'marketing', copy: 'club', smart: false } },
        ],
      },
      {
        id: 'clubWelcome', name: 'Club welcome', trigger: { kind: 'metric', metric: 'clubJoined', label: 'Joined club (from the club platform)' }, reentry: 'once', flowFilters: [],
        steps: [{ atH: 0, email: { id: 'j1', subject: 'Welcome to the club: how your cases work', kind: 'marketing', copy: 'club', smart: false } }],
      },
    ],
    campaigns: [
      { id: 'c1', name: 'Spring in the vineyard', sendAt: at('2026-09-24', 9), audience: 'marketable' },
      { id: 'c2', name: 'Pinot Noir release', sendAt: at('2026-10-08', 9), audience: 'marketable' },
      { id: 'c3', name: 'Spring sale: 15% off mixed dozens', sendAt: at('2026-10-15', 9), audience: 'marketableNonClub', offer: 'public' },
      { id: 'c4', name: 'Budburst: behind the scenes', sendAt: at('2026-10-22', 9), audience: 'marketable' },
      { id: 'c5', name: 'Christmas gift guide', sendAt: at('2026-11-05', 9), audience: 'marketable' },
      { id: 'c6', name: 'Summer release: members first', sendAt: at('2026-11-12', 9), audience: 'clubActive' },
      { id: 'c6b', name: 'Summer release: register interest', sendAt: at('2026-11-12', 10), audience: 'marketableNonClub' },
    ],
  },
};

export const MISFIRES = {
  noConsentRecord: { label: 'Marketing email without a consent record', why: 'The Spam Act needs consent the business can prove. Shoppers who never ticked the box, and an imported list with no record of how it was collected, have none on file.' },
  noAgeCheck: { label: 'Alcohol marketing to someone never age-checked', why: 'The ABAC code asks alcohol marketers to use available age restriction controls. A sign-up box saying "I am 18 or over" is one.' },
  boughtSinceTrigger: { label: 'Cart reminder after they had already bought', why: 'The flow filter that removes buyers is missing or bypassed.' },
  clubShipmentAsPurchase: { label: 'Club shipment treated as a new online order', why: 'Club cases arrive as Placed Order events; without a source filter every member gets "thanks for your order" emails each release.' },
  cellarDoorAsOnline: { label: 'Cellar-door sale thanked as an online order', why: 'Shopify POS sales also arrive as Placed Order. They need their own copy, split on Source Name.' },
  welcomeOfferToCustomer: { label: 'First-order discount sent to an existing customer or member', why: 'People who opt in at checkout, at the cellar door or through the club already buy. A first-order code teaches them to wait for one.' },
  clubDiscountClash: { label: 'Public discount sent to a club member', why: 'A 15% public sale matches the club discount members pay for.' },
  pileUp: { label: 'Third email in 24 hours', why: 'Flows with Smart Sending off stacked on a campaign.' },
};

function prepare(world, events) {
  const P = new Map(world.profiles.map((p) => [p.id, p]));
  const orders = new Map(); // profile -> sorted [{t, source}]
  for (const p of world.profiles) orders.set(p.id, p.orders.map((o) => ({ t: hourOf(o.day, o.hour), source: o.source })));
  for (const ev of events) if (ev.type === 'placedOrder' && ev.recovered) orders.get(ev.profile).push({ t: ev.t, source: ev.source });
  for (const arr of orders.values()) arr.sort((a, b) => a.t - b.t);
  const unsubAt = new Map();
  for (const p of world.profiles) if (p.unsubDay !== undefined) unsubAt.set(p.id, hourOf(p.unsubDay, 20));
  return { P, orders, unsubAt };
}

const countOrders = (arr, from, to) => { let n = 0; for (const o of arr) if (o.t > from && o.t <= to) n++; return n; };
const ordersBefore = (arr, t) => countOrders(arr, -Infinity, t);

function makeCtx(world, events) {
  const { P, orders, unsubAt } = prepare(world, events);
  const simStartH = hourOf(toDay(world.assumptions.simStart));
  const ctx = {
    P, orders,
    exists: (p, t) => p.joinDay * DAY <= t || ordersBefore(orders.get(p.id), t) > 0,
    unsubscribed: (p, t) => unsubAt.has(p.id) && unsubAt.get(p.id) <= t,
    subscribed: (p, t) => {
      if (ctx.unsubscribed(p, t)) return false;
      if (p.consent === 'never') return false;
      if (p.joinDay * DAY > t + 0.5) return false; // not subscribed yet
      return true;
    },
    clubActive: (p, t) => !!p.club && p.club.joinDay * DAY <= t && t < p.club.leaveDay * DAY,
    hasRecord: (p) => !!p.consentRecord && p.consentRecord !== 'import_no_record',
  };
  ctx.audience = {
    newsletterList: (p, t) => ctx.subscribed(p, t),
    marketable: (p, t) => ctx.subscribed(p, t) && ctx.hasRecord(p) && p.ageCheck !== 'none',
    marketableNonClub: (p, t) => ctx.audience.marketable(p, t) && !ctx.clubActive(p, t),
    clubActive: (p, t) => ctx.subscribed(p, t) && ctx.clubActive(p, t),
  };
  ctx.simStartH = simStartH;
  return ctx;
}

function filterOk(id, ctx, p, entry, t) {
  const arr = ctx.orders.get(p.id);
  switch (id) {
    case 'placedOrderSinceStart0': return countOrders(arr, entry.t, t) === 0;
    case 'canReceiveMarketing': return ctx.subscribed(p, t);
    case 'inMarketable': return ctx.audience.marketable(p, t);
    case 'notActiveClub': return !ctx.clubActive(p, t);
    case 'notInFlow7d': return true; // checked at entry
    default: throw new Error(`unknown filter ${id}`);
  }
}

function splitOk(id, ctx, p, entry, t) {
  const n = ordersBefore(ctx.orders.get(p.id), t);
  switch (id) {
    case undefined: return true;
    case 'noOrdersEver': return n === 0;
    case 'hasOrdered': return n > 0;
    case 'triggerWeb': return entry.ev.source === 'web';
    case 'triggerPos': return entry.ev.source === 'pos';
    case 'firstOrder': return ordersBefore(ctx.orders.get(p.id), entry.ev.t) === 1;
    case 'repeatOrder': return ordersBefore(ctx.orders.get(p.id), entry.ev.t) >= 2;
    default: throw new Error(`unknown split ${id}`);
  }
}

function triggerOk(flow, ev) {
  for (const f of flow.trigger.filters || []) {
    if (f === 'sourceNotClub' && ev.source === 'club') return false;
    if (f === 'sourceIsClub' && ev.source !== 'club') return false;
  }
  return true;
}

export function classify(ctx, p, t, msg, entry) {
  const out = [];
  if (msg.kind !== 'marketing') return out;
  if (!ctx.subscribed(p, t) || !ctx.hasRecord(p)) out.push('noConsentRecord');
  if (p.ageCheck === 'none') out.push('noAgeCheck');
  if (entry && msg.flow?.abandon && countOrders(ctx.orders.get(p.id), entry.t, t) > 0) out.push('boughtSinceTrigger');
  if (entry && msg.flow?.postPurchase && entry.ev.source === 'club') out.push('clubShipmentAsPurchase');
  if (entry && msg.copy === 'online' && entry.ev.source === 'pos') out.push('cellarDoorAsOnline');
  if (msg.offer === 'firstOrder' && (ordersBefore(ctx.orders.get(p.id), t) > 0 || ctx.clubActive(p, t))) out.push('welcomeOfferToCustomer');
  if (msg.offer === 'public' && ctx.clubActive(p, t)) out.push('clubDiscountClash');
  return out;
}

export function simulate(world, events, setup, opts = {}) {
  const smartH = opts.smartSendingHours ?? SMART_SENDING_HOURS;
  const ctx = makeCtx(world, events);
  const endH = hourOf(world.endDay);
  const candidates = [];
  const lastEntry = new Map();
  for (const flow of setup.flows) {
    for (const ev of events) {
      const matches = flow.trigger.kind === 'list' ? ev.type === 'subscribed' && ev.list === flow.trigger.list : ev.type === flow.trigger.metric;
      if (!matches || !triggerOk(flow, ev)) continue;
      const p = ctx.P.get(ev.profile);
      const key = `${flow.id}|${p.id}`;
      const prev = lastEntry.get(key);
      if (flow.reentry === 'once' && prev !== undefined) continue;
      if (flow.flowFilters.includes('notInFlow7d') && prev !== undefined && ev.t - prev < 7 * DAY) continue;
      const entry = { flow, ev, t: ev.t, alive: true };
      if (!flow.flowFilters.every((f) => filterOk(f, ctx, p, entry, ev.t))) continue;
      lastEntry.set(key, ev.t);
      for (const step of flow.steps) {
        const t = ev.t + step.atH;
        if (t < endH) candidates.push({ t, p, entry, step, msg: { ...step.email, flow } });
      }
    }
  }
  for (const c of setup.campaigns) {
    for (const p of world.profiles) {
      if (!ctx.exists(p, c.sendAt)) continue;
      if (ctx.audience[c.audience](p, c.sendAt)) candidates.push({ t: c.sendAt, p, campaign: c, msg: { id: c.id, subject: c.name, kind: 'marketing', offer: c.offer, smart: true } });
    }
  }
  candidates.sort((a, b) => a.t - b.t || (a.campaign ? 1 : 0) - (b.campaign ? 1 : 0));
  const lastMarketing = new Map();
  const recent = new Map();
  const sends = [];
  const skipped = { suppressed: 0, flowFilter: 0, split: 0, smartSending: 0 };
  const smartSkips = {};
  for (const c of candidates) {
    const { p, t, msg, entry, step } = c;
    if (ctx.unsubscribed(p, t)) { skipped.suppressed++; continue; }
    if (entry) {
      if (!entry.alive) { skipped.flowFilter++; continue; }
      if (!entry.flow.flowFilters.every((f) => filterOk(f, ctx, p, entry, t))) { entry.alive = false; skipped.flowFilter++; continue; }
      if (!splitOk(step.onlyIf, ctx, p, entry, t)) { skipped.split++; continue; }
    }
    if (msg.smart && lastMarketing.has(p.id) && t - lastMarketing.get(p.id) < smartH) { skipped.smartSending++; smartSkips[msg.id] = (smartSkips[msg.id] || 0) + 1; continue; }
    const misfires = classify(ctx, p, t, msg, entry);
    const window = (recent.get(p.id) || []).filter((x) => t - x < 24);
    if (window.length >= 2) misfires.push('pileUp');
    window.push(t);
    recent.set(p.id, window);
    lastMarketing.set(p.id, t);
    sends.push({ t, profile: p.id, source: entry ? entry.flow.id : 'campaign', id: msg.id, subject: msg.subject, misfires });
  }
  const out = summarize(world, setup, sends, skipped, ctx);
  out.smartSkips = smartSkips;
  return out;
}

function summarize(world, setup, sends, skipped, ctx) {
  const misfires = {};
  const profilesHit = {};
  for (const k of Object.keys(MISFIRES)) { misfires[k] = 0; profilesHit[k] = new Set(); }
  const bySource = {};
  const byEmail = {};
  for (const s of sends) {
    bySource[s.source] = (bySource[s.source] || 0) + 1;
    byEmail[s.id] = (byEmail[s.id] || 0) + 1;
    for (const m of s.misfires) { misfires[m]++; profilesHit[m].add(s.profile); }
  }
  const anyMisfire = sends.filter((s) => s.misfires.length).length;
  const reached = new Set(sends.map((s) => s.profile)).size;
  return {
    label: setup.label,
    sends: sends.length,
    anyMisfire,
    reached,
    weeks: (hourOf(world.endDay) - ctx.simStartH) / (7 * DAY),
    bySource,
    byEmail,
    misfires,
    profilesHit: Object.fromEntries(Object.entries(profilesHit).map(([k, v]) => [k, v.size])),
    skipped,
    log: sends,
  };
}

export const SIM_WINDOW = () => ({ start: WINERY.simStart, end: WINERY.asOf });
