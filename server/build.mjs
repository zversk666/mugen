import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
const out = join(root,'dist');
const files = [
 'index.html','app.js','sync.js','home.js','passkey.js','pin.js','reminders.js','style.css','sw.js','manifest.webmanifest','icon.svg','gojo-180.png','gojo-192.png','gojo-512.png','assets/shrine.webp','assets/sukuna-sign.mp4','assets/unlimited-void.mp4','assets/chimera-garden.mp4','assets/yuta-rika.mp4','assets/black-flash.mp4','assets/dogs.webp','assets/pool.webp','assets/shadows.svg','assets/roses.webp','assets/nails.webp','assets/resonance.svg','assets/itadori-eyes.webp','assets/lightning.webp','assets/fist.webp','assets/yuta-rika.webp','assets/love-domain.webp','assets/love-katana.webp',
 ...['sukuna','gojo','itadori'].map(name=>'assets/calendar/'+name+'.webp'),
 ...['sukuna','gojo','nobara','megumi'].map(name=>'assets/day-art/'+name+'.webp')
];
// Only publish this allowlist; never publish server source, configuration or secrets.
rmSync(out,{recursive:true,force:true});
for (const path of files) {
 const dest=join(out,path);mkdirSync(dirname(dest),{recursive:true});copyFileSync(join(root,path),dest);
}
const page=join(out,'index.html'),html=readFileSync(page,'utf8');
if (!html.includes('<html lang="ru">')) throw new Error('Cloud build marker missing');
// Pin the HTML and offline precache to the same asset URLs across iPhone upgrades.
let cloud=html.replace('<html lang="ru">','<html lang="ru" data-mugen-cloud="true">');
const worker=join(out,'sw.js');
let sw=readFileSync(worker,'utf8');
for(const asset of ['app.js','sync.js','home.js','passkey.js','pin.js','reminders.js','style.css']){
 const hash=createHash('sha256').update(readFileSync(join(out,asset))).digest('hex').slice(0,12);
 const versioned=asset+'?v='+hash;
 cloud=cloud.replace('"'+asset+'"','"'+versioned+'"');
 sw=sw.replace("'./"+asset+"'","'./"+versioned+"'");
}
const icons=createHash('sha256');
for(const file of files.filter(path=>path==='icon.svg'||path.endsWith('.png')).sort()){
 icons.update(file).update(readFileSync(join(out,file)));
}
sw=sw.replace('mugen-icons-v1','mugen-icons-'+icons.digest('hex').slice(0,20));
const media=createHash('sha256');
for(const file of files.filter(path=>path.startsWith('assets/')).sort()){
 media.update(file).update(createHash('sha256').update(readFileSync(join(out,file))).digest());
}
sw=sw.replace(/mugen-media-v[\d.]+/,'mugen-media-'+media.digest('hex').slice(0,20));
writeFileSync(page,cloud);
writeFileSync(worker,sw);
console.log('Cloudflare static assets ready: '+files.length+' files.');
