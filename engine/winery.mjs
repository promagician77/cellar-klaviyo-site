// A synthetic Tasmanian family winery: 3 years of customers, consent records and orders,
// and an 8-week stream of the events Klaviyo flows react to. Every number here is an
// assumption that the real Klaviyo and store exports replace.
import { mulberry32, pickWeighted, normal } from './rng.mjs';

export const DAY = 24; // hours
export const WINERY = {
  seed: 7351,
  historyStart: '2023-11-20',
  asOf: '2026-11-16', // last full day of data
  simStart: '2026-09-21', // 8-week flow simulation window ends at asOf
  profiles: 9600,
  clubShipments: ['02-16', '05-18', '08-17', '11-09'],
  clubSkipRate: 0.06,
  checkoutOptInRate: 0.55,
  abandonedPerOrder: 1.3, // abandoned web checkouts per completed web order (known email only)
};

export const GROUPS = [
  { id: 'cellar', label: 'Cellar-door visitors', share: 0.41 },
  { id: 'online', label: 'Online customers', share: 0.265 },
  { id: 'club', label: 'Wine club members', share: 0.075 },
  { id: 'clubLapsed', label: 'Former club members', share: 0.03 },
  { id: 'legacy', label: 'Imported older list', share: 0.185 },
  { id: 'events', label: 'Markets and events', share: 0.035 },
];

const STATES = {
  cellar: [['TAS', 0.3], ['VIC', 0.26], ['NSW', 0.22], ['QLD', 0.1], ['SA', 0.04], ['WA', 0.05], ['ACT', 0.025], ['NT', 0.005]],
  other: [['TAS', 0.36], ['VIC', 0.24], ['NSW', 0.19], ['QLD', 0.09], ['SA', 0.04], ['WA', 0.05], ['ACT', 0.025], ['NT', 0.005]],
};
// Month multipliers (Jan..Dec): web orders peak before Christmas and at end of financial year;
// cellar-door visits follow Tasmania's summer and Easter tourism.
export const SEASON = {
  web: [0.8, 0.8, 0.9, 0.9, 1.0, 1.25, 0.9, 0.9, 1.1, 1.0, 1.4, 2.0],
  pos: [1.8, 1.5, 1.4, 1.3, 0.7, 0.6, 0.6, 0.6, 0.8, 1.0, 1.1, 1.3],
};
const VALUE = { web: [165, 0.45], pos: [85, 0.5], club: [290, 0.12] };

export const toDay = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(WINERY.historyStart + 'T00:00:00Z')) / 86400000);
export const fromDay = (d) => new Date(Date.parse(WINERY.historyStart + 'T00:00:00Z') + d * 86400000).toISOString().slice(0, 10);
const monthOf = (d) => new Date(Date.parse(WINERY.historyStart + 'T00:00:00Z') + d * 86400000).getUTCMonth();

function seasonalDay(rand, from, to, curve) {
  // Rejection-sample a day in [from, to) weighted by the month curve.
  const max = Math.max(...curve);
  for (let i = 0; i < 200; i++) {
    const d = from + Math.floor(rand() * Math.max(1, to - from));
    if (rand() * max < curve[monthOf(d)]) return d;
  }
  return from;
}

function clubDays(from, to) {
  const out = [];
  const y0 = Number(WINERY.historyStart.slice(0, 4));
  for (let y = y0; y <= y0 + 4; y++) {
    for (const md of WINERY.clubShipments) {
      const d = toDay(`${y}-${md}`);
      if (d >= from && d < to) out.push(d);
    }
  }
  return out;
}

function value(rand, kind) {
  const [median, sd] = VALUE[kind];
  return Math.round(median * Math.exp(sd * normal(rand)));
}

// Profile fields mirror what Klaviyo would hold: consent status and how it was recorded,
// whether an age check exists, state, club status, and order history with source names.
export function buildWinery(opts = {}) {
  const A = { ...WINERY, ...opts };
  const rand = mulberry32(A.seed);
  const end = toDay(A.asOf) + 1;
  const profiles = [];
  for (let i = 0; i < A.profiles; i++) {
    const group = pickWeighted(rand, GROUPS.map((g) => [g.id, g.share]));
    const p = { id: `p${String(i).padStart(5, '0')}`, group, state: pickWeighted(rand, group === 'cellar' ? STATES.cellar : STATES.other), orders: [], club: null };
    let channelWeb = 0.85;
    let cadence = 150 * Math.exp(0.45 * normal(rand));
    let stay = 0.55 + 0.35 * rand();
    if (group === 'cellar') {
      p.joinDay = seasonalDay(rand, 0, end, SEASON.pos);
      p.consent = rand() < 0.6 ? 'subscribed' : 'never';
      p.consentRecord = p.consent === 'subscribed' ? 'cellar_form' : null;
      p.ageCheck = 'served_at_cellar';
      channelWeb = p.state === 'TAS' ? 0.45 : 0.9;
      if (rand() < 0.72) p.orders.push({ day: p.joinDay, hour: 11 + Math.floor(rand() * 6), source: 'pos', value: value(rand, 'pos') });
      stay *= 0.85;
    } else if (group === 'online') {
      p.joinDay = seasonalDay(rand, 0, end, SEASON.web);
      const optIn = rand() < A.checkoutOptInRate;
      p.consent = optIn ? 'subscribed' : 'never';
      p.consentRecord = optIn ? 'checkout' : null;
      p.ageCheck = 'checkout_18';
      p.orders.push({ day: p.joinDay, hour: 8 + Math.floor(rand() * 14), source: 'web', value: value(rand, 'web'), optIn });
    } else if (group === 'club' || group === 'clubLapsed') {
      p.joinDay = Math.floor(rand() * Math.max(1, end - (group === 'club' ? 7 : 120)));
      p.consent = 'subscribed';
      p.consentRecord = 'club_form';
      p.ageCheck = 'form_18';
      cadence *= 1.6;
      const leaveDay = group === 'clubLapsed' ? p.joinDay + 90 + Math.floor(rand() * Math.max(1, end - p.joinDay - 90)) : end;
      p.club = { status: group === 'club' ? 'active' : 'cancelled', joinDay: p.joinDay, leaveDay: Math.min(leaveDay, end) };
      for (const d of clubDays(p.joinDay + 1, p.club.leaveDay)) {
        if (rand() < A.clubSkipRate) continue;
        p.orders.push({ day: d, hour: 6, source: 'club', value: value(rand, 'club') });
      }
    } else if (group === 'legacy') {
      p.joinDay = 0;
      p.consent = 'subscribed'; // imported as subscribed from an older list
      p.consentRecord = 'import_no_record';
      p.ageCheck = 'none';
      if (rand() < 0.3) p.orders.push({ day: Math.floor(rand() * end), hour: 10 + Math.floor(rand() * 8), source: rand() < 0.6 ? 'web' : 'pos', value: value(rand, 'web') });
      stay *= 0.6;
    } else {
      p.joinDay = seasonalDay(rand, 0, end, SEASON.pos);
      p.consent = 'subscribed';
      p.consentRecord = 'event_form';
      p.ageCheck = rand() < 0.7 ? 'form_18' : 'none';
      if (rand() < 0.35) p.orders.push({ day: Math.min(end - 1, p.joinDay + Math.floor(rand() * 60)), hour: 9 + Math.floor(rand() * 12), source: 'web', value: value(rand, 'web') });
    }
    // Repeat orders: a renewal process at the customer's own rhythm, with seasonal gift orders on top.
    p.cadence = Math.round(cadence);
    const nonClub = p.orders.filter((o) => o.source !== 'club');
    if (nonClub.length) {
      let last = nonClub[0].day;
      while (rand() < stay) {
        const gap = Math.max(14, Math.round(cadence * Math.exp(0.28 * normal(rand))));
        last += gap;
        if (last >= end) break;
        const src = rand() < channelWeb ? 'web' : 'pos';
        if (src === 'pos' && SEASON.pos[monthOf(last)] < 0.8 && rand() < 0.5) continue; // quiet season: visit skipped
        p.orders.push({ day: last, hour: 8 + Math.floor(rand() * 14), source: src, value: value(rand, src === 'web' ? 'web' : 'pos') });
      }
      if (rand() < 0.18) {
        // a Christmas gift order in one of the seasons they were active
        const y = 2023 + Math.floor(rand() * 3);
        const d = toDay(`${y}-12-01`) + Math.floor(rand() * 16);
        if (d > nonClub[0].day && d < end) p.orders.push({ day: d, hour: 19, source: 'web', value: value(rand, 'web') });
      }
    }
    p.orders.sort((a, b) => a.day - b.day || a.hour - b.hour);
    // Some subscribers unsubscribed along the way (never before they joined).
    if (p.consent === 'subscribed' && rand() < (group === 'legacy' ? 0.09 : 0.04)) {
      p.unsubDay = p.joinDay + Math.floor(rand() * Math.max(1, end - p.joinDay));
      if (p.unsubDay < end) p.consent = 'unsubscribed';
      else delete p.unsubDay;
    }
    profiles.push(p);
  }
  return { assumptions: A, profiles, endDay: end };
}

// Hour stamps in the simulation are hours since historyStart.
export const hourOf = (day, hour = 0) => day * DAY + hour;

// The events Klaviyo would receive during the simulation window: list subscriptions,
// started checkouts, placed orders (with source name) and unsubscribes.
export function simEvents(w, opts = {}) {
  const A = { ...w.assumptions, ...opts };
  const rand = mulberry32(A.seed + 99);
  const s = toDay(A.simStart);
  const e = w.endDay;
  const events = [];
  for (const p of w.profiles) {
    if (p.joinDay >= s && p.joinDay < e && p.consentRecord && p.consentRecord !== 'import_no_record') {
      const first = p.orders[0];
      const hour = p.consentRecord === 'checkout' && first ? first.hour : p.consentRecord === 'club_form' ? 10 : 9 + Math.floor(rand() * 9);
      events.push({ t: hourOf(p.joinDay, hour) + (p.consentRecord === 'checkout' ? 0.02 : 0), type: 'subscribed', profile: p.id, list: 'Newsletter', via: p.consentRecord });
    }
    if (p.club && p.club.joinDay >= s && p.club.joinDay < e) events.push({ t: hourOf(p.club.joinDay, 10), type: 'clubJoined', profile: p.id });
    for (const o of p.orders) {
      if (o.day < s || o.day >= e) continue;
      const t = hourOf(o.day, o.hour);
      if (o.source === 'web') events.push({ t: t - 0.3, type: 'startedCheckout', profile: p.id, value: o.value, completed: true });
      events.push({ t, type: 'placedOrder', profile: p.id, source: o.source, value: o.value });
    }
    if (p.unsubDay !== undefined && p.unsubDay >= s && p.unsubDay < e) events.push({ t: hourOf(p.unsubDay, 20), type: 'unsubscribed', profile: p.id });
  }
  // Abandoned checkouts by known shoppers: some come back and buy on their own within two days.
  const webOrders = events.filter((x) => x.type === 'placedOrder' && x.source === 'web').length;
  const shoppers = w.profiles.filter((p) => p.group !== 'legacy' || p.orders.length);
  const n = Math.round(webOrders * A.abandonedPerOrder);
  for (let i = 0; i < n; i++) {
    const p = shoppers[Math.floor(rand() * shoppers.length)];
    const day = seasonalDay(rand, s, e, SEASON.web);
    const t = hourOf(day, 7 + Math.floor(rand() * 16)) + rand();
    const v = value(rand, 'web');
    events.push({ t, type: 'startedCheckout', profile: p.id, value: v, completed: false });
    const r = rand();
    const back = r < 0.22 ? 0.5 + rand() * 3.5 : r < 0.34 ? 4 + rand() * 44 : null; // hours until they buy anyway
    if (back !== null && t + back < hourOf(e)) events.push({ t: t + back, type: 'placedOrder', profile: p.id, source: 'web', value: v, recovered: true });
  }
  events.sort((a, b) => a.t - b.t);
  return events;
}
