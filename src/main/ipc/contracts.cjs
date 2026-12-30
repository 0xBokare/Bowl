const providers=require('../../shared/providers.json');
'use strict';
const {z}=require('zod');
const webURL=z.string().max(2048).refine(value=>{
  try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}
},'Expected an HTTP(S) URL without credentials');
const settingsSchema=z.strictObject({
  identity:require('../browser/identity.cjs').preference.default({profile:'default'}),
  homepage:webURL,
  startupMode:z.enum(['new','restore','home']).default('new'),
  searchEngine:z.enum(Object.keys(providers)),
  theme:z.enum(['dark','light']),followSystem:z.boolean().default(false),showHome:z.boolean().default(false),bookmarksBar:z.boolean().default(false),showShortcuts:z.boolean().default(true),reduceMotion:z.boolean().default(false),highContrast:z.boolean().default(false),shortcuts:z.array(z.strictObject({name:z.string().trim().min(1).max(36),url:webURL})).max(8).default([]),
  terminalFontSize:z.number().int().min(11).max(24),
  inspectorVisible:z.boolean(),
  inspectorWidth:z.number().int().min(240).max(600),
  terminalHeight:z.number().int().min(140).max(600),
  activityCollapsed:z.boolean(),
  rememberHistory:z.boolean().default(true),
  onboardingDismissed:z.boolean().default(false),
  defaultZoom:z.number().min(0.75).max(2)
});
const defaults=Object.freeze({identity:{profile:'default'},homepage:'https://duckduckgo.com/',startupMode:'new',searchEngine:Object.keys(providers)[0],followSystem:true,showHome:false,bookmarksBar:false,showShortcuts:true,reduceMotion:false,highContrast:false,shortcuts:[],theme:'dark',terminalFontSize:13,inspectorVisible:true,inspectorWidth:320,terminalHeight:230,activityCollapsed:false,rememberHistory:true,onboardingDismissed:false,defaultZoom:1});
const expectedContextSchema=z.strictObject({tabId:z.number().int().positive(),documentId:z.string().min(1).max(256)});
function requireContext(tab,input){if(input===undefined)return;const expected=expectedContextSchema.parse(input);if(tab.id!==expected.tabId||tab.refs.document!==expected.documentId)throw Error('Active document changed before dispatch');}
const commandSchema=z.string().min(1).max(131072).refine(s=>s.length<=4096||/^workflow prepare [a-f0-9-]{36} "/.test(s));
const prefillSchema=z.string().min(1).max(4096).refine(value=>!/[\x00-\x1f\x7f]/.test(value),'Invalid prefill');
const boundsSchema=z.strictObject(Object.fromEntries(['x','y','width','height'].map(k=>[k,z.number().int().min(0).max(9999)])));
const entrySchema=z.strictObject({folder:z.string().max(48).optional(),url:webURL,title:z.string().max(200),visitedAt:z.number().int().nonnegative()});
const librarySchema=z.strictObject({history:z.array(entrySchema).max(500),bookmarks:z.array(entrySchema).max(500)});
const libraryActionSchema=z.union([z.enum(['toggle-bookmark','clear-history','clear-bookmarks','clear-cache']),
 z.strictObject({action:z.literal('delete'),kind:z.enum(['history','bookmarks']),urls:z.array(webURL).min(1).max(500)}),
 z.strictObject({action:z.literal('edit'),url:webURL,title:z.string().trim().min(1).max(200),folder:z.string().trim().max(48)})]);
const copySchema=z.string().max(100000);
module.exports={requireContext,settingsSchema,defaults,commandSchema,prefillSchema,boundsSchema,librarySchema,libraryActionSchema,copySchema,webURL};
