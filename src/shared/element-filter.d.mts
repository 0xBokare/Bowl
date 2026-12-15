import type {ElementReference} from './contracts';
export function filterElements<T extends Pick<ElementReference,'name'|'type'|'id'|'visible'|'enabled'>>(rows:T[],filters?:{query?:string;role?:string;visible?:boolean;enabled?:boolean}):T[];
export function parseFilters(args:string[]):{filters:{query?:string;role?:string;visible?:boolean;enabled?:boolean};offset:number;limit:number};
