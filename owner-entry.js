import {readSealedCard} from './card-crypto.js';

const gate = document.getElementById('ownerGate');
const status = document.getElementById('gateStatus');
const form = document.getElementById('unlock');
const keyName = 'kinetic-owner-key-v1';
const url = new URL(location.href);
const legacyRoute = url.hash.slice(1) || url.searchParams.get('card') || '';

function readSavedKey() {
  try { return localStorage.getItem(keyName) } catch { return null }
}
function clearSavedKey() {
  try { localStorage.removeItem(keyName) } catch {}
}

async function unlock(code, remember) {
  const catalog = await readSealedCard('/sealed/owner.txt', code.trim());
  window.ownerCatalog = catalog;
  if (remember) {
    try { localStorage.setItem(keyName, code.trim()) } catch {}
  } else clearSavedKey();
  const script = document.createElement('script');
  script.src = '/owner-app.js';
  script.onload = () => {
    gate.remove();
    document.getElementById('ownerApp').hidden = false;
  };
  script.onerror = () => { status.textContent = 'Couldn’t load your cards. Refresh to try again.'; };
  document.body.append(script);
}

function lock() {
  clearSavedKey();
  location.replace('/');
}
document.getElementById('lockOwner').addEventListener('click', lock);
// Re-check private access when a previously open tab returns from the back/forward cache.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
window.addEventListener('storage', event => {
  if ((event.key === keyName || event.key === null) && window.ownerCatalog && !readSavedKey()) location.reload();
});

if (['customer/sh-plumbing', 'sh-plumbing'].includes(legacyRoute)) {
  location.replace('/card/?id=sh-plumbing');
} else if (/^(business|customer)\//.test(legacyRoute) || url.searchParams.has('card') && legacyRoute) {
  form.hidden = true;
  document.getElementById('gateTitle').textContent = 'This card link has been replaced';
  status.textContent = 'Ask the sender for a fresh link to this card.';
} else {
  // If a legacy link is pasted while the locked landing page is already open, dispatch it too.
  window.addEventListener('hashchange', () => {
    if (!window.ownerCatalog) location.reload();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await unlock(document.getElementById('ownerCode').value, document.getElementById('remember').checked);
    } catch {
      status.textContent = 'Couldn’t unlock your cards. Check the code and your connection.';
      button.disabled = false;
    }
  });
  const saved = readSavedKey();
  if (saved) {
    try { await unlock(saved, true); }
    catch { status.textContent = 'Couldn’t open your collection. Check your connection or enter your owner code.'; }
  }
}
