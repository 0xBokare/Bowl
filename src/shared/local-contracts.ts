
export type LocalProfile='default'|'bash'|'zsh'|'fish'|'python'|'node';
export type LocalSession={id:string;name:string;profile:LocalProfile;cwd:string;status:'running'|'closing'|'exited';exitCode:number|null;pid:number|null;generation:number;script:string|null;interpreter:string|null;cleanup:'confirmed'|'unconfirmed'|null};
export type LocalGroup={id:string;sessions:string[];active:string;weight:number};
export type LocalDirection='horizontal'|'vertical';
export type LocalState={available:boolean;profiles:LocalProfile[];profile:'console'|'system';preferredProfile:LocalProfile;active:string|null;groups:LocalGroup[];direction:LocalDirection;maximized:string|null;sessions:LocalSession[]};
export type LocalOutput={entries:{seq:number;text:string}[];first:number;last:number;session:LocalSession};
export type TerminalRequest={action:'state'|'clear'|'stop'|'resume'|'into'|'over'|'out'};
export type ProjectProfiles={available:boolean;profiles:LocalProfile[]};
export type ProjectState={root:{id:string;path:string;name:string;trusted:boolean}|null;recents:string[];dirty:boolean};
export type ProjectEntry={name:string;path:string;kind:'directory'|'file'|'link'|'special'};
export type ProjectListing={entries:ProjectEntry[];truncated:boolean;scanned:number};
export type ProjectSearch=ProjectListing&{skipped:number;excluded:number;cancelled:boolean};
export type ProjectWatch={watched:number;skipped:number;truncated:boolean};
export type ProjectFile={path:string;text:string;revision:string};
export type ProjectRequest={action:'split-decisions';confirmed:Record<string,string>[];failed:Record<string,string>[];unresolved:Record<string,string>[]}|{action:'workflow-draft';automatic?:boolean;tabId:number;documentId:string;text?:string}|{action:'split-report';id:string}|{action:'setup';id:string;kind:'venv'|'wheels'|'node'}|{action:'data-draft';tabId:number;documentId:string;data?:string}|{action:'export-data';format:string;data:string}|{action:'choose-data';id:string;details?:boolean}|{action:'runs'}|{action:'workbook';bytes:Uint8Array}|{action:'process';path:string;rows:Record<string,string>[]} | {action:'state'|'open'|'profiles'}|{action:'recent';index:number}|{action:'close';id:string}|{action:'trust'|'dirty';id:string;value:boolean}|{action:'list';id:string;path:string;query?:string}|{action:'search';id:string;token:string;query:string;includeDependencies:boolean;content?:boolean}|{action:'search-cancel';id:string;token:string}|{action:'watch';id:string;paths:string[]}|{action:'read'|'delete';id:string;path:string}|{action:'create';id:string;path:string;kind:'file'|'directory'}|{action:'save';id:string;path:string;text:string;revision:string}|{action:'save-as';id:string;path:string;text:string}|{action:'move';id:string;path:string;to:string}|{action:'reveal';id:string;path:string;kind:'file'|'directory'}|{action:'scheduled'}|{action:'unschedule';job:string}|{action:'run';at?:number;id:string;lines?:number[];path:string;data?:string|string[];active?:boolean;args?:string[];timeout?:number;cwd?:string;interpreter?:string;profile:Exclude<LocalProfile,'default'>};
