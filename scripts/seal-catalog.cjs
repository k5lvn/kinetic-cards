const fs = require('node:fs');
const path = require('node:path');
const {randomBytes, createCipheriv, createDecipheriv} = require('node:crypto');

const root = path.join(__dirname, '..');
function loadCatalog(code) {
  const bytes = Buffer.from(fs.readFileSync(path.join(root, 'sealed/owner.txt'), 'utf8').trim(), 'base64');
  const key = Buffer.from(code, 'base64url');
  const decipher = createDecipheriv('aes-' + (key.length * 8) + '-gcm', key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]));
}

function seal(filename, key, data) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-' + (key.length * 8) + '-gcm', key, nonce);
  const ciphertext = Buffer.concat([nonce, cipher.update(JSON.stringify(data), 'utf8'), cipher.final(), cipher.getAuthTag()]);
  fs.writeFileSync(filename, ciphertext.toString('base64') + '\n');
}

function publishCatalog(catalog, code) {
  const ownerKey = Buffer.from(code, 'base64url');
  if (ownerKey.length !== 32) throw new Error('Expected a 256-bit owner key.');
  for (const item of [...catalog.businesses, ...catalog.customers]) {
    // This already-issued SH link deliberately remains public.
    if (item.id === 'sh-plumbing') {
      item.sharePath = '/card/?id=sh-plumbing';
      const {sharePath, ...publicCard} = item;
      fs.writeFileSync(path.join(root, 'card/sh-plumbing.json'), JSON.stringify(publicCard, null, 2) + '\n');
      continue;
    }
    if (!item.sharePath) {
      item.sharePath = '/card/?id=' + randomBytes(16).toString('hex') + '#' + randomBytes(32).toString('base64url');
    }
    const url = new URL(item.sharePath, 'https://cards.worx365group.uk');
    const id = url.searchParams.get('id');
    if (!/^[a-f0-9]{32}$/.test(id) || !/^#[A-Za-z0-9_-]{43}$/.test(url.hash)) throw new Error('Invalid share path');
    const {sharePath, ...publicCard} = item;
    seal(path.join(root, 'sealed', id + '.txt'), Buffer.from(url.hash.slice(1), 'base64url'), publicCard);
  }
  seal(path.join(root, 'sealed/owner.txt'), ownerKey, catalog);
}

if (require.main === module) {
  const [action, file] = process.argv.slice(2);
  const code = fs.readFileSync(0, 'utf8').trim();
  if (action === 'export' && file) {
    fs.writeFileSync(file, JSON.stringify(loadCatalog(code), null, 2), {flag:'wx', mode:0o600});
  } else if (action === 'publish' && file) {
    publishCatalog(JSON.parse(fs.readFileSync(file)), code);
  } else throw new Error('Use export or publish with a private catalogue file and the owner code on stdin.');
}
module.exports = {loadCatalog};
