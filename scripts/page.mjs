import {readFileSync} from 'node:fs';
const file=(p)=>readFileSync(new URL('../'+p,import.meta.url));
const data=(fileName,format)=>'data:'+format+';base64,'+file('public/'+fileName).toString('base64');
export const engine=()=>file('src/flight.js').toString().replace(/^export /gm,'');
export const version=JSON.parse(file('package.json')).version;
export const downloadName='Glidepath-3D-v'+version+'.html';
export function makePage(offline){
 const css=(file('public/style.css').toString()+'\n'+file('public/dashboard.css').toString()+'\n'+file('public/report.css').toString()+'\n'+file('public/pilot.css').toString()).replace('GEISTFONT',data('geist.woff2','font/woff2')).replace('MONOFONT',data('geist-mono.woff2','font/woff2'));
 const licenses=['geist-LICENSE','geist-mono-LICENSE','lucide-LICENSE'].map(n=>file('public/'+n).toString()).join('\n');
 const js=['"use strict";const VERSION='+JSON.stringify(version)+';const OFFLINE='+offline+';','const skyTexture=new Image();skyTexture.src='+JSON.stringify(data('clouds.jpg','image/jpeg'))+';','const districtTexture=new Image();districtTexture.src='+JSON.stringify(data('district.jpg','image/jpeg'))+';','const instructorTrack='+JSON.stringify(file('public/instructor.mp3').toString('base64'))+';',engine(),...['icons','scene','airframe','airport','shaders','renderer','international','modes','cinema','career','analysis','results','progress','pilot','deck','nav','displays','instruments','coast','competition','ui','instructor','cockpit'].map(n=>file('src/'+n+'.js').toString())].join('\n');
 new Function(js);
 const html=file('public/index.html').toString().replace('BUILD_VERSION',version).replace('/*CSS*/',()=>css).replace('/*CLIENT*/',()=>js);
 return html.replace('</head>',()=>'<!--\n'+licenses.replaceAll('--','—')+'\n-->\n</head>');
}
