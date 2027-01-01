// datetime-local carries no offset. Never silently roll a missing hour into
// another one or pick the first of two repeated clock times.
export function localSchedule(value:string){
 const date=new Date(value);
 const at=date.getTime();
 if(!Number.isFinite(at)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))
  return {error:'Choose a local date and time.'};
 const wall=(d:Date)=>d.getTime()-d.getTimezoneOffset()*60000;
 if(new Date(wall(date)).toISOString().slice(0,16)!==value)
  return {error:'This local time does not exist. Choose another time.'};
 for(const day of [-1,1]){
  const offset=new Date(at+day*86400000).getTimezoneOffset();
  const other=wall(date)+offset*60000;
  if(other!==at&&wall(new Date(other))===wall(date))
   return {error:'This local time occurs twice. Choose another time or use the CLI with an explicit offset.'};
 }
 return {at,error:''};
}
