'use strict';
// Original Bowl vector geometry, Phase 14.1, MIT (0xBokare).
// A broad level rim, curved bowl and two small negative-space eyes.
// No external artwork, font files or raster source.
const shapes={
 bowl:[['M',8,31],['L',92,31],['C',90,56,77,76,61,80],['L',39,80],['C',23,76,10,56,8,31],['Z'],
 ['M',32,48],['C',32,44,38,44,38,48],['C',38,52,32,52,32,48],['Z'],
 ['M',62,48],['C',62,44,68,44,68,48],['C',68,52,62,52,62,48],['Z']],
 rim:[['M',8,20],['L',92,20],['C',96,20,96,27,92,27],['L',8,27],['C',4,27,4,20,8,20],['Z']]
};
const palettes={dark:{bowl:'#76C7A5',rim:'#76C7A5'},light:{bowl:'#246B55',rim:'#246B55'},mono:{bowl:'currentColor',rim:'currentColor'}};
function layers(variant='dark'){return Object.entries(shapes).map(([name,commands])=>({name,commands,fill:palettes[variant][name]}));}
const paths=variant=>layers(variant).map(({name,commands,fill})=>'<path id="'+name+'" fill="'+fill+'" fill-rule="evenodd" d="'+commands.map(c=>c.join(' ')).join(' ')+'"/>').join('');
const wrap=(w,h,title,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img"><title>'+title+'</title>'+body+'</svg>\n';
const symbol=(variant='dark')=>wrap(100,100,'Bowl',paths(variant));
const text=(x,y,size,value,fill='#E6E8EC')=>'<text x="'+x+'" y="'+y+'" font-family="system-ui,sans-serif" font-size="'+size+'" font-weight="650" fill="'+fill+'">'+value+'</text>';
function vectors(){const icon=symbol();return {
 'src/renderer/assets/icon.svg':icon,
 'docs/branding/bowl-symbol.svg':icon,
 'docs/branding/logo-dark.svg':icon,
 'docs/branding/logo-light.svg':symbol('light'),
 'docs/branding/logo-transparent.svg':icon,
 'docs/branding/logo-monochrome.svg':symbol('mono'),
 'docs/branding/owl-symbol.svg':icon,
 'docs/branding/wordmark.svg':wrap(310,100,'Bowl',paths('light')+text(108,73,68,'Bowl','#246B55')),
 'docs/branding/approved-logo.svg':wrap(360,260,'Bowl Browser','<rect width="360" height="260" rx="16" fill="#111318"/><g transform="translate(90 0) scale(1.8)">'+paths('dark')+'</g>'+text(108,223,62,'Bowl')),
 'docs/branding/banner.svg':wrap(1000,240,'Bowl Browser — A browser with a built-in terminal.','<rect width="1000" height="240" rx="16" fill="#111318"/><g transform="translate(28 20) scale(2)">'+paths('dark')+'</g>'+text(250,106,68,'Bowl')+text(253,151,28,'A browser with a built-in terminal.')+text(253,192,21,'Browse. Script. Automate. Investigate.','#9CA3AF')),
 'docs/branding/bowl-sdk-logo.svg':wrap(400,100,'Bowl SDK',paths('light')+text(109,70,54,'Bowl SDK','#246B55'))
};}
function polygons(commands){const all=[];let points=[],x=0,y=0;for(const [op,...v] of commands){if(op==='M'){points=[[v[0],v[1]]];all.push(points);[x,y]=v;}else if(op==='L'){[x,y]=v;points.push([x,y]);}else if(op==='C'){const [a,b,c,d,e,f]=v;for(let i=1;i<=24;i++){const t=i/24,u=1-t;points.push([u*u*u*x+3*u*u*t*a+3*u*t*t*c+t*t*t*e,u*u*u*y+3*u*u*t*b+3*u*t*t*d+t*t*t*f]);}x=e;y=f;}else if(op==='Z'){points.push(points[0]);}}return all;}
module.exports={layers,vectors,polygons};
