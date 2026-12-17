'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowLeft, ArrowRight, Clock3, RefreshCw, Search, Workflow } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { useShuffle } from '../lib/ShuffleContext';

const recordList=(value:any,...keys:string[])=>{
 if(Array.isArray(value))return value;
 for(const key of keys)if(Array.isArray(value?.[key]))return value[key];
 return [];
};
const dateLabel=(value:any)=>{
 if(value===undefined||value===null||value==='')return '—';
 const stamp=typeof value==='number'?new Date(value<1e12?value*1000:value):new Date(value);
 return Number.isNaN(stamp.getTime())?String(value):stamp.toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
};
const epochNow=()=>Math.floor(Date.now()/1000);

export default function ExecutionBrowser(){
 const {connection,resources,api,refresh}=useShuffle();
 const workflows=resources.workflows;
 const [workflowId,setWorkflowId]=useState('');
 const [statusFilter,setStatusFilter]=useState('');
 const [range,setRange]=useState('24h');
 const [search,setSearch]=useState('');
 const [pageSize,setPageSize]=useState(30);
 const [cursors,setCursors]=useState<(string|undefined)[]>([undefined]);
 const [nextCursor,setNextCursor]=useState('');
 const [runs,setRuns]=useState<any[]>([]);
 const [timeline,setTimeline]=useState<any[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [timelineError,setTimelineError]=useState('');
 const [revision,setRevision]=useState(0);
 const generation=useRef(0);
 const pageIndex=cursors.length-1;

 useEffect(()=>{setCursors([undefined])},[connection?.org?.id,workflowId,statusFilter,range,pageSize]);

 useEffect(()=>{
  if(!connection)return;
  const requestId=++generation.current;
  let cancelled=false;
  const load=async()=>{
   setLoading(true);setError('');setTimelineError('');
   const now=epochNow();
   const startByRange:Record<string,number>={'1h':3600,'24h':86400,'7d':604800,'30d':2592000};
   const body:Record<string,unknown>={limit:pageSize,suborg_runs:true};
   if(workflowId)body.workflow_id=workflowId;
   if(statusFilter)body.status=statusFilter;
   if(startByRange[range]){body.start_time=String(now-startByRange[range]);body.end_time=String(now)}
   if(cursors[pageIndex])body.cursor=cursors[pageIndex];
   const runsPromise=api('/workflows/search',{method:'POST',body:JSON.stringify(body)},connection.org?.id||'');
   const timelinePromise=workflowId?api(`/api/v2/workflows/${encodeURIComponent(workflowId)}/executions`,undefined,connection.org?.id||'').catch((reason:any)=>{throw reason}):Promise.resolve(null);
   const [runsResult,timelineResult]=await Promise.allSettled([runsPromise,timelinePromise]);
   if(cancelled||generation.current!==requestId)return;
   if(runsResult.status==='fulfilled'){
    const unique = new Map<string,any>();
    recordList(runsResult.value,'runs','executions').forEach((run:any,index:number)=>{
     const executionId=String(run?.execution_id||run?.id||'');
     const orgId=String(run?._shufflegrid_org_id||run?.org_id||run?.organization_id||connection.org?.id||'');
     const key=executionId?`${orgId}:${executionId}`:`${orgId}:row-${index}`;
     if(!unique.has(key))unique.set(key,run);
    });
    setRuns([...unique.values()]);
    setNextCursor(String(runsResult.value?.cursor||runsResult.value?.next_cursor||''));
   }else{setRuns([]);setNextCursor('');setError(runsResult.reason instanceof Error?runsResult.reason.message:'Shuffle execution search failed.');}
   if(timelineResult.status==='fulfilled'&&timelineResult.value){
    const points=recordList(timelineResult.value,'timeline');
    setTimeline(points.map((point:any)=>({time:dateLabel(point.bucket),count:Number(point.count)||0,raw:Number(point.bucket)||0})));
   }else if(timelineResult.status==='rejected'){setTimeline([]);setTimelineError(timelineResult.reason instanceof Error?timelineResult.reason.message:'Workflow timeline is unavailable.');}
   else setTimeline([]);
   setLoading(false);
  };
  void load();
  return()=>{cancelled=true};
 },[connection,api,workflowId,statusFilter,range,pageSize,cursors,pageIndex,revision]);

 const visibleRuns=useMemo(()=>runs.filter((run:any)=>{
  const workflowName=workflows.find((item:any)=>String(item.id||item.workflow_id||'')===String(run.workflow_id||''))?.name||run.workflow_name||'';
  const haystack=[run.execution_id,run.id,run.workflow_id,run.status,workflowName].join(' ').toLowerCase();
  return haystack.includes(search.trim().toLowerCase());
 }),[runs,workflows,search]);
 const finished=visibleRuns.filter((run:any)=>String(run.status||'').toUpperCase()==='FINISHED').length;
 const failed=visibleRuns.filter((run:any)=>/fail|abort/i.test(String(run.status||''))).length;
 const avgDuration=visibleRuns.map((run:any)=>Number(run.completed_at)-Number(run.started_at)).filter((seconds:number)=>Number.isFinite(seconds)&&seconds>=0);
 const medianDuration=avgDuration.length?avgDuration.sort((a:number,b:number)=>a-b)[Math.floor(avgDuration.length/2)]:null;

 return <div className="overview-page execution-browser">
  <div className="page-heading"><div><div className="eyebrow"><Activity size={13}/> LIVE EXECUTION SEARCH</div><h1>Workflow executions</h1><p>Search Shuffle run history by workflow, status, and time window.</p></div><button className="button-light" disabled={loading} onClick={()=>{setRevision(value=>value+1);void refresh()}}><RefreshCw size={14}/> Refresh</button></div>
  <section className="execution-filter-panel panel">
   <label><span>Workflow</span><select value={workflowId} onChange={event=>setWorkflowId(event.target.value)}><option value="">All workflows</option>{workflows.map((workflow:any,index:number)=>{const id=String(workflow.id||workflow.workflow_id||'');const orgId=String(workflow._shufflegrid_org_id||'');return <option key={`${orgId}:${id||index}`} value={id}>{workflow.name||workflow.title||id}{workflow._shufflegrid_org_name?` · ${workflow._shufflegrid_org_name}`:''}</option>})}</select></label>
   <label><span>Status</span><select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="">All statuses</option><option value="FINISHED">Finished</option><option value="FAILED">Failed</option><option value="ABORTED">Aborted</option><option value="EXECUTING">Executing</option><option value="WAITING">Waiting</option></select></label>
   <label><span>Time window</span><select value={range} onChange={event=>setRange(event.target.value)}><option value="1h">Last hour</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All available time</option></select></label>
   <div className="table-search execution-search"><Search size={14}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Find workflow or execution ID"/></div>
  </section>
  <div className="execution-summary-grid"><article className="panel"><span>ON THIS PAGE</span><b>{visibleRuns.length}</b><small>Shuffle records</small></article><article className="panel"><span>FINISHED</span><b>{finished}</b><small>completed runs</small></article><article className="panel"><span>FAILED / ABORTED</span><b>{failed}</b><small>needs review</small></article><article className="panel"><span>MEDIAN DURATION</span><b>{medianDuration===null?'—':`${medianDuration.toLocaleString()}s`}</b><small>completed records on page</small></article></div>
  {workflowId&&<section className="panel execution-timeline-panel"><div className="panel-head"><div><div className="panel-title">Execution timeline</div><div className="panel-caption">Bucketed counts from Shuffle’s v2 workflow history endpoint</div></div><span className="source-chip">{timeline.length} BUCKETS</span></div>{timeline.length?<div className="execution-timeline"><ResponsiveContainer width="100%" height="100%"><AreaChart data={timeline}><defs><linearGradient id="executionTimelineFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff8544" stopOpacity={.35}/><stop offset="100%" stopColor="#ff8544" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="time" tick={{fill:'var(--muted)',fontSize:9}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'var(--white)',border:'1px solid var(--line)',borderRadius:8,color:'var(--ink)'}}/><Area type="monotone" dataKey="count" name="Executions" stroke="#ff8544" fill="url(#executionTimelineFill)" strokeWidth={2}/></AreaChart></ResponsiveContainer></div>:<div className="execution-timeline-empty">{timelineError||'No timeline data returned for this workflow.'}</div>}</section>}
  {error&&<div className="form-error execution-error"><AlertTriangle size={14}/>{error}</div>}
  <section className="panel runs-panel execution-table-panel"><div className="panel-head"><div><div className="panel-title">Execution records</div><div className="panel-caption">{loading?'Searching Shuffle…':`${visibleRuns.length} records on this cursor page`}{connection?.org?.name?` · ${connection.org.name} tenant tree`:''}</div></div><label className="execution-page-size">Rows<select value={pageSize} onChange={event=>setPageSize(Number(event.target.value))}><option value={15}>15</option><option value={30}>30</option><option value={50}>50</option><option value={100}>100</option></select></label></div>
   <div className="execution-table-scroll"><table className="wide-table"><thead><tr><th>WORKFLOW</th><th>EXECUTION ID</th><th>STATUS</th><th>STARTED</th><th>COMPLETED</th><th>DURATION</th><th/></tr></thead><tbody>{visibleRuns.map((run:any,index:number)=>{const executionId=String(run.execution_id||run.id||'');const wId=String(run.workflow_id||'');const workflow=workflows.find((item:any)=>String(item.id||item.workflow_id||'')===wId);const start=Number(run.started_at||run.start_time);const end=Number(run.completed_at||run.finished_at);const duration=Number.isFinite(start)&&Number.isFinite(end)&&end>=start?end-start:null;const state=String(run.status||run.execution_status||'Unknown');const orgId=String(run._shufflegrid_org_id||run.org_id||connection?.org?.id||'');const shuffleUrl=wId?`${connection?.baseUrl||'https://shuffler.io'}/workflows/${encodeURIComponent(wId)}?execution_id=${encodeURIComponent(executionId)}`:'';return <tr className="click-row" key={`${orgId}:${executionId||index}`} tabIndex={shuffleUrl?0:-1} aria-label={`Open ${executionId} in Shuffle`} onKeyDown={event=>{if(shuffleUrl&&(event.key==='Enter'||event.key===' ')){event.preventDefault();window.open(shuffleUrl,'_blank','noopener,noreferrer')}}} onClick={()=>shuffleUrl&&window.open(shuffleUrl,'_blank','noopener,noreferrer')}><td><span className="flow-dot"><Workflow size={14}/></span><span className="execution-name-cell"><b>{workflow?.name||run.workflow_name||wId||'Shuffle workflow'}</b><small>{run._shufflegrid_org_name||workflow?._shufflegrid_org_name||connection?.org?.name||'—'}</small></span></td><td className="mono">{executionId||'—'}</td><td><span className={`status ${/finish/i.test(state)?'good':/fail|abort/i.test(state)?'bad':'neutral'}`}><i/>{state}</span></td><td>{dateLabel(run.started_at||run.start_time)}</td><td>{dateLabel(run.completed_at||run.finished_at)}</td><td>{duration===null?'—':`${duration}s`}</td><td><ArrowRight size={14}/></td></tr>})}</tbody></table>{!loading&&!visibleRuns.length&&<div className="execution-empty"><Clock3 size={19}/><b>No matching executions</b><span>{error||'Try another status or time window.'}</span></div>}</div>
   <div className="execution-pagination"><button className="button-light" disabled={pageIndex===0||loading} onClick={()=>{setCursors(current=>current.slice(0,-1));setNextCursor('')}}><ArrowLeft size={13}/> Previous</button><span>Page {pageIndex+1} · cursor pagination</span><button className="button-light" disabled={!nextCursor||loading} onClick={()=>setCursors(current=>[...current.slice(0,pageIndex+1),nextCursor])}>Next <ArrowRight size={13}/></button></div>
  </section>
  <p className="execution-api-note">Source: <code>POST /api/v1/workflows/search</code>{workflowId&&<> and <code>GET /api/v2/workflows/{'{workflow_id}'}/executions</code></>}.</p>
 </div>;
}
