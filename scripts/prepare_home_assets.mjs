/* global Image, document */
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
const inputs = [
  ['C:/Users/Lenovo/Downloads/عبوات بروغرس الثلاثية للصلصات-2.png', 'home-hero-bottles'],
  ['C:/Users/Lenovo/Downloads/وعاء صلصة حارة مزين بالريحان-1.png', 'home-hero-bowl'],
  ['C:/Users/Lenovo/Downloads/ثلاثي صلصات بروجريس مع الطماطم والأعشاب.png', 'home-promo-bottles']
];
await mkdir('assets-source/home-correction', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const report = [];
try {
 for (const [source, name] of inputs) {
  const bytes = await readFile(source);
  await copyFile(source, `assets-source/home-correction/${name}.png`);
  const result = await page.evaluate(async ({base64}) => {
   const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode();
   const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
   const ctx = canvas.getContext('2d', {willReadFrequently: true}); ctx.drawImage(image,0,0);
   const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
   let transparent = 0, partial = 0, opaque = 0; let minX=canvas.width,minY=canvas.height,maxX=0,maxY=0;
   for (let p=0;p<data.length;p+=4) {
    const a=data[p+3]; if(a===0)transparent++; else if(a===255)opaque++; else partial++;
    if(a>5) { const x=(p/4)%canvas.width,y=Math.floor(p/4/canvas.width); minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y); }
   }
   const webpUrl = canvas.toDataURL('image/webp',0.97);
   const converted = new Image(); converted.src = webpUrl; await converted.decode();
   ctx.clearRect(0,0,canvas.width,canvas.height); ctx.drawImage(converted,0,0);
   const decoded = ctx.getImageData(0,0,canvas.width,canvas.height).data;
   let alphaDifferences = 0;
   for (let p=3;p<data.length;p+=4) if(data[p]!==decoded[p]) alphaDifferences++;
   return {width:canvas.width,height:canvas.height,transparent,partial,opaque,alphaDifferences,bounds:{minX,minY,maxX,maxY},webp:webpUrl.split(',')[1]};
  }, {base64:bytes.toString('base64')});
  const {webp,...stats}=result;
  if(stats.alphaDifferences) throw new Error(`${name}: alpha changed during conversion`);
  if(!stats.transparent) throw new Error(`${name}: no transparency`);
  await writeFile(`client/public/assets/home/${name}.webp`,Buffer.from(webp,'base64'));
  report.push({source,name,...stats});
 }
 await writeFile('docs/HOME_ASSET_MANIFEST.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
} finally {await browser.close();}

