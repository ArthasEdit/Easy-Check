import { mkdir, copyFile, rm } from 'node:fs/promises';
const files=['index.html','style.css','app.mjs','model.mjs','push-client.mjs','sw.js','manifest.webmanifest',
  'icons/icon.svg','icons/icon-192.png','icons/icon-512.png'];
await rm('dist',{recursive:true,force:true});
await mkdir('dist/icons',{recursive:true});
for (const file of files) await copyFile(file,'dist/'+file);
