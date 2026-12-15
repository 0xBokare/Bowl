'use strict';
function belongsToSnapshot(result,active){
  return Boolean(result?.ok&&Array.isArray(result.data?.elements)&&active&&
    result.tabId===active.id&&result.documentId===active.document&&
    result.scanGeneration===active.scanGeneration&&!active.loading);
}
if(typeof module==='object')module.exports={belongsToSnapshot};