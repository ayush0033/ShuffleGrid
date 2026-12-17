'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, AlertTriangle, Bell, BellOff, Boxes, Check, ExternalLink, RefreshCw, Search, Workflow, Zap } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { useShuffle } from '../lib/ShuffleContext';
import ExecutionBrowser from './ExecutionBrowser';
import { readCount, resolveDateRange } from '../lib/dateRange';

const list=(data:any,key:string)=>Array.isArray(data)?data:Array.isArray(data?.[key])?data[key]:[];
const label=(x:any)=>String(x?.name||x?.title||x?.workflow_name||x?.id||'Untitled');
const id=(x:any)=>String(x?.id||x?.workflow_id||x?.execution_id||'');
const secretName=/token|password|secret|authorization|api.?key|credential|auth/i;
function scrub(value:any,field=''):any{
 if(Array.isArray(value))return value.map(item=>scrub(item));
 if(value&&typeof value==='object'){
  const named=String(value.name||value.key||'');
  return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,secretName.test(key)||(/^(value|example)$/i.test(key)&&secretName.test(named))?'[REDACTED]':scrub(item,key)]));
 }
 return secretName.test(field)?'[REDACTED]':value;
}
const statAliases={
 app:['app_executions','app_runs','total_app_executions','cloud_app_executions','app_execution_count'],
 tokens:['ai_tokens','total_ai_tokens','ai_token_usage','ai_token_count','agent_tokens','llm_tokens','total_tokens','tokens_used'],
 sms:['sms','sms_count','sms_sent','sms_messages','sms_executions','sms_app_executions','total_sms'],
 email:['email','emails','email_count','emails_sent','email_executions','email_app_executions','total_emails'],
};
function metricValue(source:any,aliases:string[]):number|null{
 const root=Array.isArray(source)?source[0]:source;
 if(!root||typeof root!=='object')return null;
 for(const alias of aliases){const value=root[alias];if(value!==undefined&&value!==null&&Number.isFinite(Number(value)))return Number(value)}
 const nested=root.stats||root.data;
 if(nested&&nested!==root){const value=metricValue(nested,aliases);if(value!==null)return value}
 const daily=Array.isArray(root.daily_statistics)?root.daily_statistics:[];
 if(daily.length){const values=daily.map((day:any)=>aliases.map(key=>day?.[key]).find(value=>value!==undefined&&value!==null)).filter((value:any)=>value!==undefined);return values.length?values.reduce((sum:number,value:any)=>sum+(Number(value)||0),0):null}
 return null;
}

export default function LivePages({route}:{route:string}){
 const {connection,organizations,resources,errors,refresh,runWorkflow,api}=useShuffle();
 const router=useRouter();
 const [query,setQuery]=useState('');
 const [workflowStatusFilter,setWorkflowStatusFilter]=useState('all');
 const [workflowOrgFilter,setWorkflowOrgFilter]=useState('all');
 const [runOpen,setRunOpen]=useState(false);
 const [runInput,setRunInput]=useState('{}');
 const [runBusy,setRunBusy]=useState(false);
 const [runError,setRunError]=useState('');
 const [notificationPage,setNotificationPage]=useState(1),[notificationPageSize,setNotificationPageSize]=useState(15);
 const [notificationFilter,setNotificationFilter]=useState<'all'|'unread'|'read'>('all');
 const [appPage,setAppPage]=useState(1),[appPageSize,setAppPageSize]=useState(15);
 const [selectedNotifications,setSelectedNotifications]=useState<string[]>([]);
 const [readOverrides,setReadOverrides]=useState<Record<string,boolean>>({});
 const [disabledOverrides,setDisabledOverrides]=useState<Record<string,boolean>>({});
 const [markingNotificationKeys,setMarkingNotificationKeys]=useState<Set<string>>(new Set()),[notificationActionError,setNotificationActionError]=useState('');
 const [selectedWorkflowKeys,setSelectedWorkflowKeys]=useState<string[]>([]);
 const [deleteWorkflowOpen,setDeleteWorkflowOpen]=useState(false),[deletingWorkflows,setDeletingWorkflows]=useState(false),[deleteWorkflowError,setDeleteWorkflowError]=useState('');
 const [workflowDetail,setWorkflowDetail]=useState<any>(null),[workflowDetailLoading,setWorkflowDetailLoading]=useState(false),[workflowDetailError,setWorkflowDetailError]=useState('');
 const [statsPeriod,setStatsPeriod]=useState<'24h'|'lastMonth'|'thisMonth'|'90d'|'lastYear'|'thisYear'|'custom'>('lastMonth');
 const [statsFrom,setStatsFrom]=useState(''),[statsTo,setStatsTo]=useState('');
 const [filteredStats,setFilteredStats]=useState<any>(null),[statsRangeLoading,setStatsRangeLoading]=useState(false),[statsRangeError,setStatsRangeError]=useState('');
 const [statsRangeProgress,setStatsRangeProgress]=useState({completed:0,total:0}),[statsRangeLabel,setStatsRangeLabel]=useState('');
 const [statsRangeRefresh,setStatsRangeRefresh]=useState(0);
 const [statsBounds,setStatsBounds]=useState<{after:number;before:number;start:string;end:string}|null>(null);
 const [workflowCounts,setWorkflowCounts]=useState<Record<string,number|null>>({});
 const [workflowNodeCounts,setWorkflowNodeCounts]=useState<Record<string,number|null>>({});
 const [workflowCountLoading,setWorkflowCountLoading]=useState(false),[workflowCountError,setWorkflowCountError]=useState('');
 const [workflowCountProgress,setWorkflowCountProgress]=useState({completed:0,total:0});
 const workflowCountCache=useRef(new Map<string,number|null>()),workflowCountInFlight=useRef(new Set<string>()),workflowCountScope=useRef('');
 const workflowNodeCache=useRef(new Map<string,number|null>());
 useEffect(()=>{setSelectedNotifications([]);setReadOverrides({});setDisabledOverrides({});setMarkingNotificationKeys(new Set());setNotificationPage(1);setAppPage(1);setSelectedWorkflowKeys([]);setWorkflowCounts({});setWorkflowNodeCounts({})},[connection?.org?.id]);
 useEffect(()=>{
  if(route!=='automation/consumption'||!connection?.org?.id)return;
  let cancelled=false;
  const range=resolveDateRange(statsPeriod,statsFrom,statsTo);
  if(range.error){setFilteredStats(null);setStatsBounds(null);setStatsRangeLoading(false);setStatsRangeError(range.error);return}
  const start=range.start,end=range.end,labelText=range.label;
  const after=Math.floor(start.getTime()/1000),before=Math.floor(end.getTime()/1000);
  setStatsBounds({after,before,start:start.toISOString(),end:end.toISOString()});
  const selected=connection.org;const scoped=[selected];const ids=new Set([selected.id]);let found=true;
  while(found){found=false;for(const org of organizations)if(org.parentId&&ids.has(org.parentId)&&!ids.has(org.id)){ids.add(org.id);scoped.push(org);found=true}}
  setStatsRangeLoading(true);setStatsRangeError('');setFilteredStats(null);setStatsRangeLabel(labelText);setStatsRangeProgress({completed:0,total:scoped.length});
  const resultRows:any[]=[];const failures:string[]=[];let index=0,completed=0;
  const publishStats=()=>{const daily=resultRows.flatMap(item=>{const response=Array.isArray(item.response)?item.response[0]:item.response;const source=response?.stats||response?.data||response;return (Array.isArray(source?.daily_statistics)?source.daily_statistics:[]).map((day:any)=>({...day,organization_id:item.organization_id,organization:item.organization}))});setFilteredStats({organizations:[...resultRows],daily_statistics:daily,after,before})};
  const worker=async()=>{while(index<scoped.length){const org=scoped[index++];try{const response=await api(`/orgs/${encodeURIComponent(org.id)}/stats?after=${after}&before=${before}${!new URL(connection.baseUrl).hostname.endsWith('shuffler.io')?'&onprem=true':''}`,{signal:AbortSignal.timeout(30000)},org.id);resultRows.push({organization:org.name,organization_id:org.id,response});}catch(error){failures.push(`${org.name}: ${error instanceof Error?error.message:'Stats request failed'}`)}finally{completed++;if(!cancelled){publishStats();setStatsRangeProgress({completed,total:scoped.length})}}}};
  void Promise.all(Array.from({length:Math.min(4,scoped.length)},worker)).then(()=>{
   if(cancelled)return;
   publishStats();setStatsRangeError(failures.length?`${failures.length} tenant stats request(s) failed. ${failures[0]}`:'');setStatsRangeLoading(false);
  });
  return()=>{cancelled=true};
 },[route,connection,organizations,statsPeriod,statsFrom,statsTo,statsRangeRefresh,api]);
 const workflowId=route.split('/').pop()||'';
 const workflows=useMemo(()=>{const unique=new Map<string,any>();for(const workflow of list(resources.workflows,'workflows')){const workflowId=String(workflow?.id||workflow?.workflow_id||'');const orgId=String(workflow?._shufflegrid_org_id||workflow?.org_id||workflow?.organization_id||'');const key=workflowId?`${orgId}:${workflowId}`:`${orgId}:row-${unique.size}`;if(!unique.has(key))unique.set(key,workflow)}return [...unique.values()]},[resources.workflows]);
 useEffect(()=>{
  if(route!=='automation/consumption'||!connection||!statsBounds){setWorkflowCountLoading(false);return}
  const scope=`${connection.baseUrl}:${connection.org?.id||''}:${statsBounds.start}:${statsBounds.end}`;
  if(workflowCountScope.current!==scope){workflowCountScope.current=scope;setWorkflowCounts({});setWorkflowCountError('')}
  const eligible=workflows.filter(workflow=>Boolean(workflow.id||workflow.workflow_id));
  const cachedForScope=eligible.filter(workflow=>workflowCountCache.current.has(`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`));
  setWorkflowCountProgress({completed:cachedForScope.length,total:eligible.length});
  if(cachedForScope.length)setWorkflowCounts(previous=>({...previous,...Object.fromEntries(cachedForScope.map(workflow=>{const key=`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`;return [`${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`,workflowCountCache.current.get(key)??null]}))}));
  const cachedNodes=eligible.flatMap(workflow=>{const id=String(workflow.id||workflow.workflow_id);const orgId=String(workflow._shufflegrid_org_id||workflow.org_id||connection.org?.id||'');const key=`${connection.baseUrl}:${orgId}:${id}`;return workflowNodeCache.current.has(key)?[[`${orgId}:${id}`,workflowNodeCache.current.get(key)??null] as [string,number|null]]:[]});
  if(cachedNodes.length)setWorkflowNodeCounts(previous=>({...previous,...Object.fromEntries(cachedNodes)}));
  setWorkflowCountLoading(true);
  if(!eligible.length){setWorkflowCountLoading(false);return}
  const jobs=eligible.filter(workflow=>!workflowCountCache.current.has(`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`)&&!workflowCountInFlight.current.has(`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`));
  if(!jobs.length){const cached=Object.fromEntries(eligible.map(workflow=>{const key=`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`;return [`${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`,workflowCountCache.current.get(key)??null]}));setWorkflowCounts(cached);setWorkflowCountLoading(eligible.some(workflow=>workflowCountInFlight.current.has(`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`)));return}
  for(const workflow of jobs)workflowCountInFlight.current.add(`${scope}:${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id}`);
  let index=0;const failures:string[]=[];
  const worker=async()=>{while(index<jobs.length){
   const workflow=jobs[index++];const workflowId=String(workflow.id||workflow.workflow_id);const orgId=String(workflow._shufflegrid_org_id||workflow.org_id||connection.org?.id||'');const cacheKey=`${scope}:${orgId}:${workflowId}`;const displayKey=`${orgId}:${workflowId}`;const nodeKey=`${connection.baseUrl}:${orgId}:${workflowId}`;
   try{
    let nodeCount=workflowNodeCache.current.get(nodeKey);
    if(nodeCount===undefined){
     try{
      let definition=workflow;
      if(!Array.isArray(definition.actions)&&!Array.isArray(definition?.workflow?.actions)){const fetched=await api(`/workflows/${encodeURIComponent(workflowId)}`,{signal:AbortSignal.timeout(30000)},orgId);definition=fetched?.workflow||fetched}
      const actions=Array.isArray(definition.actions)?definition.actions:Array.isArray(definition?.workflow?.actions)?definition.workflow.actions:null;
      if(actions){const isTrigger=(node:any)=>Boolean(node?.is_trigger)||/trigger|webhook|scheduler|schedule|sub.?flow|user.?input/i.test(String(node?.type||node?.app_name||node?.app||node?.name||''));const appCount=actions.filter((node:any)=>!isTrigger(node)).length;nodeCount=appCount;workflowNodeCache.current.set(nodeKey,appCount);if(workflowCountScope.current===scope)setWorkflowNodeCounts(previous=>({...previous,[displayKey]:appCount}))}
      else{nodeCount=null;workflowNodeCache.current.set(nodeKey,null);if(workflowCountScope.current===scope)setWorkflowNodeCounts(previous=>({...previous,[displayKey]:null}))}
     }catch(error){nodeCount=null;workflowNodeCache.current.set(nodeKey,null);if(workflowCountScope.current===scope)setWorkflowNodeCounts(previous=>({...previous,[displayKey]:null}));failures.push(`${workflow.name||workflowId}: app nodes unavailable (${error instanceof Error?error.message:'workflow details failed'})`)}
    }
    const query=new URLSearchParams({start_time:statsBounds.start,end_time:statsBounds.end});const result=await api(`/workflows/${encodeURIComponent(workflowId)}/executions/count?${query.toString()}`,{signal:AbortSignal.timeout(30000)},orgId);const count=readCount(result);if(count===null)throw new Error('Shuffle returned no execution count.');workflowCountCache.current.set(cacheKey,count);if(workflowCountScope.current===scope)setWorkflowCounts(previous=>({...previous,[displayKey]:count}));
   }catch(error){const message=error instanceof Error?error.message:'Workflow execution count could not be loaded.';failures.push(`${workflow.name||workflowId}: ${message}`);workflowCountCache.current.set(cacheKey,null);if(workflowCountScope.current===scope)setWorkflowCounts(previous=>({...previous,[displayKey]:null}));}
   finally{workflowCountInFlight.current.delete(cacheKey);const completed=eligible.filter(item=>workflowCountCache.current.has(`${scope}:${item._shufflegrid_org_id||item.org_id||''}:${item.id||item.workflow_id}`)).length;if(workflowCountScope.current===scope){setWorkflowCountProgress({completed,total:eligible.length});if(failures.length)setWorkflowCountError(`${failures.length} workflow count or definition request(s) failed. ${failures[0]}`);setWorkflowCountLoading(completed<eligible.length||eligible.some(item=>workflowCountInFlight.current.has(`${scope}:${item._shufflegrid_org_id||item.org_id||''}:${item.id||item.workflow_id}`)))}}
  }};
  void Promise.all(Array.from({length:Math.min(4,jobs.length)},worker));
 },[route,connection,statsBounds,workflows,api]);
 const executions=list(resources.executions,'runs');
 const notifications=list(resources.notifications,'notifications');
 const apps=list(resources.apps,'apps');
 const currentWorkflow=workflows.find((item:any)=>id(item)===workflowId);
 const exactWorkflow=workflowDetail||currentWorkflow;
 const workflowKey=(item:any)=>{const recordId=id(item);return recordId?`${item?._shufflegrid_org_id||item?.org_id||connection?.org?.id||''}:${recordId}`:''};
 const visibleWorkflows=useMemo(()=>workflows.filter((workflow:any)=>{
  const textMatch=`${label(workflow)} ${workflow.description||''} ${id(workflow)} ${workflow.owner||''} ${workflow._shufflegrid_org_name||''}`.toLowerCase().includes(query.trim().toLowerCase());
  const orgMatch=workflowOrgFilter==='all'||String(workflow._shufflegrid_org_id||workflow.org_id||'')===workflowOrgFilter;
  const valid=workflow.is_valid===true||String(workflow.status||'').toLowerCase()==='valid';
  const invalid=workflow.is_valid===false||String(workflow.status||'').toLowerCase()==='invalid';
  const statusMatch=workflowStatusFilter==='all'||(workflowStatusFilter==='valid'&&valid)||(workflowStatusFilter==='invalid'&&invalid)||(workflowStatusFilter==='unknown'&&!valid&&!invalid);
  return textMatch&&orgMatch&&statusMatch;
 }),[workflows,query,workflowOrgFilter,workflowStatusFilter]);
 const allVisibleSelected=visibleWorkflows.length>0&&visibleWorkflows.every((workflow:any)=>selectedWorkflowKeys.includes(workflowKey(workflow)));
 function toggleAllVisible(checked:boolean){const keys=visibleWorkflows.map(workflowKey).filter(Boolean);setSelectedWorkflowKeys(current=>checked?[...new Set([...current,...keys])]:current.filter(key=>!keys.includes(key)))}
 useEffect(()=>{
  if(!route.includes('/workflows/')||!connection){setWorkflowDetail(null);setWorkflowDetailLoading(false);return}
  let cancelled=false;setWorkflowDetail(null);setWorkflowDetailLoading(true);setWorkflowDetailError('');
  api(`/workflows/${encodeURIComponent(workflowId)}`,undefined,String(currentWorkflow?._shufflegrid_org_id||connection.org?.id||'')).then(result=>{if(!cancelled)setWorkflowDetail(result?.workflow||result)}).catch(error=>{if(!cancelled)setWorkflowDetailError(error instanceof Error?error.message:'Exact workflow details could not be loaded')}).finally(()=>{if(!cancelled)setWorkflowDetailLoading(false)});
  return()=>{cancelled=true};
 },[route,workflowId,connection,api,currentWorkflow?._shufflegrid_org_id]);
 const selectedWorkflows=workflows.filter((item:any)=>selectedWorkflowKeys.includes(workflowKey(item)));
 async function deleteSelectedWorkflows(){
  setDeletingWorkflows(true);setDeleteWorkflowError('');
  const results=await Promise.allSettled(selectedWorkflows.map((workflow:any)=>api(`/workflows/${encodeURIComponent(id(workflow))}`,{method:'DELETE'},String(workflow._shufflegrid_org_id||workflow.org_id||connection?.org?.id||''))));
  const succeeded=results.flatMap((result,index)=>result.status==='fulfilled'?[workflowKey(selectedWorkflows[index])]:[]);
  const failed=results.filter((result):result is PromiseRejectedResult=>result.status==='rejected');
  setSelectedWorkflowKeys(current=>current.filter(key=>!succeeded.includes(key)));
  if(failed.length)setDeleteWorkflowError(`${succeeded.length} workflow(s) deleted. ${failed.length} could not be deleted. ${failed[0].reason instanceof Error?failed[0].reason.message:''}`);
  else setDeleteWorkflowOpen(false);
  setDeletingWorkflows(false);await refresh();
 }

 if(route==='automation'||route==='automation/shuffle/workflows')return <>
  <Tabs active="Workflows"/>
  {errors.workflows&&<div className="form-error">Workflows: {errors.workflows}</div>}
  <div className="workflow-library-toolbar panel"><div className="workflow-toolbar-top"><div className="workflow-library-count"><b>{visibleWorkflows.length}</b><span>of {workflows.length} workflows</span><small>{selectedWorkflowKeys.length?`${selectedWorkflowKeys.length} selected`:connection?.org?.name||'Organization tree'}</small></div><div className="workflow-toolbar-actions"><button className="button-light" onClick={()=>refresh()}><RefreshCw size={14}/> Sync</button><button className="button-light danger-action" disabled={!selectedWorkflowKeys.length} onClick={()=>{setDeleteWorkflowError('');setDeleteWorkflowOpen(true)}}><AlertTriangle size={14}/> Delete selected {selectedWorkflowKeys.length?`(${selectedWorkflowKeys.length})`:''}</button></div></div><div className="workflow-filter-row"><div className="table-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filter workflows by name, description, owner, ID"/></div><label className="workflow-filter-select"><span>Organization</span><select value={workflowOrgFilter} onChange={event=>setWorkflowOrgFilter(event.target.value)}><option value="all">All organizations</option>{organizations.map((org:any)=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label><label className="workflow-filter-select"><span>Status</span><select value={workflowStatusFilter} onChange={event=>setWorkflowStatusFilter(event.target.value)}><option value="all">All workflows</option><option value="valid">Valid</option><option value="invalid">Invalid</option><option value="unknown">Unreported</option></select></label><label className="workflow-select-all"><input type="checkbox" checked={allVisibleSelected} disabled={!visibleWorkflows.length} onChange={event=>toggleAllVisible(event.target.checked)}/><span>Select all shown</span></label></div></div>
  {deleteWorkflowError&&<div className="form-error workflow-delete-error">{deleteWorkflowError}</div>}
  <div className="workflow-grid">{visibleWorkflows.map((workflow:any,i:number)=>{const key=workflowKey(workflow);return <WorkflowCard key={key||`missing-${i}`} workflow={workflow} baseUrl={connection?.baseUrl||'https://shuffler.io'} selected={Boolean(key)&&selectedWorkflowKeys.includes(key)} disabled={!key} onSelect={()=>setSelectedWorkflowKeys(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])}/>})}</div>
  {!visibleWorkflows.length&&<Empty title={errors.workflows?'Workflow list unavailable':'No matching workflows'} message={errors.workflows||'Try changing the search, organization, or status filters.'} onRefresh={refresh}/>}
  {deleteWorkflowOpen&&<div className="modal-scrim"><section className="run-modal workflow-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-workflow-title"><button className="modal-close" disabled={deletingWorkflows} onClick={()=>setDeleteWorkflowOpen(false)}>×</button><span className="delete-modal-icon"><AlertTriangle size={19}/></span><div className="eyebrow">SHUFFLE WORKFLOW REMOVAL</div><h2 id="delete-workflow-title">Delete {selectedWorkflows.length} workflow{selectedWorkflows.length===1?'':'s'}?</h2><p className="muted">This permanently deletes the selected workflows from Shuffle. Workflows used as subflows can stop working.</p>{selectedWorkflows.slice(0,5).map((workflow:any)=><div className="delete-workflow-preview" key={workflowKey(workflow)}><Workflow size={13}/><span>{label(workflow)}</span><small>{workflow._shufflegrid_org_name||connection?.org?.name}</small></div>)}{selectedWorkflows.length>5&&<small className="muted">and {selectedWorkflows.length-5} more</small>}{deleteWorkflowError&&<div className="form-error">{deleteWorkflowError}</div>}<div className="workflow-delete-actions"><button className="button-light" disabled={deletingWorkflows} onClick={()=>setDeleteWorkflowOpen(false)}>Cancel</button><button className="danger-confirm" disabled={deletingWorkflows||!selectedWorkflows.length} onClick={()=>void deleteSelectedWorkflows()}><AlertTriangle size={14}/>{deletingWorkflows?'Deleting…':'Delete workflows'}</button></div></section></div>}
 </>;

 if(route.includes('/workflows/'))return <>
  <Tabs active="Workflows"/>
  <div className="detail-head panel"><span className="workflow-icon big blue"><Workflow size={22}/></span><div className="detail-title"><span className="eyebrow">EXACT SHUFFLE WORKFLOW</span><h2>{exactWorkflow?label(exactWorkflow):workflowDetailLoading?'Loading workflow…':'Workflow not found'}</h2><p>{workflowDetailLoading?'Loading this workflow directly from Shuffle.':workflowDetailError||exactWorkflow?.description||'Shuffle did not return this workflow for the selected tenant.'}</p><div className="detail-meta"><span>Workflow ID <b>{workflowId}</b></span><span>Instance <b>{connection?.baseUrl}</b></span><span>Organization <b>{exactWorkflow?._shufflegrid_org_name||connection?.org?.name||'Active organization'}</b></span></div></div><div className="detail-actions"><button className="button-light" onClick={()=>window.open(`${connection?.baseUrl||'https://shuffler.io'}/workflows/${encodeURIComponent(workflowId)}`,'_blank','noopener,noreferrer')}><ExternalLink size={14}/> Open in Shuffle</button><button className="primary-btn" disabled={!exactWorkflow||runBusy} onClick={()=>{setRunError('');setRunOpen(true)}}><Zap size={14}/> Run workflow</button></div></div>
  <section className="panel"><div className="panel-head"><div><div className="panel-title">Workflow definition</div><div className="panel-caption">Fetched by this exact workflow ID · sensitive fields redacted</div></div><span className="source-chip">{workflowDetailLoading?'LOADING':'SHUFFLE API'}</span></div><pre className="result-json">{JSON.stringify(scrub(exactWorkflow||{workflow_id:workflowId}),null,2)}</pre></section>
  {runOpen&&<div className="modal-scrim"><div className="run-modal"><button className="modal-close" onClick={()=>setRunOpen(false)}>×</button><div className="card-icon"><Zap size={18}/></div><div className="eyebrow">SHUFFLE WORKFLOW RUN</div><h2>Run {label(exactWorkflow)}</h2><p className="muted">This calls the workflow in {exactWorkflow?._shufflegrid_org_name||connection?.org?.name||'your selected Shuffle organization'}.</p><label>Execution input <span className="optional">JSON</span></label><textarea value={runInput} onChange={e=>setRunInput(e.target.value)} rows={8}/>{runError&&<div className="form-error">{runError}</div>}<div className="secure-note"><AlertTriangle size={14}/> This executes the workflow and may perform actions in connected systems.</div><button className="primary-btn connect-submit" disabled={runBusy} onClick={async()=>{try{const parsed=JSON.parse(runInput);setRunBusy(true);const execution=await runWorkflow(workflowId,parsed,'',String(exactWorkflow?._shufflegrid_org_id||connection?.org?.id||''));setRunOpen(false);router.push(`/app/automation/shuffle/executions/${encodeURIComponent(execution)}`)}catch(e){setRunError(e instanceof Error?e.message:'Execution request failed')}finally{setRunBusy(false)}}}><Zap size={14}/>{runBusy?'Starting in Shuffle…':'Confirm and run'}</button></div></div>}
 </>;

 if(route==='automation/shuffle/executions')return <ExecutionBrowser/>;

 if(route.includes('/executions/')){const executionId=route.split('/').pop()||'';const existing=executions.find((run:any)=>id(run)===executionId);return <ExecutionDetail executionId={executionId} initialRun={existing} organizations={organizations} organizationId={existing?._shufflegrid_org_id||connection?.org?.id}/>}

 if(route==='automation/shuffle/notifications'){
  const notificationKey=(item:any)=>`${item._shufflegrid_org_id||connection?.org?.id||''}:${String(item.id||item.notification_id||item.org_notification_id||'')}`;
  const readState=(item:any):'read'|'unread'|'unknown'=>{const key=notificationKey(item);if(readOverrides[key]!==undefined)return readOverrides[key]?'read':'unread';for(const field of ['is_read','isRead','read','seen'])if(typeof item?.[field]==='boolean')return item[field]?'read':'unread';const state=String(item?.status||item?.state||'').toLowerCase();return /^(read|seen|resolved)$/.test(state)?'read':/^(unread|new)$/.test(state)?'unread':'unknown'};
  const counts=notifications.reduce((sum:any,item:any)=>{sum[readState(item)]++;return sum},{read:0,unread:0,unknown:0});
  const sortedNotifications=[...notifications].sort((a:any,b:any)=>{const rank=(item:any)=>readState(item)==='unread'?0:readState(item)==='unknown'?1:2;return rank(a)-rank(b)});
  const filteredNotifications=notificationFilter==='all'?sortedNotifications:sortedNotifications.filter((item:any)=>readState(item)===notificationFilter);
  const pageItems=filteredNotifications.slice((notificationPage-1)*notificationPageSize,notificationPage*notificationPageSize);const selectable=pageItems.filter((item:any)=>readState(item)!=='read'&&Boolean(item.id||item.notification_id||item.org_notification_id));const selectedOnPage=selectable.filter((item:any)=>selectedNotifications.includes(notificationKey(item))).length;
  const notificationDisabled=(item:any)=>{const key=notificationKey(item);return disabledOverrides[key]??Boolean(item.ignored||item.disabled)};
  async function updateNotifications(items:any[],action:'read'|'disable'|'enable'){
    const unique=[...new Map(items.map((item:any)=>[notificationKey(item),item])).values()];const pending=unique.map(notificationKey);setNotificationActionError('');setMarkingNotificationKeys(current=>new Set([...current,...pending]));
    const results=await Promise.allSettled(unique.map(async item=>{const notificationId=String(item.id||item.notification_id||item.org_notification_id||'');if(!notificationId)throw new Error('Notification ID is missing from the Shuffle response.');const query=action==='disable'?'?disabled=true':action==='enable'?'?disabled=false':'';await api(`/notifications/${encodeURIComponent(notificationId)}/markasread${query}`,undefined,String(item._shufflegrid_org_id||connection?.org?.id||''));return notificationKey(item)}));
    const succeeded=results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);const failed=results.filter((result):result is PromiseRejectedResult=>result.status==='rejected');
    if(succeeded.length){setReadOverrides(previous=>({...previous,...Object.fromEntries(succeeded.map(key=>[key,true]))}));if(action!=='read')setDisabledOverrides(previous=>({...previous,...Object.fromEntries(succeeded.map(key=>[key,action==='disable']))}));}
    setSelectedNotifications(previous=>previous.filter(key=>!succeeded.includes(key)));if(failed.length)setNotificationActionError(`${succeeded.length} updated; ${failed.length} could not be updated. ${failed[0].reason instanceof Error?failed[0].reason.message:''}`);setMarkingNotificationKeys(current=>new Set([...current].filter(key=>!pending.includes(key))));
  }
  function toggleSelected(key:string){setSelectedNotifications(current=>current.includes(key)?current.filter(value=>value!==key):[...current,key])}
  return <><Tabs active="Notifications"/><div className="notification-hero"><div className="notification-hero-top"><span className="notification-big-icon"><Bell size={20}/></span><div><div className="eyebrow">ORGANIZATION ACTIVITY</div><h2>Shuffle notifications</h2><p>{notifications.length} records · {connection?.org?.name||'Selected organization tree'}</p></div><button className="button-light" onClick={()=>refresh()}><RefreshCw size={14}/> Refresh</button></div><div className="notification-summary"><div><small>ALL</small><b>{notifications.length}</b></div><div><small>UNREAD</small><b>{counts.unread}</b></div><div><small>READ</small><b>{counts.read}</b></div>{counts.unknown>0&&<div><small>READ STATE NOT PROVIDED</small><b>{counts.unknown}</b></div>}</div></div><div className="notification-filter-tabs" role="tablist" aria-label="Filter notifications">{([['all','All',notifications.length],['unread','Unread',counts.unread],['read','Read',counts.read]] as const).map(([value,label,count])=><button type="button" role="tab" aria-selected={notificationFilter===value} className={notificationFilter===value?'active':''} key={value} onClick={()=>{setNotificationFilter(value);setNotificationPage(1);setSelectedNotifications([])}}>{label}<b>{count}</b></button>)}</div><div className="notification-toolbar"><label className="notification-select-all"><input type="checkbox" aria-label="Select all unread notifications on this page" checked={selectable.length>0&&selectedOnPage===selectable.length} onChange={event=>setSelectedNotifications(current=>event.target.checked?[...new Set([...current,...selectable.map(notificationKey)])]:current.filter(key=>!selectable.some((item:any)=>notificationKey(item)===key)))}/><span>Select page</span></label><span className="notification-selected-count">{selectedNotifications.length} selected</span><button className="button-light mark-read-button" disabled={!selectedNotifications.length||markingNotificationKeys.size>0} onClick={()=>void updateNotifications(notifications.filter((item:any)=>selectedNotifications.includes(notificationKey(item))),'read')}><Check size={14}/>{markingNotificationKeys.size?'Marking…':'Mark selected read'}</button><label className="page-size-control">Rows<select value={notificationPageSize} onChange={event=>{setNotificationPageSize(Number(event.target.value));setNotificationPage(1)}}><option value={15}>15</option><option value={30}>30</option><option value={60}>60</option></select></label></div>{notificationActionError&&<div className="form-error notification-action-error">{notificationActionError}</div>}<div className="notification-feed">{pageItems.map((item:any,i:number)=>{const state=readState(item);const key=notificationKey(item);const notificationId=String(item.id||item.notification_id||item.org_notification_id||'');const pending=markingNotificationKeys.has(key);return <article className={`notification-card ${state==='unread'?'is-unread':''} ${pending?'is-marking':''}`} key={`${key||'missing'}:${i}`}><label className="notification-check-wrap" title="Select notification"><input type="checkbox" aria-label={`Select ${item.title||item.name||'notification'}`} disabled={state==='read'||!notificationId||pending} checked={selectedNotifications.includes(key)} onChange={()=>toggleSelected(key)}/></label><span className={`notification-card-icon ${state}`} >{state==='read'?<Check size={16}/>:<AlertTriangle size={16}/>}</span><div className="notification-card-content"><div className="notification-card-meta"><span>{item.type||item.notification_type||'SHUFFLE NOTIFICATION'}</span><span className={`notification-state ${state}`}>{state==='unknown'?'STATE UNKNOWN':state.toUpperCase()}</span></div><h3>{item.title||item.name||item.subject||item.notification||'Shuffle notification'}</h3>{(item.description||item.message)&&<p>{item.description||item.message}</p>}<div className="notification-card-foot"><span>{item._shufflegrid_org_name||connection?.org?.name||'—'}</span><time>{formatTime(item.created_at||item.timestamp||item.created)}</time>{state!=='read'&&<button className="notification-mark-one" disabled={!notificationId||pending} onClick={()=>void updateNotifications([item],'read')}>{pending?<><Activity size={12} className="spin"/> Updating…</>:<><Check size={12}/> Mark read</>}</button>}<button className={`notification-mark-one notification-disable-one ${notificationDisabled(item)?'is-disabled':''}`} title="Disabling a notification makes it so similar notifications to this one will NOT be re-opened. It will NOT forward notifications to your notification workflow, but WILL still keep counting." disabled={!notificationId||pending} onClick={()=>void updateNotifications([item],notificationDisabled(item)?'enable':'disable')}>{pending?<><Activity size={12} className="spin"/> Updating…</>:notificationDisabled(item)?<><Bell size={12}/> Enable</>:<><BellOff size={12}/> Disable</>}</button></div></div></article>})}{!pageItems.length&&<div className="panel"><Empty title={errors.notifications?'Notifications unavailable':notificationFilter==='read'?'No read notifications':'No notifications returned'} message={errors.notifications||'Shuffle returned no notification records for this filter.'} onRefresh={refresh}/></div>}</div><PaginationControls page={notificationPage} pageSize={notificationPageSize} total={filteredNotifications.length} onPage={setNotificationPage} /></>;
 }

 if(route==='automation/consumption'){
  const statsData=filteredStats;
  const rangeStart=Number(statsData?.after)*1000,rangeEnd=Number(statsData?.before)*1000;
  const rowTime=(item:any)=>{const value=item?.date||item?.day||item?.updated||item?.timestamp;if(typeof value==='number')return value<1e12?value*1000:value;return Date.parse(String(value||''))};
  const inSelectedRange=(item:any)=>{const date=rowTime(item);return Number.isFinite(date)&&(!Number.isFinite(rangeStart)||date>=rangeStart)&&(!Number.isFinite(rangeEnd)||date<=rangeEnd)};
  const daily=list(statsData?.daily_statistics,'daily_statistics').filter(inSelectedRange);
  const periodDaily=(source:any)=>{const root=Array.isArray(source)?source[0]:source;const nested=root?.stats||root?.data;const rowsSource=Array.isArray(root?.daily_statistics)?root.daily_statistics:Array.isArray(nested?.daily_statistics)?nested.daily_statistics:[];return rowsSource.filter(inSelectedRange)};
  const periodMetric=(source:any,aliases:string[]):number|null=>{const filtered=periodDaily(source);return filtered.length?metricValue({daily_statistics:filtered},aliases):null};
  const tenantUsage=list(statsData?.organizations,'organizations').map((item:any)=>({
   ...item,
   appRuns:periodMetric(item.response,statAliases.app),
   aiTokens:periodMetric(item.response,statAliases.tokens),
   sms:periodMetric(item.response,statAliases.sms),
   email:periodMetric(item.response,statAliases.email),
  }));
  const tenantRootId=connection?.org?.id||'';
  const parentUsage=tenantUsage.filter((item:any)=>item.organization_id===tenantRootId);
  const childUsage=tenantUsage.filter((item:any)=>item.organization_id!==tenantRootId);
  const descendantIds=new Set<string>(tenantRootId?[tenantRootId]:[]);let foundDescendant=true;while(foundDescendant){foundDescendant=false;for(const org of organizations)if(org.parentId&&descendantIds.has(org.parentId)&&!descendantIds.has(org.id)){descendantIds.add(org.id);foundDescendant=true}}
  const expectedTenantCount=descendantIds.size;
  const sumReported=(items:any[],key:string,zeroWhenEmpty=false):number|null=>{if(!items.length)return zeroWhenEmpty?0:null;if(items.some(item=>item[key]===null||item[key]===undefined))return null;return items.reduce((sum:number,item:any)=>sum+Number(item[key]||0),0)};
  const parentAppRuns=sumReported(parentUsage,'appRuns');
  const childAppRuns=childUsage.length===expectedTenantCount-1?sumReported(childUsage,'appRuns',true):null;
  const tenantStatsComplete=tenantUsage.length===expectedTenantCount;
  const aiTokens=tenantStatsComplete?sumReported(tenantUsage,'aiTokens'):null;
  const sms=tenantStatsComplete?sumReported(tenantUsage,'sms'):null;
  const email=tenantStatsComplete?sumReported(tenantUsage,'email'):null;
  const aiAppRuns=aiTokens===null?null:aiTokens/1_000_000*300;
  const smsAppRuns=sms===null?null:sms*3;
  const emailAppRuns=email===null?null:email*2;
  const cloudInputs=[parentAppRuns,childAppRuns,aiAppRuns,smsAppRuns,emailAppRuns];
  const cloudAppRuns=cloudInputs.every((value):value is number=>value!==null)?cloudInputs.reduce((sum:number,value:number)=>sum+value,0):null;
  const formatReported=(value:number|null)=>value===null?'—':value.toLocaleString(undefined,{maximumFractionDigits:1});
  const total=(key:string)=>daily.reduce((sum:number,item:any)=>sum+(Number(item?.[key])||0),0);
  const workflowCountKeys=workflows.map((workflow:any)=>`${workflow._shufflegrid_org_id||workflow.org_id||''}:${workflow.id||workflow.workflow_id||''}`);
  const workflowExecutions=workflowCountKeys.length&&workflowCountKeys.every((key:string)=>workflowCounts[key]!==undefined&&workflowCounts[key]!==null)?workflowCountKeys.reduce((sum:number,key:string)=>sum+(workflowCounts[key]||0),0):workflowCountKeys.length?null:0;
  const estimatedAppRunKeys=workflowCountKeys.filter((key:string)=>workflowCounts[key]!==undefined&&workflowCounts[key]!==null&&workflowNodeCounts[key]!==undefined&&workflowNodeCounts[key]!==null);
  const estimatedWorkflowAppRuns=estimatedAppRunKeys.reduce((sum:number,key:string)=>sum+(workflowCounts[key]||0)*(workflowNodeCounts[key]||0),0);
  const appRunEstimateComplete=workflowCountKeys.length>0&&estimatedAppRunKeys.length===workflowCountKeys.length;
  const hasWorkflowAppRunEstimate=estimatedAppRunKeys.length>0;
  const metricDefs=[['workflow_executions','Workflow executions'],['workflow_executions_finished','Finished'],['workflow_executions_failed','Failed'],['app_executions','App executions'],['app_executions_failed','App failures'],['subflow_executions','Subflow executions'],['cloud_executions','Cloud executions'],['onprem_executions','On-prem executions'],['ai_executions','AI executions'],['api_usage','API usage']];
  const metrics=metricDefs.filter(([key])=>daily.some((item:any)=>item?.[key]!==undefined&&item?.[key]!==null)).map(([key,name])=>[name,total(key)] as const);
  const dailyTotals=new Map<string,{day:string;runs:number;failed:number}>();
  for(const item of daily){const key=String(item.date||item.day||item.updated||'Reported');const current=dailyTotals.get(key)||{day:formatTime(item.date||item.day||item.updated),runs:0,failed:0};current.runs+=Number(item.workflow_executions)||0;current.failed+=Number(item.workflow_executions_failed)||0;dailyTotals.set(key,current)}
  const chart=[...dailyTotals.values()];
  const periodStatsInspection={range:statsRangeLabel,organizations:tenantUsage.map((item:any)=>({organization:item.organization,organization_id:item.organization_id,daily_statistics:periodDaily(item.response)})),daily_statistics:daily};
  return <><Tabs active="Consumption"/><div className="consumption-hero"><div><div className="eyebrow">SHUFFLE REPORTED USAGE</div><h2>Consumption at a glance</h2><p>Usage measures returned from {connection?.org?.name||'the selected organization'} and its child tenants.</p><div className="consumption-data-delay"><Activity size={13}/> Today’s data is not included. Shuffle stats can take 12–24 hours to sync.</div></div><button className="button-light" onClick={()=>setStatsRangeRefresh(value=>value+1)}><RefreshCw size={14}/> Refresh range</button><div className="consumption-hero-mark"><Activity size={28}/></div></div><section className="panel consumption-range-controls"><div className="consumption-range-head"><div><div className="panel-title">Filter usage by date</div><div className="panel-caption">{statsRangeLabel||'Select a time period'} · requested directly from each tenant stats API</div></div>{(statsRangeLoading||workflowCountLoading)&&<span className="live-fetching"><Activity size={12} className="spin"/> Loading date data · {statsRangeProgress.completed+workflowCountProgress.completed}/{statsRangeProgress.total+workflowCountProgress.total}</span>}</div><div className="consumption-range-fields"><label>Time period<select value={statsPeriod} onChange={event=>setStatsPeriod(event.target.value as typeof statsPeriod)}><option value="24h">Last 24 hours</option><option value="lastMonth">Last month</option><option value="thisMonth">This month</option><option value="90d">Last 90 days</option><option value="lastYear">Last year</option><option value="thisYear">This year</option><option value="custom">Custom date range</option></select></label>{statsPeriod==='custom'&&<><label>Start date<input type="date" value={statsFrom} onChange={event=>setStatsFrom(event.target.value)}/></label><label>End date<input type="date" value={statsTo} onChange={event=>setStatsTo(event.target.value)}/></label></>}</div>{(statsRangeLoading||workflowCountLoading)&&<div className="consumption-range-progress" role="progressbar" aria-valuemin={0} aria-valuemax={statsRangeProgress.total+workflowCountProgress.total} aria-valuenow={statsRangeProgress.completed+workflowCountProgress.completed}><i style={{width:`${statsRangeProgress.total+workflowCountProgress.total?Math.max(3,(statsRangeProgress.completed+workflowCountProgress.completed)/(statsRangeProgress.total+workflowCountProgress.total)*100):3}%`}}/></div>}{statsRangeError&&<p className="consumption-range-error">{statsRangeError}</p>}{workflowCountError&&<p className="consumption-range-error">Workflow execution counts: {workflowCountError}</p>}</section>{statsData?<><section className="panel cloud-run-estimate"><div className="cloud-run-heading"><span className="usage-summary-icon"><Boxes size={17}/></span><div><div className="panel-title">Estimated cloud app runs</div><div className="panel-caption">Parent tenant + child tenants + converted service usage</div></div><b>{formatReported(cloudAppRuns)}</b></div><div className="consumption-estimate-strip"><div><small>Workflow executions · selected period</small><b>{workflowExecutions===null?'—':workflowExecutions.toLocaleString()}</b></div><div><small>Workflow app runs · estimated</small><b>{hasWorkflowAppRunEstimate?estimatedWorkflowAppRuns.toLocaleString():'—'}</b><small>{appRunEstimateComplete?'All workflows counted':`Partial · ${estimatedAppRunKeys.length}/${workflowCountKeys.length} workflows`}</small></div><div><small>AI Agent tokens reported</small><b>{formatReported(aiTokens)}</b></div><div><small>AI token conversion · ÷ 1M × 300</small><b>{formatReported(aiAppRuns)} app runs</b></div><div><small>Cloud app runs · stats based</small><b>{formatReported(cloudAppRuns)}</b></div></div><div className="cloud-run-breakdown"><div><small>Parent tenant app runs</small><b>{formatReported(parentAppRuns)}</b></div><div><small>All child tenant app runs</small><b>{formatReported(childAppRuns)}</b></div><div><small>AI tokens · {formatReported(aiTokens)}</small><b>+{formatReported(aiAppRuns)} runs</b></div><div><small>SMS · {formatReported(sms)} × 3</small><b>+{formatReported(smsAppRuns)} runs</b></div><div><small>Email · {formatReported(email)} × 2</small><b>+{formatReported(emailAppRuns)} runs</b></div></div><p className="cloud-run-note">This is an estimate based on your workflow executions and reported AI Agent token usage. Conversions: 1 million AI tokens = 300 app runs · 1 SMS = 3 app runs · 1 email = 2 app runs. Stats accuracy may be delayed by 24 hours. For exact numbers, contact <a href="mailto:support@shuffler.io">support@shuffler.io</a>.</p></section><section className="panel tenant-usage-panel"><div className="panel-head"><div><div className="panel-title">Tenant usage</div><div className="panel-caption">Parent and child totals from each organization’s Shuffle stats API</div></div><span className="source-chip">{tenantUsage.length} TENANTS</span></div>{tenantUsage.length?<div className="tenant-usage-grid">{tenantUsage.map((item:any)=><article className="tenant-usage-card" key={item.organization_id}><span className={`tenant-usage-mark ${item.organization_id===connection?.org?.id?'parent':''}`}>{item.organization_id===connection?.org?.id?'P':'C'}</span><div><b>{item.organization||item.organization_id}</b><small>{item.organization_id===connection?.org?.id?'Parent tenant':'Child tenant'}</small></div><div><small>App runs</small><b>{formatReported(item.appRuns)}</b></div><div><small>AI tokens</small><b>{formatReported(item.aiTokens)}</b></div><div><small>SMS · Email</small><b>{formatReported(item.sms)} · {formatReported(item.email)}</b></div></article>)}</div>:<div className="chart-empty"><Activity size={20}/><p>Tenant totals are unavailable in the current stats response.</p></div>}</section><div className="usage-summary-grid">{metrics.slice(0,4).map(([name,value],i)=><div className="usage-summary-card" key={name}><span className={`usage-summary-icon tone-${i}`}><Activity size={16}/></span><small>{name}</small><b>{Number(value).toLocaleString()}</b><span>Shuffle reported</span></div>)}</div><div className="panel consumption-chart-panel"><div className="panel-head"><div><div className="panel-title">Workflow activity</div><div className="panel-caption">Daily execution totals returned by Shuffle</div></div><span className="source-chip">{chart.length} DAYS</span></div>{chart.length?<div className="activity-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{top:8,right:8,left:-18,bottom:0}}><defs><linearGradient id="usageOrange" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff8544" stopOpacity={.3}/><stop offset="100%" stopColor="#ff8544" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:'var(--muted)',fontSize:10}}/><Tooltip contentStyle={{background:'var(--white)',border:'1px solid var(--line)',borderRadius:8,color:'var(--ink)'}}/><Area type="monotone" dataKey="runs" name="Workflow runs" stroke="#ff8544" strokeWidth={2.3} fill="url(#usageOrange)"/><Area type="monotone" dataKey="failed" name="Failed" stroke="#e27668" fill="none"/></AreaChart></ResponsiveContainer></div>:<div className="chart-empty"><Activity size={20}/><p>Shuffle did not return daily execution points for this period.</p></div>}</div><div className="panel consumption-metrics"><div className="panel-head"><div><div className="panel-title">All available usage fields</div><div className="panel-caption">Only metrics present in the API response are shown</div></div></div>{metrics.length?<div className="metric-grid">{metrics.map(([name,value])=><div key={name}><small>{name}</small><b>{Number(value).toLocaleString()}</b></div>)}</div>:<div className="chart-empty"><Activity size={20}/><p>Daily statistics were not included in the returned organization stats.</p></div>}</div><details className="panel"><summary className="panel-title">Inspect Shuffle stats response</summary><pre className="result-json">{JSON.stringify(scrub(periodStatsInspection),null,2)}</pre></details></>:<div className="panel"><Empty title={statsRangeLoading?'Loading selected date range':'Usage stats unavailable'} message={statsRangeError||'No stats were returned for this date range.'} onRefresh={()=>setStatsRangeRefresh(value=>value+1)}/></div>}</>;
 }

 if(route==='apps')return <><div className="panel runs-panel apps-table-panel"><div className="panel-head"><div><div className="panel-title">Organization apps</div><div className="panel-caption">Apps returned for this organization tree · {apps.length} loaded</div></div><button className="button-light" onClick={()=>refresh()}><RefreshCw size={14}/> Refresh</button></div><div className="apps-table-wrap"><table className="wide-table apps-table"><colgroup><col className="app-col-name"/><col className="app-col-org"/><col className="app-col-version"/><col className="app-col-category"/><col className="app-col-description"/></colgroup><thead><tr><th>APP</th><th>ORGANIZATION</th><th>VERSION</th><th>CATEGORY</th><th>DESCRIPTION</th></tr></thead><tbody>{apps.slice((appPage-1)*appPageSize,appPage*appPageSize).map((app:any,i:number)=><tr key={`${app._shufflegrid_org_id||''}:${id(app)||i}`}><td><span className="service-mark mark-1"><Boxes size={14}/></span><b>{label(app)}</b></td><td>{app._shufflegrid_org_name||connection?.org?.name||'—'}</td><td>{app.version||'—'}</td><td>{app.category||app.app_type||'—'}</td><td className="app-description" title={app.description||''}><span>{app.description||'—'}</span></td></tr>)}</tbody></table></div>{!apps.length&&<Empty title="No organization apps returned" message={errors.apps||'Shuffle returned no apps for this organization tree.'} onRefresh={refresh}/>}</div><PaginationControls page={appPage} pageSize={appPageSize} total={apps.length} onPage={setAppPage} onPageSize={size=>{setAppPageSize(size);setAppPage(1)}}/></>;

 if(route==='environments')return <><div className="panel runs-panel"><div className="panel-head"><div><div className="panel-title">Shuffle environments</div><div className="panel-caption">Runtime environments returned for the selected organization tree</div></div><button className="button-light" onClick={()=>refresh()}><RefreshCw size={14}/> Refresh</button></div><table className="wide-table"><thead><tr><th>ENVIRONMENT</th><th>ORGANIZATION</th><th>TYPE</th><th>REGISTERED</th><th>STATUS</th></tr></thead><tbody>{resources.environments.map((environment:any,i:number)=><tr key={`${environment._shufflegrid_org_id||''}:${id(environment)||i}`}><td><b>{label(environment)}</b></td><td>{environment._shufflegrid_org_name||connection?.org?.name||'—'}</td><td>{environment.Type||environment.type||environment.run_type||'—'}</td><td>{environment.Registered===undefined?(environment.registered===undefined?'—':String(environment.registered)):String(environment.Registered)}</td><td>{environment.archived===true?'Archived':environment.disabled===true?'Disabled':environment.Registered===true||environment.registered===true?'Registered':'—'}</td></tr>)}</tbody></table>{!resources.environments.length&&<Empty title="No environments returned" message={errors.environments||'Shuffle returned no runtime environments for this organization tree.'} onRefresh={refresh}/>}<details className="environment-raw"><summary>Inspect API records</summary><pre className="result-json">{JSON.stringify(scrub(resources.environments),null,2)}</pre></details></div></>;

 if(route.startsWith('integrations/shuffle/'))return <div className="panel"><div className="detail-head"><span className="service-mark mark-shuffle"><Workflow size={21}/></span><div className="detail-title"><span className="eyebrow">DIRECT SHUFFLE CONNECTION</span><h2>{connection?.baseUrl}</h2><p>{connection?.org?.name||'Active organization'} · API key is held in browser memory only</p></div><button className="button-light" onClick={()=>refresh()}><RefreshCw size={14}/> Sync all</button></div><pre className="result-json">{JSON.stringify({organizations:connection?.org?1:'active org',workflows:workflows.length,apps:apps.length,notifications:notifications.length,environments:resources.environments.length,executions:executions.length,errors},null,2)}</pre></div>;

 return null;
}

function ExecutionDetail({executionId,organizationId,initialRun,organizations}:{executionId:string;organizationId?:string;initialRun:any;organizations:any[]}){
 const {connection,pollExecution,api}=useShuffle();
 const initialWorkflowId=String(initialRun?.workflow_id||initialRun?.workflow?.id||'');
 const [data,setData]=useState<any>(initialRun?{execution:initialRun}:null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[source,setSource]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let cancelled=false;setLoading(true);setError('');const load=async()=>{
  const orgIds=[organizationId,initialRun?._shufflegrid_org_id,initialRun?.org_id,connection?.org?.id,...organizations.map((org:any)=>org.id)].filter((value,index,array):value is string=>Boolean(value)&&array.indexOf(value)===index).slice(0,20);
  const workflowId=String(initialRun?.workflow_id||initialRun?.workflow?.id||'');
  let live:any=null,history:any=null,lastError='';
  try{live=await pollExecution(executionId)}catch{}
  if(workflowId){
   for(const orgId of orgIds){try{const response=await api(`/api/v2/workflows/${encodeURIComponent(workflowId)}/executions`,undefined,orgId);const page=list(response,'executions');history=page.find((run:any)=>String(run.execution_id||run.id||'')===executionId)||null;if(history)break}catch(e){lastError=e instanceof Error?e.message:lastError}}
  }
  if(cancelled)return;
  if(live||history||initialRun){setData({execution_id:executionId,workflow_id:workflowId||history?.workflow_id||history?.workflow?.id||'',...(initialRun?{execution_record:initialRun}:{}),...(history?{workflow_execution:history}:{}),...(live?{live_result:live}:{})});setSource(live?'Live execution result':'Shuffle execution history');setError('')}
  else setError(lastError||'Shuffle returned no execution history for this ID in the accessible organizations.');
  setLoading(false);
 };
 void load();return()=>{cancelled=true};
 },[executionId,organizationId,initialRun,organizations,connection?.org?.id,pollExecution,api,attempt]);
 const workflowId=String(data?.workflow_id||initialWorkflowId||data?.workflow_execution?.workflow_id||'');
 const statusValue=String(data?.live_result?.status||data?.workflow_execution?.status||initialRun?.status||'');
 const workflowHref=workflowId&&connection?.baseUrl?`${connection.baseUrl}/workflows/${encodeURIComponent(workflowId)}?execution_id=${encodeURIComponent(executionId)}`:'';
 return <><Tabs active="Executions"/><div className="detail-head panel"><span className="workflow-icon big blue"><Activity size={21}/></span><div className="detail-title"><span className="eyebrow">SHUFFLE EXECUTION</span><h2>Execution {executionId}</h2><p>{loading?'Loading execution history and logs from Shuffle…':statusValue?`Status: ${statusValue}`:source||'Execution record'}</p><div className="detail-meta"><span>Workflow ID <b>{workflowId||'Not returned'}</b></span><span>Instance <b>{connection?.baseUrl}</b></span><span>Organization <b>{initialRun?._shufflegrid_org_name||connection?.org?.name||'Selected organization'}</b></span></div></div><button className="button-light" disabled={!workflowHref} onClick={()=>workflowHref&&window.open(workflowHref,'_blank','noopener,noreferrer')}><ExternalLink size={14}/> Open workflow in Shuffle</button></div>
  {loading&&<div className="panel execution-loading"><Activity className="spin" size={17}/> Checking the live result and workflow execution history…</div>}
  {error&&<div className="panel execution-detail-warning"><AlertTriangle size={15}/><span>{error}</span><button className="button-light" onClick={()=>setAttempt(value=>value+1)}>Retry lookup</button></div>}
  {data&&<><div className="execution-detail-summary"><div className="overview-kpi"><small>STATUS</small><b>{statusValue||'Not returned'}</b></div><div className="overview-kpi"><small>STARTED</small><b>{formatTime(data.workflow_execution?.started_at||initialRun?.started_at||initialRun?.start_time||data.live_result?.started_at)}</b></div><div className="overview-kpi"><small>COMPLETED</small><b>{formatTime(data.workflow_execution?.completed_at||initialRun?.completed_at||initialRun?.finished_at||data.live_result?.completed_at)}</b></div></div><section className="panel"><div className="panel-head"><div><div className="panel-title">Execution record and available details</div><div className="panel-caption">{source||'Returned by Shuffle'} · sensitive values redacted</div></div><span className="source-chip">{data.live_result?'LIVE RESULT':'HISTORY'}</span></div><pre className="result-json">{JSON.stringify(scrub(data),null,2)}</pre>{!data.live_result&&<p className="execution-detail-warning inline">Shuffle returned the execution summary. Detailed logs are available only when Shuffle exposes them for this execution.</p>}</section></>}
  {!loading&&!data&&!error&&<div className="panel"><Empty title="Execution details unavailable" message="Shuffle did not return an execution record or debug log." onRefresh={()=>setAttempt(value=>value+1)}/></div>}
 </>;
}

function WorkflowCard({workflow,baseUrl,selected,disabled,onSelect}:{workflow:any;baseUrl:string;selected:boolean;disabled:boolean;onSelect:()=>void}){
 const workflowId=String(workflow.id||workflow.workflow_id||'');
 const title=label(workflow),statusLabel=workflow.is_valid===true?'Valid':workflow.is_valid===false?'Invalid':String(workflow.status||'Status unavailable');
 return <article className={`workflow-card clean-workflow-card ${selected?'selected':''}`}>
  <div className="workflow-card-top"><label className="workflow-select clean-workflow-select" aria-label={`Select ${title}`}><input type="checkbox" disabled={disabled} checked={selected} onChange={onSelect}/></label><span className="workflow-org-mark"><Workflow size={14}/></span><span className="workflow-org-name" title={workflow._shufflegrid_org_name||''}>{workflow._shufflegrid_org_name||'Shuffle organization'}</span><span className={`workflow-status-chip ${workflow.is_valid===true?'valid':workflow.is_valid===false?'invalid':'unknown'}`}><i/>{statusLabel}</span></div>
  <a href={`${baseUrl}/workflows/${encodeURIComponent(workflowId)}`} target="_blank" rel="noreferrer" className="workflow-name" title={title}>{title}<ExternalLink size={13}/></a>
  <p className="workflow-description" title={workflow.description||''}>{workflow.description||'Description unavailable'}</p>
  <div className="workflow-card-meta"><span><Workflow size={12}/>{workflow._shufflegrid_org_name||'Organization workflow'}</span><span className="workflow-owner" title={workflow.owner||''}>{workflow.owner||'Owner unavailable'}</span></div>
  <div className="workflow-card-bottom"><a className="workflow-open-action" href={`${baseUrl}/workflows/${encodeURIComponent(workflowId)}`} target="_blank" rel="noreferrer">Open in Shuffle <ExternalLink size={13}/></a></div>
 </article>;
}

function PaginationControls({page,pageSize,total,onPage,onPageSize}:{page:number;pageSize:number;total:number;onPage:(page:number)=>void;onPageSize?:(size:number)=>void}){
 const pages=Math.max(1,Math.ceil(total/pageSize));const start=total?((page-1)*pageSize)+1:0;const end=Math.min(page*pageSize,total);
 return <div className="pagination-controls"><span>{start}–{end} of {total}</span><div><button type="button" className="button-light" disabled={page<=1} onClick={()=>onPage(Math.max(1,page-1))}>Previous</button><b>{page} / {pages}</b><button type="button" className="button-light" disabled={page>=pages} onClick={()=>onPage(Math.min(pages,page+1))}>Next</button></div>{onPageSize&&<label>Rows<select value={pageSize} onChange={event=>onPageSize(Number(event.target.value))}><option value={15}>15</option><option value={30}>30</option><option value={60}>60</option></select></label>}</div>
}
function Tabs({active}:{active:string}){return <div className="automation-tabs">{[['Workflow library','Workflows','automation/shuffle/workflows'],['Executions','Executions','automation/shuffle/executions'],['Notifications','Notifications','automation/shuffle/notifications'],['Consumption','Consumption','automation/consumption']].map(([label,name,path])=><Link key={name} href={`/app/${path}`} className={active===name?'active':''}>{label}</Link>)}</div>}
function Empty({title,message,onRefresh}:{title:string,message:string,onRefresh:()=>void}){return <div className="empty-state"><span className="empty-icon"><Workflow size={21}/></span><b>{title}</b><p>{message}</p><button className="button-light" onClick={onRefresh}>Try again <RefreshCw size={13}/></button></div>}
function formatTime(value:any){if(value===undefined||value===null||value==='')return '—';const date=typeof value==='number'?new Date(value<1e12?value*1000:value):new Date(value);return Number.isNaN(date.getTime())?String(value):date.toLocaleString()}
