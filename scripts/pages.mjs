import {mkdirSync, writeFileSync, copyFileSync} from 'node:fs';
import {makePage} from './page.mjs';
mkdirSync('dist/pages', {recursive:true});
writeFileSync('dist/pages/index.html',makePage(false));
copyFileSync('server/pages.js','dist/pages/_worker.js');
writeFileSync('dist/pages/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
