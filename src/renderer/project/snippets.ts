export type Field={name:string;action:string};
const methods=new Set(["fill","clear","select","check","uncheck","click"]);
// Emit only quoted text. Escaping punctuation also keeps pasted labels inert
// in JavaScript template strings and Python comments.
function literal(s:string){
 if(!s.trim()||s.length>512||/[\p{C}\u2028\u2029]/u.test(s))throw Error("Unsupported label");
 return JSON.stringify(s).replace(/['`$<>#{}]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
}
export function fieldCode(field:Field,python:boolean,origin:string,starter:boolean,column:string){
 const {name,action}=field;
 if(!methods.has(action)||!/^https?:\/\//.test(origin)||new URL(origin).origin!==origin)throw Error("Check the active page");
 const arg=action==="fill"||action==="select"?(column?"row["+literal(column)+"]":'"EDIT_ME"'):"";
 const ref="page.locator("+literal(name)+").one()";
 const call=(python?ref:"await (await "+ref+")")+"."+action+"("+arg+")"+(python?"":";");
 if(!starter)return call;
 const expected=literal(origin);
 if(python)return [
  "from bowl_sdk import Browser",'',
  'with Browser.current(capabilities=["metadata", "discover", "interact"]) as browser:',
  '    page = browser.authorized_tab()',
  '    if page.origin() != '+expected+':',
  '        raise ValueError("Check the active website")',
  '    '+call,''].join("\n");
 return ['(async () => {','  const { Browser } = await import("@bowl/sdk");',
  '  const browser = await Browser.current(["metadata", "discover", "interact"]);',
  '  try {','    const page = browser.authorizedTab();',
  '    if (await page.origin() !== '+expected+') throw Error("Check the active website");',
  '    '+call,'  } finally {','    await browser.disconnect();','  }',
  '})().catch(error => { console.error(error.name); process.exitCode = 1; });',''].join("\n");
}
