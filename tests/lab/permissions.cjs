'use strict';
const fixtureScopes=new Set();
function authorizeFixture(origin){const u=new URL(origin);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.origin!==origin)throw Error('Invalid test scope');fixtureScopes.add(origin);}
module.exports={authorizeFixture,has:origin=>fixtureScopes.has(origin)};
