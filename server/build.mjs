import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
const out = join(root,'dist');
const files = [
 'index.html','app.js','sync.js','home.js','style.css','sw.js','manifest.webmanifest','icon.svg',
 ...['sukuna','gojo','nobara','itadori'].map(name=>'assets/calendar/'+name+'.webp'),
 ...['sukuna','gojo','nobara','megumi'].map(name=>'assets/day-art/'+name+'.webp')
];
// Only publish this allowlist; never publish server source, configuration or secrets.
rmSync(out,{recursive:true,force:true});
for (const path of files) {
 const dest=join(out,path);mkdirSync(dirname(dest),{recursive:true});copyFileSync(join(root,path),dest);
}
const page=join(out,'index.html'),html=readFileSync(page,'utf8');
if (!html.includes('<html lang="ru">')) throw new Error('Cloud build marker missing');
writeFileSync(page,html.replace('<html lang="ru">','<html lang="ru" data-mugen-cloud="true">'));
console.log('Cloudflare static assets ready: '+files.length+' files.');
