import {copyFileSync} from 'node:fs';
import {downloadName} from './page.mjs';
copyFileSync('dist/offline/Glidepath.html',downloadName);
console.log('Updated',downloadName);
