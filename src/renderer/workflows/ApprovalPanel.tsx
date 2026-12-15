import type {WorkflowApproval} from '../../shared/contracts';
export function ApprovalPanel({approval,confirm,cancel}:{approval:WorkflowApproval;confirm:()=>void;cancel:()=>void}){
 return <section className="operation-compact" aria-label="Workflow approval"><div className="eyebrow">EXPLICIT APPROVAL</div><h1>{approval.workflowName}</h1><div className="settings-group"><strong>{approval.origin}</strong><span>{approval.operationCount} operations · {Math.round(approval.deadlineMs/1000)}s maximum</span><p>Capabilities: {approval.capabilities.join(', ')}</p><p>Steps: {approval.steps.join(' → ')}</p><p className="muted">{approval.warning}</p><button className="primary" onClick={confirm}>Run approved workflow</button><button onClick={cancel}>Cancel approval</button></div></section>;
}
