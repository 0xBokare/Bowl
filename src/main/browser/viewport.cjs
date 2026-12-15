'use strict';
function clampBounds(bounds,[width,height]){
  const x=Math.min(bounds.x,width),y=Math.min(bounds.y,height);
  return {x,y,width:Math.max(0,Math.min(bounds.width,width-x)),height:Math.max(0,Math.min(bounds.height,height-y))};
}
module.exports={clampBounds};
