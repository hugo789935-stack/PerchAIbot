'use strict';
/**
 * Key pair for the Windows/macOS repro runs (src/services/reproRemote.js). Run it where the bot
 * runs (inside its container): the private key goes to data/repro-github.key and never leaves
 * that server; the public key is printed for repro/github/bot-public.pem in the runners repo.
 * Keeps an existing key unless --new is given.
 */
const fs = require('fs');
const crypto = require('crypto');
const { keyPath } = require('../src/services/reproRemote');

const file = keyPath();
if (!fs.existsSync(file) || process.argv.includes('--new')) {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  fs.writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  fs.chmodSync(file, 0o600); // the mode above only applies to a new file
  console.error(`New private key in ${file}`);
}
const pub = crypto.createPublicKey(fs.readFileSync(file, 'utf8')).export({ type: 'spki', format: 'pem' });
process.stdout.write(pub);
