// Three sample emails for the template check. They are written for this demo (no real brand);
// the first two carry the faults most often found in a basic setup.

const WINES = [
  ['Sparkling NV', 'Fine bead, green apple, brioche', 48], ['Riesling 2025', 'Lime, slate, bright acidity', 34],
  ['Pinot Gris 2025', 'Pear and spice, gentle texture', 36], ['Chardonnay 2024', 'White peach, cashew, long finish', 45],
  ['Rosé 2025', 'Strawberry, dry and crisp', 32], ['Pinot Noir 2024', 'Cherry, forest floor, fine tannin', 55],
  ['Reserve Pinot Noir 2023', 'Dark cherry, spice, built to cellar', 85], ['Late Harvest Riesling', 'Honey, apricot, citrus peel', 30],
  ['Blanc de Blancs 2019', 'Six years on lees, citrus and toast', 75], ['Méthode Rosé NV', 'Raspberry, cream, fine mousse', 52],
  ['Gewürztraminer 2025', 'Lychee, rose, ginger', 33], ['Cabernet Franc 2024', 'Raspberry leaf, graphite', 42],
];

function heavyBlock([name, note, price], i) {
  // The kind of nested, inline-styled markup drag-and-drop builders export for each product.
  const cell = 'font-family:Helvetica,Arial,sans-serif;mso-line-height-rule:exactly;-ms-text-size-adjust:100%;-webkit-text-size-adjust:100%;border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;';
  const rows = [];
  for (let k = 0; k < 9; k++) rows.push(`<tr><td style="${cell}padding:0px 18px 0px 18px;font-size:11px;color:#6b6b6b;line-height:1.4;" class="kl-text-${i}-${k}"><!--[if mso]><table role="presentation" width="100%"><tr><td style="${cell}"><![endif]--><div style="${cell}font-size:11px;">&nbsp;</div><!--[if mso]></td></tr></table><![endif]--></td></tr>`);
  return `<table class="kl-product" role="presentation" width="700" cellpadding="0" cellspacing="0" style="${cell}width:700px;background:#ffffff;">
<tr><td style="${cell}padding:18px;"><img src="https://example.com/img/wine-${i}.jpg" width="220" style="display:block;border:0;"></td>
<td style="${cell}padding:18px;vertical-align:top;"><div style="${cell}font-size:18px;color:#2b1a1f;font-weight:bold;">${name}</div>
<div style="${cell}font-size:12px;color:#555;line-height:1.5;">${note}</div><div style="${cell}font-size:15px;color:#2b1a1f;">$${price}</div>
<a href="http://example.com/wines/${i}" style="${cell}font-size:13px;color:#7a1f3d;">Click here</a></td></tr>${rows.join('')}</table>`;
}

export function currentNewsletter() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Newsletter</title><style>${'.kl-text td{padding:0}'.repeat(40)}</style></head>
<body style="margin:0;background:#f4f4f4;"><center>
<table role="presentation" width="700" cellpadding="0" cellspacing="0" style="width:700px;background:#ffffff;">
<tr><td style="padding:24px;text-align:center;"><a href="{% web_view %}" style="font-size:10px;color:#999;">View in browser</a></td></tr>
<tr><td style="padding:12px;text-align:center;"><img src="https://example.com/img/logo.png" width="180"></td></tr>
<tr><td><img src="https://example.com/img/spring-hero-with-text.jpg" width="700" style="display:block;"></td></tr>
<tr><td style="padding:24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#2b1a1f;">Hi {{ first_name }},<br><br>Spring has arrived in the vineyard and budburst is under way. Here is everything in the cellar right now, from our sparkling to the last of the 2023 Reserve Pinot.</td></tr>
</table>
${WINES.map(heavyBlock).join('\n')}
<table role="presentation" width="700" cellpadding="0" cellspacing="0" style="width:700px;"><tr><td style="padding:24px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#888;text-align:center;">
You are receiving this because you joined our list.<br>{{ organization.name }}, {{ organization.full_address }}<br>{% unsubscribe %}</td></tr></table>
</center></body></html>`;
}

export function orderConfirmationWithPromo() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Order confirmed</title></head>
<body style="margin:0;background:#f4f4f4;">
<span class="preheader" style="display:none;">Order {{ event.extra.order_number }} is confirmed and will ship within 2 business days.</span>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;margin:0 auto;background:#ffffff;font-family:Helvetica,Arial,sans-serif;">
<tr><td style="padding:24px;"><img src="https://example.com/img/logo.png" width="160" alt="The winery"></td></tr>
<tr><td style="padding:0 24px;font-size:16px;line-height:1.6;color:#2b1a1f;">Thanks {{ first_name|default:'there' }}, your order {{ event.extra.order_number }} is confirmed. We pack every case by hand and it ships within 2 business days. An adult must sign for the delivery.</td></tr>
<tr><td style="padding:16px 24px;font-size:15px;line-height:1.6;color:#2b1a1f;">{% for item in event.extra.line_items %}{{ item.quantity }} x {{ item.title }}: \${{ item.line_price }}<br>{% endfor %}Total: \${{ event.extra.total_price }}</td></tr>
<tr><td style="padding:16px 24px;background:#7a1f3d;color:#ffffff;font-size:16px;line-height:1.5;"><strong>New release: Pinot Noir 2025.</strong> 15% off for the next 48 hours. <a href="https://example.com/pinot-2025" style="color:#ffffff;">Shop the new release</a></td></tr>
<tr><td style="padding:24px;font-size:13px;color:#666;line-height:1.5;">Questions about your order? Reply to this email.<br>{{ organization.name }}, {{ organization.full_address }}</td></tr>
</table></body></html>`;
}

export function rebuiltWelcome() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Welcome</title></head>
<body style="margin:0;background:#eef2f1;">
<span class="preheader" style="display:none;">A small family winery, a few emails a month, and 10% off your first online order.</span>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;margin:0 auto;background:#ffffff;font-family:Georgia,serif;">
<tr><td style="padding:28px 28px 8px;"><img src="https://example.com/img/logo.png" width="150" alt="The winery's logo"></td></tr>
<tr><td style="padding:8px 28px;font-size:17px;line-height:1.6;color:#18232b;">Hello {{ first_name|default:'and welcome' }},<br><br>Thanks for joining us. We are a family winery in Tasmania, and we will write a few times a month: when a new wine is ready, when the club releases, and when there is news from the vineyard worth telling. Nothing more.</td></tr>
<tr><td style="padding:8px 28px;font-size:17px;line-height:1.6;color:#18232b;">If you would like to start with a bottle or two, your code <strong>WELCOME10</strong> takes 10% off your first online order.</td></tr>
<tr><td style="padding:16px 28px;"><a href="https://example.com/shop/start-here" style="display:inline-block;padding:14px 22px;background:#7a1f3d;color:#ffffff;font-family:Helvetica,Arial,sans-serif;font-size:16px;text-decoration:none;border-radius:4px;">See three wines to start with</a></td></tr>
<tr><td style="padding:8px 28px 24px;"><img src="https://example.com/img/vineyard-rows.jpg" width="544" style="display:block;width:100%;max-width:544px;" alt="Vineyard rows in spring, just after budburst"></td></tr>
<tr><td style="padding:20px 28px;background:#f4f6f5;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#45525c;">You are receiving this because you joined our list and confirmed you are 18 or over.<br>{{ organization.name }}, {{ organization.full_address }}<br><a href="{% unsubscribe_url %}" style="color:#45525c;">Unsubscribe from these emails</a></td></tr>
</table></body></html>`;
}

export const SAMPLES = [
  { id: 'newsletter', label: 'Current newsletter (typical builder export)', kind: 'marketing', html: currentNewsletter },
  { id: 'order', label: 'Order confirmation with a release banner', kind: 'transactional', html: orderConfirmationWithPromo },
  { id: 'welcome', label: 'Rebuilt welcome email', kind: 'marketing', html: rebuiltWelcome },
];
