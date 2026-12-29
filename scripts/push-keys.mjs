import { createECDH } from 'node:crypto';
const key=createECDH('prime256v1');
key.generateKeys();
// Keep this output private. Set these values in the Netlify environment.
console.log('VAPID_PUBLIC_KEY='+key.getPublicKey().toString('base64url'));
const privateKey=key.getPrivateKey();
console.log('VAPID_PRIVATE_KEY='+Buffer.concat([Buffer.alloc(32-privateKey.length),privateKey]).toString('base64url'));
