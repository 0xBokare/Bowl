import {EditorState,RangeSet,StateEffect,StateField} from '@codemirror/state';
import {EditorView,gutter,GutterMarker,keymap} from '@codemirror/view';

const point=new class extends GutterMarker {
 toDOM(){
  const dot=document.createElement('span');
  dot.textContent='●';
  dot.title='Remove breakpoint (F9)';
  dot.style.color='var(--focus)';
  return dot;
 }
};
const toggle=StateEffect.define<number>();
const markers=StateField.define<RangeSet<GutterMarker>>({
 create:()=>RangeSet.empty,
 update(old,tr){
  const starts=new Set<number>();
  for(let it=old.iter();it.value;it.next()){
   const pos=tr.changes.mapPos(it.from,1);
   starts.add(tr.newDoc.lineAt(pos).from);
  }
  for(const event of tr.effects)if(event.is(toggle)){
   if(starts.has(event.value))starts.delete(event.value);
   else if(starts.size<64)starts.add(event.value);
  }
  return RangeSet.of([...starts].map(start=>point.range(start)),true);
 }
});
export function lines(state:EditorState){
 const set=state.field(markers,false),result:number[]=[];
 if(set)for(let it=set.iter();it.value;it.next())result.push(state.doc.lineAt(it.from).number);
 return result;
}
function flip(view:EditorView,from:number){
 view.dispatch({effects:toggle.of(from)});
 return true;
}
export const breakpoints=[markers,gutter({
 class:'cm-bowl-breaks',markers:v=>v.state.field(markers),initialSpacer:()=>point,
 domEventHandlers:{mousedown:(v,line,e)=>e instanceof MouseEvent&&e.button===0&&flip(v,line.from)}
}),keymap.of([{key:'F9',run:v=>flip(v,v.state.doc.lineAt(v.state.selection.main.head).from)}]),
EditorView.theme({'.cm-bowl-breaks':{cursor:'pointer',minWidth:'14px',textAlign:'center'}})];
