import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {makePage,engine} from './page.mjs';
mkdirSync('dist/pages',{recursive:true});
writeFileSync('dist/pages/index.html',makePage(false));
const modules=['server/api.js','server/pages.js'].map(path=>readFileSync(path,'utf8')
 .replace(/^import .*$/gm,'').replace(/^export async function /gm,'async function '));
writeFileSync('dist/pages/_worker.js',[engine(),...modules].join('\n'));
writeFileSync('dist/pages/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
