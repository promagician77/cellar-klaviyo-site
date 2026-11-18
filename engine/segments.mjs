// Segments in Klaviyo's own terms, counted on the model list, and a test of two ways to time
// a reorder email: a fixed "90 days since last order" rule against each customer's own rhythm.
import { toDay } from './winery.mjs';

const nonClub = (p, beforeDay = Infinity) => p.orders.filter((o) => o.source !== 'club' && o.day < beforeDay);
const subscribedOn = (p, day) => p.joinDay <= day && p.consent !== 'never' && !(p.unsubDay !== undefined && p.unsubDay <= day);
export const isMarketable = (p, day) => subscribedOn(p, day) && !!p.consentRecord && p.consentRecord !== 'import_no_record' && p.ageCheck !== 'none';
const clubActive = (p, day) => !!p.club && p.club.joinDay <= day && day < p.club.leaveDay;

// Klaviyo's "Average time between orders": span between first and last order over the gaps.
export function avgGap(orders) {
  if (orders.length < 2) return null;
  return (orders[orders.length - 1].day - orders[0].day) / (orders.length - 1);
}

export const SEGMENTS = [
  { id: 'marketable', label: 'Marketable', klaviyo: 'Can receive email marketing because person subscribed AND consent_source is set AND consent_source is not "import" AND age_confirmed is true', use: 'Every campaign starts here.', test: (p, d) => isMarketable(p, d) },
  { id: 'clubActive', label: 'Active club members', klaviyo: 'Properties about someone: club_status equals "active" (synced from the club platform)', use: 'Member-only releases; excluded from public discounts and first-order offers.', test: (p, d) => clubActive(p, d) },
  { id: 'clubLapsed', label: 'Left the club in the last 12 months', klaviyo: 'club_status equals "cancelled" AND club_cancelled_date is in the last 365 days', use: 'A rejoin offer timed to the next release.', test: (p, d) => !!p.club && p.club.status === 'cancelled' && p.club.leaveDay <= d && d - p.club.leaveDay < 365 && isMarketable(p, d) },
  { id: 'importHold', label: 'Imported list with no consent record', klaviyo: 'consent_source equals "import" AND can receive email marketing', use: 'Hold. Not emailed until consent is confirmed another way; an email asking for consent is itself a marketing message.', test: (p, d) => p.consentRecord === 'import_no_record' && subscribedOn(p, d) },
  { id: 'neverSubscribedBuyers', label: 'Customers who never opted in', klaviyo: 'Can receive email marketing because person never subscribed AND Placed Order at least once over all time', use: 'Order and delivery emails only, from the store. An opt-in box at checkout and the cellar door grows this group into subscribers.', test: (p, d) => p.consent === 'never' && p.orders.some((o) => o.day <= d) },
  { id: 'firstTime', label: 'First-time buyers, 30 to 120 days ago', klaviyo: 'Placed Order equals 1 over all time AND Placed Order at least once between 30 and 120 days ago AND in Marketable AND not an active club member', use: 'The second order is the hardest; this is who it is for.', test: (p, d) => { const o = nonClub(p, d + 1); return o.length === 1 && d - o[0].day >= 30 && d - o[0].day <= 120 && isMarketable(p, d) && !clubActive(p, d); } },
  { id: 'clubProspects', label: 'Repeat buyers outside the club', klaviyo: 'Placed Order at least 2 in the last 365 days AND club_status is not "active" AND in Marketable', use: 'Club invitations: they already buy like members.', test: (p, d) => nonClub(p, d + 1).filter((o) => d - o.day < 365).length >= 2 && !clubActive(p, d) && isMarketable(p, d) },
  { id: 'dueReorder', label: 'Due to reorder, by their own rhythm', klaviyo: 'Predictive analytics: Expected date of next order is in the next 14 days (or custom: days since last order between 0.8x and 2x average time between orders)', use: 'A reorder note when it is their time, not the calendar\'s.', test: (p, d) => { const o = nonClub(p, d + 1); const g = avgGap(o); if (!g) return false; const since = d - o[o.length - 1].day; return since >= 0.8 * g && since <= 2 * g && isMarketable(p, d) && !clubActive(p, d); } },
  { id: 'lapsing', label: 'Lapsing customers', klaviyo: 'Days since last order is more than 2x average time between orders AND less than 730 days AND in Marketable', use: 'A win-back with news, not a discount first.', test: (p, d) => { const o = nonClub(p, d + 1); const g = avgGap(o); if (!g) return false; const since = d - o[o.length - 1].day; return since > 2 * g && since < 730 && isMarketable(p, d) && !clubActive(p, d); } },
  { id: 'cellarOnly', label: 'Cellar-door buyers who never ordered online', klaviyo: 'Placed Order at least once where Source Name equals "pos" AND Placed Order zero times where Source Name equals "web" AND in Marketable', use: 'Mainland visitors: "the wines you tasted, delivered".', test: (p, d) => { const o = p.orders.filter((x) => x.day <= d); return o.some((x) => x.source === 'pos') && !o.some((x) => x.source === 'web') && isMarketable(p, d); } },
];

export function segmentCounts(world, day = world.endDay - 1) {
  return SEGMENTS.map((s) => ({ id: s.id, label: s.label, klaviyo: s.klaviyo, use: s.use, count: world.profiles.filter((p) => s.test(p, day)).length }));
}

export function stateCounts(world, day = world.endDay - 1) {
  const out = {};
  for (const p of world.profiles) if (isMarketable(p, day)) out[p.state] = (out[p.state] || 0) + 1;
  return out;
}

// Pick an audience at day T0, then look at who placed a non-club order in the following window.
export function reorderTiming(world, { windowDays = 60 } = {}) {
  const end = world.endDay;
  const t0 = end - windowDays;
  const customers = world.profiles.filter((p) => nonClub(p, t0).length && !clubActive(p, t0));
  const ordered = (p) => p.orders.some((o) => o.source !== 'club' && o.day >= t0 && o.day < end);
  const rules = {
    all: { label: 'Every past customer', pick: () => true },
    fixed: { label: 'Last order 90 to 365 days ago', pick: (p) => { const o = nonClub(p, t0); const since = t0 - o[o.length - 1].day; return since >= 90 && since <= 365; } },
    rhythm: { label: 'Due by their own rhythm', pick: (p) => { const o = nonClub(p, t0); const g = avgGap(o); if (!g) return false; const since = t0 - o[o.length - 1].day; return since >= 0.8 * g && since <= 2 * g; } },
  };
  const totalOrdered = customers.filter(ordered).length;
  const out = { windowDays, t0, customers: customers.length, totalOrdered, rules: {} };
  for (const [k, r] of Object.entries(rules)) {
    const picked = customers.filter(r.pick);
    const hits = picked.filter(ordered).length;
    out.rules[k] = { label: r.label, size: picked.length, ordered: hits, rate: picked.length ? hits / picked.length : 0, share: totalOrdered ? hits / totalOrdered : 0 };
  }
  return out;
}

export const segmentDay = (iso) => toDay(iso);
