// Pre-send checks for an email's HTML. Runs on Klaviyo template source (Django-style tags
// like {{ first_name }} and {% unsubscribe %} are understood). Flags for review; not legal advice.

export const CLIP_BYTES = 102 * 1024; // Gmail clips message HTML above about 102KB
export const CLIP_WARN_BYTES = 90 * 1024;

const PROMO = /(\d+\s?%\s?off|\bshop (now|the)\b|\bnew release\b|\boffer\b|\bsale\b|\bfree shipping\b|\bbuy\b|\border (now|today)\b|\bdiscount\b|\bjoin (the|our) club\b)/i;
const UNSUB = /(\{%\s*unsubscribe(_url|_link)?[^%]*%\}|\{\{\s*unsubscribe_url\s*\}\}|href="[^"]*unsubscribe[^"]*")/i;
const SENDER = /(\{\{\s*organization\.(name|full_address)\s*\}\}|\bABN\b|\b(TAS|Tasmania)\s+\d{4}\b)/i;

export function byteLength(s) {
  return new TextEncoder().encode(s).length;
}

export function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{%[\s\S]*?%\}/g, ' ')
    .replace(/\{\{[\s\S]*?\}\}/g, 'x')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const CHECKS = {
  clip: 'Under Gmail\'s 102KB clipping limit',
  unsubscribe: 'Working unsubscribe link',
  promoInTransactional: 'No marketing inside an order or delivery email',
  sender: 'Says who sent it and how to contact them',
  preheader: 'Preview text set',
  alt: 'Every image has alt text',
  imageOnly: 'Readable with images off',
  nameFallback: 'Name tags have a fallback',
  smallText: 'Body text 14px or larger',
  width: 'Fits a phone (600-640px wide)',
  linkText: 'Links say where they go',
  https: 'Links use https',
};

// kind: 'marketing' (newsletter, flow) or 'transactional' (order confirmation, shipping)
export function lintEmail(html, { kind = 'marketing' } = {}) {
  const findings = [];
  const add = (id, status, detail) => findings.push({ id, label: CHECKS[id], status, detail });
  const bytes = byteLength(html);
  const text = visibleText(html);
  const promo = PROMO.test(text);
  const hasUnsub = UNSUB.test(html);

  add('clip', bytes > CLIP_BYTES ? 'fail' : bytes > CLIP_WARN_BYTES ? 'warn' : 'pass',
    `${(bytes / 1024).toFixed(1)}KB of HTML.${bytes > CLIP_BYTES ? ' Gmail will hide the rest, including the footer and unsubscribe link, behind "View entire message".' : bytes > CLIP_WARN_BYTES ? ' Close to the limit once Klaviyo adds tracking.' : ''}`);

  if (kind === 'marketing') {
    add('unsubscribe', hasUnsub ? 'pass' : 'fail', hasUnsub ? 'Unsubscribe link found.' : 'No unsubscribe link. Every commercial email needs one that works.');
    add('promoInTransactional', 'pass', 'Marketing email: unsubscribe rules apply.');
  } else {
    add('unsubscribe', 'pass', hasUnsub ? 'Unsubscribe link found.' : 'Not needed while the email is purely about the order.');
    add('promoInTransactional', promo && !hasUnsub ? 'fail' : 'pass',
      promo && !hasUnsub ? `Promotional content ("${text.match(PROMO)[0]}") in an order email with no unsubscribe makes it a commercial message without one.` : promo ? 'Promotional content, with an unsubscribe link.' : 'Order details only.');
  }

  const sender = SENDER.test(html);
  add('sender', sender ? 'pass' : 'fail', sender ? 'Business name or address found.' : 'No business name, address or ABN tag in the footer.');

  const pre = /class="[^"]*preheader[^"]*"|display:\s*none[^>]*>[^<]{10,}/i.test(html);
  add('preheader', pre ? 'pass' : 'warn', pre ? 'Preview text found.' : 'No preview text: the inbox shows the first words of the email instead, often "View in browser".');

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const noAlt = imgs.filter((t) => !/\balt="[^"]+"/i.test(t) && !/width="1"/i.test(t));
  add('alt', noAlt.length ? 'warn' : 'pass', noAlt.length ? `${noAlt.length} of ${imgs.length} images have no alt text; with images off (common in Outlook) they show as blank boxes.` : `${imgs.length} images, all with alt text.`);

  const imageOnly = text.length < 400 && imgs.length >= 2;
  add('imageOnly', imageOnly ? 'warn' : 'pass', imageOnly ? `Only ${text.length} characters of real text across ${imgs.length} images: the message is mostly pictures of words.` : `${text.length} characters of real text.`);

  const tags = html.match(/\{\{\s*(person\.)?first_name[^}]*\}\}/gi) || [];
  const bare = tags.filter((t) => !/\|\s*default/i.test(t));
  add('nameFallback', bare.length ? 'warn' : 'pass', bare.length ? `${bare.length} name tag(s) without a default: profiles with no first name get "Hi ,".` : tags.length ? 'Name tags have defaults.' : 'No name tags.');

  const sizes = [...html.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/gi)].map((m) => Number(m[1]));
  const small = sizes.filter((n) => n < 13).length;
  add('smallText', small > 2 ? 'warn' : 'pass', small > 2 ? `${small} text styles under 13px; hard to read on a phone.` : 'Text sizes look readable.');

  const widths = [...html.matchAll(/(?:width="(\d+)"|(?:max-)?width:\s*(\d+)px)/gi)].map((m) => Number(m[1] || m[2]));
  const wide = widths.filter((n) => n > 640);
  add('width', wide.length ? 'warn' : 'pass', wide.length ? `Fixed widths up to ${Math.max(...wide)}px; phones will shrink or scroll it.` : 'Width fits.');

  const anchors = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => visibleText(m[1]).toLowerCase());
  const vague = anchors.filter((a) => /^(click here|here|read more|more|link)$/.test(a)).length;
  add('linkText', vague ? 'warn' : 'pass', vague ? `${vague} link(s) say only "click here" or "read more".` : 'Link text is descriptive.');

  const http = (html.match(/href="http:\/\//gi) || []).length;
  add('https', http ? 'warn' : 'pass', http ? `${http} link(s) use http://.` : 'All links use https.');

  const fails = findings.filter((f) => f.status === 'fail').length;
  const warns = findings.filter((f) => f.status === 'warn').length;
  return { bytes, textChars: text.length, promo, kind, findings, fails, warns, status: fails ? 'fail' : warns ? 'warn' : 'pass' };
}
