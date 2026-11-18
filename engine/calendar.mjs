// Christmas from Tasmania: the last day to order online in each state, worked back from
// Australia Post's 2026 Parcel Post lodgement dates for items sent from Tasmania (metro).
// Couriers differ; replace these with your carrier's dates.

export const AUSPOST_FROM_TAS_2026 = {
  source: 'Australia Post, Christmas lodgement dates 2026: Parcel Post sent from Tasmania (metro)',
  parcel: { NSW: '2026-12-21', ACT: '2026-12-21', VIC: '2026-12-21', QLD: '2026-12-18', SA: '2026-12-21', WA: '2026-12-16', TAS: '2026-12-22', NT: '2026-12-14' },
  express: '2026-12-23',
};

const parse = (iso) => new Date(iso + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);
const isWeekend = (d) => d.getUTCDay() === 0 || d.getUTCDay() === 6;

// Step back n business days (Mon-Fri) from a date.
export function minusBusinessDays(isoDate, n) {
  const d = parse(isoDate);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() - 1);
    if (!isWeekend(d)) left--;
  }
  return iso(d);
}

export function weekday(isoDate) {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][parse(isoDate).getUTCDay()];
}

// packDays: business days between an order and lodging it. sendDaysBefore: the reminder goes this many days earlier.
export function christmasCutoffs({ packDays = 2, sendDaysBefore = 3, counts = {} } = {}) {
  return Object.entries(AUSPOST_FROM_TAS_2026.parcel)
    .map(([state, lodge]) => {
      const lastOrder = minusBusinessDays(lodge, packDays);
      const reminder = iso(new Date(parse(lastOrder).getTime() - sendDaysBefore * 86400000));
      return { state, lodge, lastOrder, reminder, count: counts[state] || 0 };
    })
    .sort((a, b) => a.lastOrder.localeCompare(b.lastOrder) || a.state.localeCompare(b.state));
}

// Group states that share a last-order date into one campaign each.
export function reminderSends(rows) {
  const by = new Map();
  for (const r of rows) {
    const k = r.lastOrder;
    if (!by.has(k)) by.set(k, { lastOrder: k, reminder: r.reminder, states: [], count: 0 });
    const g = by.get(k);
    g.states.push(r.state);
    g.count += r.count;
  }
  return [...by.values()].sort((a, b) => a.lastOrder.localeCompare(b.lastOrder));
}

// A simple monthly rhythm for the year, in southern-hemisphere seasons.
export const RHYTHM = [
  { when: 'Every month', what: 'Two campaigns to the Marketable segment: one story (vineyard, winemaking, people), one wine (release, pairing, a mixed dozen).' },
  { when: 'Each club release', what: 'Members first, a week ahead; then the public, without the member price.' },
  { when: 'Late November to the cut-offs', what: 'Gift guide, then one "last day to order" email per group of states.' },
  { when: 'January to April', what: 'Cellar-door season: an opt-in tablet at the tasting bench, then a "wines you tasted, delivered" email to mainland visitors.' },
  { when: 'Vintage (March to April)', what: 'Harvest notes from the vineyard; no offer needed.' },
  { when: 'June', what: 'End of financial year and winter reds: mixed dozens.' },
];
