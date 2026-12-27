import {useState,useEffect} from 'react';
import {ExtensionsMenu,type Shortcut} from './ExtensionsMenu';
import {DownloadPanel} from './DownloadPanel';
import type {ExpectedContext} from '../../shared/contracts';
type Data=ExpectedContext & {theme:string;kind:string;privateTab:boolean;selected?:string;pins:Shortcut[]};
export function Toolbar(){
 const [data,set]=useState<Data>();
 useEffect(()=>{void window.zero.panel('init').then(raw=>{
  const value=raw as Data;
  document.documentElement.dataset.theme=value.theme;
  set(value);
 });},[]);
 if(!data)return null;
 const close=()=>void window.zero.panel('close');
 return <div className="phase8-shell app-shell native-menu">
  {data.kind==='downloads'?<DownloadPanel context={{tabId:data.tabId,documentId:data.documentId}} privateTab={data.privateTab}
   close={close} full={data.privateTab} all={()=>void window.zero.panel('all')}/>:
  <ExtensionsMenu tabId={data.tabId} documentId={data.documentId} selected={data.selected}
   pins={data.pins} pin={item=>void window.zero.panel('pin',item)}
   close={close} open={(_,studio)=>void window.zero.panel('manager',!!studio)}/>}
 </div>;
}
