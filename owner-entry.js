import {readSealedCard} from './card-crypto.js';

import {readPasskey, registerPasskey, verifyPasskey, savePasskey, readPasskeyCode} from './owner-passkey.js';

const setup = document.getElementById('setupPasskey');
const setupStatus = document.getElementById('setupStatus');
const usePasskey = document.getElementById('unlockPasskey');
let binding = readPasskey();
let pendingBinding;
let currentCode;
let lockOnReturn = false;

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

async function loadCatalog(code, refresh = false) {
  const catalog = await readSealedCard('/sealed/owner.txt', code);
  const brandIds = ['worx365-group', 'worx365-energy', 'crankhub'];
  const results = await Promise.allSettled(brandIds.map(async id => {
    const response = await fetch('/card/' + id + '.json', {cache: 'no-store'});
    if (!response.ok) throw new Error('Card unavailable');
    return response.json();
  }));
  const missingBrands = results.some(result => result.status === 'rejected');
  if (missingBrands && refresh) throw new Error('Card unavailable');
  const host = item => new URL(item.url).hostname.replace(/^www\./, '');
  const hosts = new Set(catalog.businesses.map(host));
  for (const result of results) {
    if (result.status === 'fulfilled' && !hosts.has(host(result.value))) {
      catalog.businesses.push(result.value);
    }
  }
  if (missingBrands) document.getElementById('refreshStatus').textContent = 'Some cards couldn’t load. Tap refresh.';
  return catalog;
}

async function unlock(code, remember, viaPasskey = false) {
  const catalog = await loadCatalog(code.trim());
  currentCode = code.trim();
  window.refreshOwnerCards = () => loadCatalog(currentCode, true);
  window.ownerCatalog = catalog;
  if (remember && !binding) {
    try { localStorage.setItem(keyName, code.trim()) } catch {}
  } else clearSavedKey();
  const script = document.createElement('script');
  script.src = '/owner-app.js?v=20261130b';
  script.onload = () => {
    gate.remove();
    document.getElementById('ownerApp').hidden = false;
    if (window.PublicKeyCredential && !viaPasskey) {
      if (binding) setup.textContent = 'Replace Face ID passkey';
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(available => { setup.hidden = !available; }).catch(() => {});
    }
  };
  script.onerror = () => { status.textContent = 'Couldn’t load your cards. Refresh to try again.'; };
  document.body.append(script);
}

setup.addEventListener('click', async () => {
  if (setup.disabled || !currentCode) return;
  setup.disabled = true;
  setupStatus.textContent = '';
  try {
    let credential;
    if (pendingBinding) {
      credential = await verifyPasskey(pendingBinding);
    } else {
      const registration = await registerPasskey();
      pendingBinding = registration.binding;
      credential = registration.credential;
      if (!credential.getClientExtensionResults().prf?.results?.first) {
        setup.textContent = 'Confirm Face ID';
        setupStatus.textContent = 'Tap Confirm Face ID to finish setting up your passkey.';
        return;
      }
    }
    await savePasskey(pendingBinding, credential, currentCode);
    binding = pendingBinding;
    pendingBinding = null;
    clearSavedKey();
    setup.hidden = true;
    setupStatus.textContent = 'Face ID is set up. Lock your cards to try it.';
  } catch (error) {
    setupStatus.textContent = error.name === 'NotAllowedError'
      ? 'Setup was cancelled or timed out. Tap to try again.'
      : 'Passkey setup could not finish. Your owner code still works.';
  } finally {
    setup.disabled = false;
  }
});

function lock() {
  clearSavedKey();
  location.replace('/');
}
document.getElementById('lockOwner').addEventListener('click', lock);
// A Home Screen shortcut can resume its existing page without navigating.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && binding && currentCode && !setup.disabled && !document.getElementById('ownerApp').hidden) {
    lockOnReturn = true;
    document.getElementById('ownerApp').hidden = true;
  } else if (!document.hidden && lockOnReturn) {
    lock();
  }
});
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
  if (binding) {
    clearSavedKey();
    usePasskey.hidden = !window.PublicKeyCredential;
    document.getElementById('rememberLabel').hidden = true;
  }
  usePasskey.addEventListener('click', async () => {
    if (usePasskey.disabled || !binding) return;
    usePasskey.disabled = true;
    status.textContent = '';
    try {
      const code = await readPasskeyCode(binding);
      await unlock(code, false, true);
    } catch (error) {
      status.textContent = error.name === 'NotAllowedError'
        ? 'Unlock cancelled. Try again or use your owner code.'
        : 'Passkey unavailable. Use your private owner code.';
      usePasskey.disabled = false;
    }
  });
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
  const saved = !binding && readSavedKey();
  if (saved) {
    try { await unlock(saved, true); }
    catch { status.textContent = 'Couldn’t open your collection. Check your connection or enter your owner code.'; }
  }
}
