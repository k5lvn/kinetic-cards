// The passkey protects the catalogue key locally. Only encrypted key material
// is persisted. The original owner code remains the recovery method.
const recordKey = 'kinetic-owner-passkey-v1';
const asArray = buffer => Array.from(new Uint8Array(buffer));
const asBytes = array => Uint8Array.from(array);
const randomBytes = length => crypto.getRandomValues(new Uint8Array(length));

export function readPasskey() {
  try {
    const record = JSON.parse(localStorage.getItem(recordKey));
    if (record && ['id', 'salt', 'iv', 'ciphertext'].every(k => Array.isArray(record[k]) && record[k].length)) return record;
  } catch {}
  return null;
}

async function deriveKey(credential) {
  const secret = credential.getClientExtensionResults().prf?.results?.first;
  if (!secret) throw new Error('PRF unavailable');
  return crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function registerPasskey() {
  const salt = randomBytes(32);
  const credential = await navigator.credentials.create({publicKey: {
    challenge: randomBytes(32),
    rp: {name: 'Kinetic Cards'},
    user: {id: randomBytes(32), name: 'Kinetic Cards owner', displayName: 'Kinetic Cards owner'},
    pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
    authenticatorSelection: {authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required'},
    extensions: {prf: {eval: {first: salt}}}
  }});
  const result = credential.getClientExtensionResults().prf;
  if (!result?.enabled && !result?.results?.first) throw new Error('PRF unavailable');
  return {binding: {id: asArray(credential.rawId), salt: asArray(salt)}, credential};
}

export function verifyPasskey(binding) {
  return navigator.credentials.get({publicKey: {
    challenge: randomBytes(32),
    allowCredentials: [{type: 'public-key', id: asBytes(binding.id), transports: ['internal']}],
    userVerification: 'required',
    extensions: {prf: {eval: {first: asBytes(binding.salt)}}}
  }});
}

export async function savePasskey(binding, credential, code) {
  const key = await deriveKey(credential);
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(code));
  localStorage.setItem(recordKey, JSON.stringify({...binding, iv: asArray(iv), ciphertext: asArray(encrypted)}));
}

export async function readPasskeyCode(binding) {
  const credential = await verifyPasskey(binding);
  const key = await deriveKey(credential);
  const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: asBytes(binding.iv)}, key, asBytes(binding.ciphertext));
  return new TextDecoder().decode(plain);
}
