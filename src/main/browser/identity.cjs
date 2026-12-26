'use strict';
const {z}=require('zod');
const profiles=require('../../shared/identities.json');
const printable=z.string().min(1).max(512).regex(/^[!-~][ -~]*$/).refine(s=>s.trim()===s);
const preference=z.discriminatedUnion('profile',[
 z.strictObject({profile:z.enum(Object.keys(profiles).filter(k=>k!=='custom'))}),
 z.strictObject({profile:z.literal('custom'),value:printable})
]);
// Offline UA fixtures. Changes to these versions require review with the browser source.
function identity(input,privateTab,chrome=process.versions.chrome,version=require('../../../package.json').version){
 const pref=privateTab?{profile:'default'}:preference.parse(input);
 const prefix='Mozilla/5.0 (X11; Linux x86_64)';
 const webkit=prefix+' AppleWebKit/537.36 (KHTML, like Gecko) ';
 const base=webkit+'Chrome/'+chrome+' Safari/537.36';
 const ua={
  default:base,bowl:base+' Bowl/'+version,chrome:webkit+'Chrome/'+chrome.split('.')[0]+'.0.0.0 Safari/537.36',
  edge:base+' Edg/'+chrome.split('.')[0]+'.0.0.0',
  firefox:prefix.replace('64)','64; rv:128.0)')+' Gecko/20100101 Firefox/128.0',
  safari:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  opera:webkit+'Chrome/124.0.0.0 Safari/537.36 OPR/110.0.0.0',custom:pref.value
 }[pref.profile];
 return {profile:pref.profile,ua:printable.parse(ua)};
}
module.exports={preference,identity};
