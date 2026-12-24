import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {makePage,engine,classicEngine} from './page.mjs';
mkdirSync('dist/pages', {recursive:true});
writeFileSync('dist/pages/index.html',makePage(false));
const worker=readFileSync('server/pages.js','utf8').replace(/^import .*$/gm,'');
writeFileSync('dist/pages/_worker.js',[engine(),classicEngine(),worker].join('\n'));
writeFileSync('dist/pages/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
