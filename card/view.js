import {readSealedCard} from '../card-crypto.js';

const el = id => document.getElementById(id);
const url = new URL(location.href);
const id = url.searchParams.get('id');

async function getCard() {
  const protectedId = /^[a-f0-9]{32}$/.test(id || '');
  if (!protectedId && /^[a-z][a-z0-9-]{0,47}$/.test(id || '')) {
    const response = await fetch('/card/' + id + '.json', {cache:'no-store'});
    if (!response.ok) throw new Error('Unavailable');
    url.hash = '';
    return response.json();
  }
  if (!protectedId) throw new Error('Unavailable');
  let code = url.hash.slice(1);
  // Some Home Screen launchers drop fragments. Remember only the card opened on this device.
  const storageKey = 'kinetic-shared-' + id;
  if (!code) { try { code = localStorage.getItem(storageKey) } catch {} }
  if (!/^[A-Za-z0-9_-]{43}$/.test(code || '')) throw new Error('Unavailable');
  const card = await readSealedCard('/sealed/' + id + '.txt', code);
  try { localStorage.setItem(storageKey, code) } catch {}
  url.hash = code;
  return card;
}

function showCard(item) {
  const phone = item.tel || item.phone;
  document.title = item.name + ' | Kinetic Cards';
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = item.name;
  el('customerName').textContent = item.name;
  el('customerTag').textContent = item.tag;
  el('customerLogo').src = item.heroAlt ? item.hero : '/' + item.logo;
  el('customerLogo').alt = item.heroAlt || item.name + ' logo';
  const panel = el('customerGlass');
  panel.classList.add('hero-glass');
  panel.classList.toggle('brand-preview', Boolean(item.heroAlt));
  panel.style.setProperty('--hero', 'url("' + (item.hero || '/' + item.logo.slice(0, 2) + '-hero.webp') + '")');
  el('customerCall').href = 'tel:' + phone;
  el('customerWebsite').href = item.url;
  el('customerEmail').hidden = !item.email;
  if (item.email) el('customerEmail').href = 'mailto:' + item.email;
  el('customerReview').hidden = !item.review;
  if (item.feedback) {
    el('customerFeedback').href = item.feedback;
    el('customerFeedback').hidden = false;
  }
  if (item.review) {
    el('customerQR').src = '/' + item.qr;
    el('customerQR').alt = 'Google reviews QR code for ' + item.name;
    el('customerReviewLink').href = item.review;
  }
  for (const {href, label} of item.links || []) {
    if (href === 'tel:' + phone || href === 'mailto:' + item.email) continue;
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    row.append(link);
    el('customerExtra').append(row);
  }
  el('customerExtra').hidden = !el('customerExtra').children.length;
  // Keep the outgoing URL tied to this card, even after installation or a bookmark launch.
  const cardUrl = new URL('/card/', location.origin);
  cardUrl.searchParams.set('id', id);
  cardUrl.hash = url.hash;
  el('customerShare').addEventListener('click', async () => {
    if (navigator.share) {
      try { await navigator.share({title: item.name, url:cardUrl.href}); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(cardUrl.href);
      el('customerShareStatus').textContent = 'Card link copied.';
      el('customerShareStatus').hidden = false;
    } catch { prompt('Copy this card link', cardUrl.href); }
  });
  el('openSave').addEventListener('click', configureSave(() => item, cardUrl, item.name));
  el('cardStatus').hidden = true;
  el('singleCard').hidden = false;
  enableGlassTraces();
}

try { showCard(await getCard()); }
catch { el('cardStatus').textContent = 'This card is unavailable. Open the full link from the sender.'; }
window.addEventListener('hashchange', () => location.reload());
