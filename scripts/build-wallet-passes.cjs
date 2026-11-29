const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash, X509Certificate} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {businesses, customers} = require('../catalog.js');

const root = path.resolve(__dirname, '..');
const origin = 'https://cards.worx365group.uk/';

function requiredFile(name) {
  if (!process.env[name]) throw new Error('Set ' + name + ' to the local PEM file path.');
  const file = path.resolve(process.env[name]);
  fs.accessSync(file, fs.constants.R_OK);
  return file;
}

function field(key, label, value) {
  return {key, label, value};
}

function makePass(item, group, identity) {
  const route = group + '/' + item.id;
  const cardUrl = new URL('#' + route, origin).href;
  const phone = item.tel || item.phone;
  const details = [field('card', 'Open business card', cardUrl), field('site', 'Website', item.url)];
  if (item.email) details.push(field('email', 'Email', item.email));
  if (item.review) details.push(field('review', 'Google review', item.review));
  return {
    formatVersion: 1, ...identity, serialNumber: group + '-' + item.id,
    organizationName: 'Kinetic Cards', description: item.name + ' business card',
    logoText: 'Kinetic Cards', backgroundColor: 'rgb(12, 28, 48)',
    foregroundColor: 'rgb(244, 249, 255)', labelColor: 'rgb(164, 215, 240)',
    generic: {
      primaryFields: [field('business', 'Business', item.name)],
      secondaryFields: [field('phone', 'Phone', phone)],
      auxiliaryFields: [field('service', 'Services', item.tag)], backFields: details
    },
    barcodes: [{format: 'PKBarcodeFormatQR', message: cardUrl, messageEncoding: 'iso-8859-1'}]
  };
}

function createArchive(work, output, pass, signing) {
  fs.mkdirSync(work);
  const files = ['pass.json'];
  fs.writeFileSync(path.join(work, 'pass.json'), JSON.stringify(pass));
  for (const scale of [1, 2, 3]) {
    const filename = scale === 1 ? 'icon.png' : 'icon@' + scale + 'x.png';
    const size = String(29 * scale);
    execFileSync('convert', [path.join(root, 'handoff-icon.png'), '-resize', size+'x'+size, '-strip', filename], {cwd:work});
    files.push(filename);
  }
  const manifest = {};
  for (const file of files) manifest[file] = createHash('sha1').update(fs.readFileSync(path.join(work,file))).digest('hex');
  fs.writeFileSync(path.join(work,'manifest.json'), JSON.stringify(manifest));
  execFileSync('openssl', ['smime','-binary','-sign','-in','manifest.json','-signer',signing.cert,
    '-inkey',signing.key,'-certfile',signing.wwdr,'-out','signature','-outform','DER'], {cwd:work});
  execFileSync('openssl', ['smime','-verify','-binary','-inform','DER','-in','signature','-content','manifest.json',
    '-noverify','-out',os.devNull], {cwd:work,stdio:'pipe'});
  execFileSync('zip',['-q','-X',output,...files,'manifest.json','signature'],{cwd:work});
}

function build(destination) {
  if (!destination) throw new Error('Usage: node scripts/build-wallet-passes.cjs NEW_OUTPUT_DIRECTORY');
  const output = path.resolve(destination);
  if (fs.existsSync(output)) throw new Error('Use a new output directory.');
  const signing = {cert:requiredFile('PASS_CERT_FILE'), key:requiredFile('PASS_KEY_FILE'), wwdr:requiredFile('PASS_WWDR_FILE')};
  execFileSync('openssl',['verify','-partial_chain','-trusted',signing.wwdr,signing.cert]);
  const certificate = new X509Certificate(fs.readFileSync(signing.cert));
  const passTypeIdentifier = certificate.subject.match(/^UID=(pass\.[^\n]+)$/m)?.[1];
  const teamIdentifier = certificate.subject.match(/^OU=([A-Z0-9]+)$/m)?.[1];
  if (!passTypeIdentifier || !teamIdentifier) throw new Error('The certificate must identify an Apple Pass Type ID and Team ID.');
  const staging = fs.mkdtempSync(path.join(path.dirname(output), '.kinetic-wallet-'));
  const bundles = path.join(staging,'release');
  const links = {};
  try {
    fs.mkdirSync(bundles);
    for (const [group,items] of [['business',businesses],['customer',customers]]) {
      for (const item of items) {
        const pass = makePass(item,group,{passTypeIdentifier,teamIdentifier});
        const filename = pass.serialNumber+'.pkpass';
        createArchive(path.join(staging,pass.serialNumber),path.join(bundles,filename),pass,signing);
        links[group+'/'+item.id] = './wallet/'+filename;
      }
    }
    fs.writeFileSync(path.join(bundles,'apple-passes.js'),'const appleWalletPasses = '+JSON.stringify(links,null,2)+';\n');
    fs.renameSync(bundles,output);
  } finally { fs.rmSync(staging,{recursive:true,force:true}); }
}

if (require.main === module) build(process.argv[2]);
module.exports = {makePass};
