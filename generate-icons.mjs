import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const crc = b => {
  let c = 0xffffffff;
  for (const v of b) { c ^= v; for (let k=0;k<8;k++) c = (c>>>1) ^ ((c&1) ? 0xedb88320 : 0); }
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t,data])));
  return Buffer.concat([len,t,data,sum]);
}
function segment(x,y,ax,ay,bx,by) {
  const t = Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2)));
  return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay));
}
for (const size of [192,512]) {
  const pixels = Buffer.alloc((size*3+1)*size);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const a=(x+.5)*192/size, b=(y+.5)*192/size, r=Math.hypot(a-96,b-96);
    let color = [18,74,71];
    if (Math.abs(r-62)<2) color=[131,203,164];
    if (Math.abs(r-45)<1) color=[87,156,128];
    if (Math.min(segment(a,b,96,60,96,97),segment(a,b,96,97,123,114))<4 || Math.hypot(a-141,b-53)<7) color=[216,245,205];
    const i=y*(size*3+1)+1+x*3;
    pixels.set(color,i);
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size,0); header.writeUInt32BE(size,4); header[8]=8; header[9]=2;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
  writeFileSync(new URL('./icons/icon-'+size+'.png',import.meta.url),png);
}
