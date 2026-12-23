import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {version,downloadName,makePage} from '../scripts/page.mjs';

test('the README download matches the latest standalone game',()=>{
 const page=readFileSync(downloadName,'utf8');
 assert.ok(page===makePage(true),'Run npm run release to update the standalone file');
 assert.ok(page.includes('<title>Glidepath 3D v'+version+' ·'));
 const readme=readFileSync('README.md','utf8');
 assert.ok(readme.includes('('+downloadName+')'));
 assert.ok(readme.includes('3D · v'+version));
});
