'use strict';
const {guard,CommandError}=require('../../core/commands.cjs');
function createAuthorization({dialog,getWindow,isActive}){
  const fixtureScopes=new Set();
  // Only the main-process test harness can register its controlled local fixture.
  function authorizeFixture(origin){
    const u=new URL(origin);
    if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.origin!==origin)throw Error('Invalid test scope');
    fixtureScopes.add(origin);
  }
  async function approve(tab,verb,signal,frameOrigin){
    guard(signal);
    if(!isActive(tab.id)||tab.isInteractive&&!tab.isInteractive())throw new CommandError('DENIED','Active tab changed');
    if(verb==='highlight')return;
    const url=new URL(tab.view.webContents.getURL());
    if(frameOrigin&&frameOrigin!==url.origin)throw new CommandError('UNSUPPORTED_FRAME','Cross-origin interaction is unavailable');
    if(fixtureScopes.has(url.origin))return;
    const doc=tab.refs.document;
    const result=await dialog.showMessageBox(getWindow(),{signal,type:'warning',buttons:['Cancel','Allow once'],defaultId:0,cancelId:0,message:'Allow automation action on '+url.origin+'?',detail:verb+(frameOrigin?' in frame origin '+frameOrigin:'')+' may change webpage state, including through focus or hover events.'});
    guard(signal);
    if(result.response!==1||doc!==tab.refs.document||!isActive(tab.id)||tab.isInteractive&&!tab.isInteractive())throw new CommandError('DENIED','Action not approved or page changed');
  }
  return {authorizeFixture,approve};
}
module.exports={createAuthorization};
