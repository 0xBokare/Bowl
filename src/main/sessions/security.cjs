'use strict';
const configured=new WeakSet();
function secureSession(session){
  if(configured.has(session))return;
  configured.add(session);
  session.setPermissionRequestHandler((_webContents,_permission,callback)=>callback(false));
  session.setPermissionCheckHandler(()=>false);
  session.on('will-download',event=>event.preventDefault());
}
module.exports={secureSession};
