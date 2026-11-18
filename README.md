# Klaviyo plan for a Tasmanian family winery

Prepared by Santiago.

A static, single-page demo. A synthetic winery list (9,600 contacts: cellar-door visitors, online customers, a wine club, an imported older list and market sign-ups) produces eight weeks of Klaviyo events: sign-ups, started checkouts, orders with their source (web, cellar-door POS, club) and unsubscribes. The same events run through two setups, a basic one built from Klaviyo's templates and a recommended one, and every email is checked for problems. The page also shows the flows in Klaviyo's filter wording, segments, a template check that runs in the browser, and Christmas last-order dates per state.

Deploy the folder as-is (Vercel: framework none, no build, output `.`). `vercel.json` sends `X-Robots-Tag: noindex, nofollow` and the page carries a robots noindex tag.

## Measured

- Engine: 36 of 36 tests pass; 26 of 26 bugs planted one at a time were caught by the tests.
- Flow replay: 3,518 events from 2026-09-21 to 2026-11-16, with Klaviyo's documented behaviour for flow filters (checked at entry and before every email), trigger filters, list-triggered re-entry, suppression after unsubscribe and the 16-hour Smart Sending window.
- Basic setup: 13,041 of 41,898 marketing emails (31%) with at least one problem: 10,765 without a consent record (2,143 people), 692 club cases thanked as online orders, 399 cellar-door sales thanked as online orders, 741 public discounts to club members, 140 first-order codes to existing customers.
- Recommended setup: 30,402 emails; 4 third-email-in-24-hours pile-ups and no other problem.
- Five differently seeded lists: basic 31% to 32% of emails with a problem; recommended 0 problems apart from 2 to 5 pile-ups.
- Template check: sample newsletter 115.7KB (over Gmail's 102KB clip); order email with a release banner flagged; rebuilt welcome passes all 12 checks.
- Christmas dates: Australia Post's 2026 Parcel Post lodgement dates for items sent from Tasmania (metro), worked back in business days.
- Site: 36 of 36 headless-Chrome checks pass (customer timelines, list bar, tables, template check, cut-off controls, layout at 390px); 0 axe-core violations, desktop and mobile.
- Model run time: 0.4 s.

## Not measured

- The real account. Contacts, consent records, age checks, orders and the club are synthetic; every assumption is in `src/engine/winery.mjs`.
- The store and club platform. Shopify with a club app, Commerce7 and WineDirect send club orders to Klaviyo differently; the club filter is set from the real events.
- Revenue, open and click rates. No uplift is claimed.
- Deliverability (domain authentication, inbox placement). Checked in the audit, not modelled here.
- Legal advice. Consent and age checks follow the ACMA's and ABAC's published guidance and flag questions; they do not decide them.
