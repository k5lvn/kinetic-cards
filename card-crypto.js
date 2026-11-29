// Web Crypto expects the GCM tag appended to the ciphertext.
export async function readSealedCard(url, code) {
  const response = await fetch(url, {cache: 'no-store'});
  if (!response.ok) throw new Error('Unavailable');
  const decode = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));
  const bytes = decode((await response.text()).trim());
  const key = await crypto.subtle.importKey('raw', decode(code.replace(/-/g, '+').replace(/_/g, '/')), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes.slice(0, 12)}, key, bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(plain));
}
