import type {CommandResult,ExpectedContext} from '../../shared/contracts';
export interface TerminalHandle{report(r:CommandResult):void;message(text:string,error?:boolean):void;prefill(line:string):void;focus():void;snapshotForLayout(id:string,context:ExpectedContext):Promise<void>;transfer(target:'docked'|'floating'|'overlay'|'hidden'):Promise<void>}
