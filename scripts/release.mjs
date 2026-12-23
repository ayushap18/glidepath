import {copyFileSync} from 'node:fs';
import {downloadName} from './page.mjs';
copyFileSync('dist/offline/Glidepath.html',downloadName);
copyFileSync(downloadName,'docs/index.html');
console.log('Updated',downloadName,'and docs/index.html');
