'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export type ShuffleOrg = { id: string; name: string; parentId?: string; depth?: number; [key: string]: unknown };
export type ShuffleConnection = { baseUrl: string; apiKey: string; org: ShuffleOrg | null };
type Resources = {
  workflows: any[]; apps: any[]; notifications: any[]; environments: any[]; executions: any[];
  stats: any | null; healthCheck: any | null; healthStats: any[]; liveExecutions: any[];
};
type SyncProgress = { completed: number; total: number; label: string; background?: boolean };
type ShuffleContextValue = {
  connection: ShuffleConnection | null;
  userEmail: string | null;
  organizations: ShuffleOrg[];
  resources: Resources;
  errors: Record<string, string>;
  connecting: boolean;
  sessionRestored: boolean;
  syncProgress: SyncProgress;
  connect: (baseUrl: string, apiKey: string, orgId?: string) => Promise<void>;
  refresh: () => Promise<void>;
  switchOrganization: (id: string) => Promise<void>;
  disconnect: () => void;
  api: (path: string, init?: RequestInit, orgId?: string) => Promise<any>;
  runWorkflow: (workflowId: string, input: unknown, start?: string, orgId?: string) => Promise<string>;
  pollExecution: (executionId: string) => Promise<any>;
};

const empty: Resources = { workflows: [], apps: [], notifications: [], environments: [], executions: [], stats: null, healthCheck: null, healthStats: [], liveExecutions: [] };
const Context = createContext<ShuffleContextValue | null>(null);

function cleanBase(value: string) {
  const parsed = new URL(value.trim());
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if ((!local && parsed.protocol !== 'https:') || !['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Use an HTTPS Shuffle instance URL. HTTP is allowed only for localhost.');
  return parsed.origin;
}
function rows(value: any, ...keys: string[]): any[] {
  if (Array.isArray(value)) return value;
  for (const key of keys) if (Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.results)) return value.results;
  return [];
}
function orgName(org: any) { return String(org?.name || org?.org || 'Shuffle organization'); }
function payloadRows(value: any, keys: string[], fields: string[]) {
  const found = rows(value, ...keys);
  if (found.length) return found;
  for (const key of keys) if (value?.[key] && typeof value[key] === 'object' && fields.some(field => value[key][field] !== undefined)) return [value[key]];
  if (value && typeof value === 'object' && fields.some(field => value[field] !== undefined)) return [value];
  return [];
}
function mergeRecords(current:any[], incoming:any[]) {
  const unique=new Map<string,any>();
  for(const item of [...current,...incoming]){
    const id=String(item?.id||item?.workflow_id||item?.execution_id||item?.notification_id||item?.app_id||item?.environment_id||'');
    const org=String(item?._shufflegrid_org_id||item?.org_id||item?.organization_id||'');
    const identity=id?`${org}:${id}`:`${org}:${JSON.stringify(item)}`;
    if(!unique.has(identity))unique.set(identity,item);
  }
  return [...unique.values()];
}

export function ShuffleProvider({ children }: { children: React.ReactNode }) {
  const [connection, setConnection] = useState<ShuffleConnection | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [organizations, setOrganizations] = useState<ShuffleOrg[]>([]);
  const [resources, setResources] = useState<Resources>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [connecting, setConnecting] = useState(false);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress>({ completed: 0, total: 0, label: '' });
  const [executionAuth, setExecutionAuth] = useState<Record<string, string>>({});
  const [executionOrgIds, setExecutionOrgIds] = useState<Record<string, string>>({});
  const syncGeneration = useRef(0);
  const sessionRestoreStarted = useRef(false);
  const organizationWarnings = useRef<string[]>([]);

  const request = useCallback(async (conn: ShuffleConnection, path: string, init: RequestInit = {}, orgId?: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${conn.apiKey}`);
    headers.set('Accept', 'application/json');
    const scopedOrg = orgId === undefined ? conn.org?.id : orgId;
    if (scopedOrg) headers.set('Org-Id', scopedOrg);
    else headers.delete('Org-Id');
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const endpoint = path.startsWith('/') ? path : `/${path}`;
    // Do not send Shuffle's optional `truncate` header here. Several hosted regions
    // do not allow it in browser CORS preflights; workflows are loaded with the
    // standard endpoint and their full definitions are fetched only when needed.
    const apiPath = endpoint.startsWith('/api/v2/') ? endpoint : `/api/v1${endpoint}`;
    const response = await fetch(`${conn.baseUrl}${apiPath}`, { ...init, headers });
    let data: any;
    try { data = await response.json(); } catch { data = null; }
    if (!response.ok) throw new Error(data?.reason || data?.message || `Shuffle API returned ${response.status} for ${endpoint}.`);
    if (data?.success === false) throw new Error(data.reason || `Shuffle rejected ${endpoint}.`);
    return data;
  }, []);

  const discoverOrganizations = useCallback(async (conn: ShuffleConnection, roots: any[]) => {
    const discovered = new Map<string, ShuffleOrg>();
    const warnings: string[] = [];
    for (const raw of roots) if (raw?.id) {
      const id = String(raw.id);
      const parentId = String(raw.creator_org || raw.parent_org || raw.parent_org_id || '');
      discovered.set(id, { ...raw, id, name: orgName(raw), ...(parentId && parentId !== id ? { parentId } : {}), depth: parentId && parentId !== id ? 1 : 0 });
    }
    let frontier = [...discovered.values()].filter(org => !org.parentId);
    if (!frontier.length) frontier = [...discovered.values()];
    for (let depth = 0; frontier.length && depth < 6 && discovered.size < 500; depth += 1) {
      const pages = await Promise.all(frontier.map(async parent => {
        const children: any[] = [];
        let cursor = '';
        const seen = new Set<string>();
        for (let page = 0; page < 100; page += 1) {
          const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
          let result: any;
          try { result = await request(conn, `/orgs/${encodeURIComponent(parent.id)}/suborgs${query}`); }
          catch (error) {
            warnings.push(`${parent.name}: ${error instanceof Error ? error.message : 'Child organizations could not be loaded.'}`);
            break;
          }
          const batch = rows(result, 'subOrgs', 'suborgs', 'organizations');
          children.push(...batch);
          const next = String(result?.cursor || '');
          if (!next || seen.has(next) || !batch.length) break;
          seen.add(next);
          cursor = next;
        }
        return children.map(child => ({ ...child, id: String(child.id || ''), name: orgName(child), parentId: parent.id, depth: depth + 1 } as ShuffleOrg)).filter(child => child.id);
      }));
      const next: ShuffleOrg[] = [];
      for (const page of pages) for (const child of page) {
        const existing = discovered.get(child.id);
        const merged = existing ? { ...existing, ...child, parentId: existing.parentId || child.parentId } : child;
        discovered.set(child.id, merged);
        if (!existing && Array.isArray(merged.child_orgs) && merged.child_orgs.length) next.push(merged);
        if (discovered.size >= 500) break;
      }
      frontier = next;
    }
    if (discovered.size >= 500) warnings.push('Organization discovery reached its 500-organization safety limit.');
    return { organizations: [...discovered.values()], warnings };
  }, [request]);

  const loadResources = useCallback(async (conn: ShuffleConnection, orgs: ShuffleOrg[], preserveExisting = false) => {
    const generation = ++syncGeneration.current;
    const selected = conn.org;
    const descendants: ShuffleOrg[] = [];
    if (selected) {
      const parentIds = new Set([selected.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const org of orgs) if (org.parentId && parentIds.has(org.parentId) && !parentIds.has(org.id)) {
          parentIds.add(org.id); descendants.push(org); changed = true;
        }
      }
    }
    let statsRoot = selected;
    const ancestorGuard = new Set<string>();
    while (statsRoot?.parentId && !ancestorGuard.has(statsRoot.id)) {
      ancestorGuard.add(statsRoot.id);
      const parent = orgs.find(org => org.id === statsRoot?.parentId);
      if (!parent) break;
      statsRoot = parent;
    }
    const statsScopes: ShuffleOrg[] = [];
    if (statsRoot) {
      statsScopes.push(statsRoot);
      const treeIds = new Set([statsRoot.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const org of orgs) if (org.parentId && treeIds.has(org.parentId) && !treeIds.has(org.id)) {
          treeIds.add(org.id); statsScopes.push(org); changed = true;
        }
      }
    }
    type ResourceKind = 'workflows'|'apps'|'notifications'|'environments'|'executions';
    type Task = { kind: ResourceKind|'stats'|'healthCheck'|'healthStats'|'liveExecutions'|'executionCursor'; org: ShuffleOrg|null; run: () => Promise<any> };
    const next: Resources = preserveExisting ? {
      ...resources,
      workflows:[...resources.workflows],apps:[...resources.apps],notifications:[...resources.notifications],
      environments:[...resources.environments],executions:[...resources.executions],
      healthStats:[...resources.healthStats],liveExecutions:[...resources.liveExecutions],
    } : { ...empty };
    const errorsNext: Record<string,string> = {};
    const statsByOrg = new Map<string,{organization:string;organization_id:string;response:any}>();
    if (preserveExisting) for (const item of next.stats?.organizations||[]) statsByOrg.set(String(item.organization_id),item);
    let executionCursor='';
    const executionCursorSeen=new Set<string>();
    let executionFallback= false;
    const selectedOrgTasks=(org:ShuffleOrg|null):Task[]=>[
      {kind:'workflows',org,run:()=>request(conn,'/workflows',{},org?.id)},
      {kind:'apps',org,run:()=>request(conn,'/apps',{},org?.id)},
      {kind:'notifications',org,run:()=>request(conn,'/notifications',{},org?.id)},
      {kind:'environments',org,run:()=>request(conn,'/getenvironments',{},org?.id)},
    ];
    const searchExecutionPage=(org:ShuffleOrg|null,suborgRuns:boolean,cursor='')=>{
      const body:Record<string,unknown>={limit:100,suborg_runs:suborgRuns};
      if(cursor)body.cursor=cursor;
      return request(conn,'/workflows/search',{method:'POST',body:JSON.stringify(body)},org?.id);
    };
    const statsTask=(org:ShuffleOrg):Task=>({kind:'stats',org,run:()=>request(conn,`/orgs/${encodeURIComponent(org.id)}/stats`,{},org.id)});
    const selectedStats=statsScopes.filter(org=>org.id===statsRoot?.id||org.id===selected?.id);
    const remainingStats=statsScopes.filter(org=>!selectedStats.some(initial=>initial.id===org.id));
    const initialTasks:Task[]=[
      ...selectedOrgTasks(selected),
      {kind:'healthCheck',org:null,run:()=>request(conn,'/health',{},'')},
      {kind:'healthStats',org:null,run:()=>{const before=Math.floor(Date.now()/1000);const after=before-30*24*60*60;const onprem=!new URL(conn.baseUrl).hostname.endsWith('shuffler.io');return request(conn,`/health/stats?after=${after}&before=${before}${onprem?'&onprem=true':''}`,{},'')}},
      {kind:'liveExecutions',org:null,run:()=>request(conn,'/health/executions/live?mode=24h',{},'')},
      ...(selectedStats.map(statsTask)),
      {kind:'executions',org:selected,run:()=>searchExecutionPage(selected,descendants.length>0)},
    ];
    let completed=0;
    setErrors({});
    setSyncProgress({completed:0,total:initialTasks.length,label:'Loading selected organization'});
    const publish=()=>{
      if(generation!==syncGeneration.current)return;
      const statRows=[...statsByOrg.values()];
      next.stats=statRows.length?{organizations:statRows,daily_statistics:statRows.flatMap(item=>rows(item.response,'daily_statistics').map((day:any)=>({...day,organization_id:item.organization_id,organization:item.organization})))}:null;
      setResources({...next,workflows:[...next.workflows],apps:[...next.apps],notifications:[...next.notifications],environments:[...next.environments],executions:[...next.executions],healthStats:[...next.healthStats],liveExecutions:[...next.liveExecutions]});
      const errors={...errorsNext};
      if(organizationWarnings.current.length)errors.organizations=organizationWarnings.current.join(' · ');
      setErrors(errors);
    };
    const applyResult=(task:Task,result:any)=>{
      if(generation!==syncGeneration.current)return;
      if(task.kind==='executionCursor')return;
      if(task.kind==='stats'&&task.org){statsByOrg.set(task.org.id,{organization:task.org.name,organization_id:task.org.id,response:result});publish();return}
      if(task.kind==='healthCheck'){next.healthCheck=result;publish();return}
      if(task.kind==='healthStats'){next.healthStats=payloadRows(result,['stats','data'],['updated','total_executions','failed_executions']);publish();return}
      if(task.kind==='liveExecutions'){next.liveExecutions=payloadRows(result,['executions','stats','data'],['created_at','executing','finished','aborted','created']);publish();return}
      const field=task.kind==='executions'?'runs':task.kind;
      const tagged=rows(result,field,...(task.kind==='executions'?['executions']:[])).map(record=>{
        const recordOrg=orgs.find(org=>org.id===String(record?._shufflegrid_org_id||record?.org_id||record?.organization_id||''));
        return {...record,_shufflegrid_org_id:record?._shufflegrid_org_id||record?.org_id||record?.organization_id||task.org?.id,_shufflegrid_org_name:record?._shufflegrid_org_name||recordOrg?.name||task.org?.name};
      });
      const resourceKind=task.kind as ResourceKind;
      next[resourceKind]=mergeRecords(next[resourceKind],tagged);
      if(task.kind==='executions'){
        const cursor=String(result?.cursor||result?.next_cursor||'');
        if(cursor&&!executionCursorSeen.has(cursor)){executionCursor=cursor;executionCursorSeen.add(cursor)}
      }
      publish();
    };
    const recordError=(task:Task,error:any)=>{
      if(generation!==syncGeneration.current)return;
      const suffix=task.org?` (${task.org.name})`:'';
      const message=error instanceof Error?error.message:'Shuffle resource could not be loaded.';
      const kind=task.kind==='executionCursor'?'executions':task.kind;
      errorsNext[kind]=errorsNext[kind]?`${errorsNext[kind]} · ${task.org?.name||'instance'}: ${message}`:`${message}${suffix}`;
      publish();
    };
    const runSlots=async(tasks:Task[],slots:number,progress:(task:Task)=>void)=>{
      let index=0;
      await Promise.all(Array.from({length:Math.min(slots,tasks.length)},async()=>{
        while(index<tasks.length){const task=tasks[index++];try{const result=await task.run();applyResult(task,result)}catch(error){if(task.kind==='executions'&&descendants.length)executionFallback=true;else recordError(task,error)}finally{progress(task)}}
      }));
    };
    await runSlots(initialTasks,4,()=>{completed+=1;if(generation===syncGeneration.current)setSyncProgress({completed,total:initialTasks.length,label:'Loading selected organization'})});
    if(generation!==syncGeneration.current)return;
    const backgroundTasks:Task[]=[];
    for(const org of descendants)backgroundTasks.push(...selectedOrgTasks(org));
    for(const org of remainingStats)backgroundTasks.push(statsTask(org));
    if(executionCursor)backgroundTasks.push({kind:'executionCursor',org:selected,run:async()=>null});
    if(executionFallback)for(const org of selected?[selected,...descendants]:[])backgroundTasks.push({kind:'executions',org,run:()=>searchExecutionPage(org,false)});
    if(!backgroundTasks.length){setSyncProgress({completed:initialTasks.length,total:initialTasks.length,label:'Shuffle data ready'});return}
    let backgroundCompleted=0;
    let backgroundTotal=backgroundTasks.length;
    const progressBackground=(label='Syncing organization data')=>{if(generation===syncGeneration.current)setSyncProgress({completed:backgroundCompleted,total:backgroundTotal,label,background:true})};
    progressBackground('Loading remaining tenants in the background');
    const runBackgroundTask=async(task:Task)=>{
      if(task.kind==='executionCursor'){
        try{
          let cursor=executionCursor;executionCursor='';let page=0;const seen=new Set<string>();
          while(cursor&&page<100&&!seen.has(cursor)){
            seen.add(cursor);const pageResult=await searchExecutionPage(selected,descendants.length>0,cursor);
            const tagged=rows(pageResult,'runs','executions').map((run:any)=>({...run,_shufflegrid_org_id:run?._shufflegrid_org_id||selected?.id,_shufflegrid_org_name:run?._shufflegrid_org_name||selected?.name}));
            next.executions=mergeRecords(next.executions,tagged);publish();cursor=String(pageResult?.cursor||pageResult?.next_cursor||'');page+=1;backgroundCompleted+=1;backgroundTotal+=1;progressBackground('Loading execution history');
          }
        }catch(error){recordError(task,error)}finally{backgroundCompleted+=1;progressBackground()}
        return;
      }
      try{
        const result=await task.run();
        if(task.kind==='executions'&&executionFallback){
          const tagged=rows(result,'runs','executions').map((run:any)=>({...run,_shufflegrid_org_id:task.org?.id,_shufflegrid_org_name:task.org?.name}));
          next.executions=mergeRecords(next.executions,tagged);publish();
          let cursor=String(result?.cursor||result?.next_cursor||'');const seen=new Set<string>();let page=0;
          while(cursor&&page<100&&!seen.has(cursor)){
            seen.add(cursor);backgroundTotal+=1;progressBackground('Loading execution history');
            const pageResult=await searchExecutionPage(task.org,false,cursor);
            const more=rows(pageResult,'runs','executions').map((run:any)=>({...run,_shufflegrid_org_id:task.org?.id,_shufflegrid_org_name:task.org?.name}));
            next.executions=mergeRecords(next.executions,more);publish();cursor=String(pageResult?.cursor||pageResult?.next_cursor||'');backgroundCompleted+=1;page+=1;progressBackground('Loading execution history');
          }
        }else applyResult(task,result);
      }catch(error){recordError(task,error)}finally{backgroundCompleted+=1;progressBackground()}
    };
    let index=0;
    void Promise.all(Array.from({length:Math.min(4,backgroundTasks.length)},async()=>{while(index<backgroundTasks.length){const task=backgroundTasks[index++];await runBackgroundTask(task)}})).then(()=>{
      if(generation===syncGeneration.current)setSyncProgress({completed:backgroundTotal,total:backgroundTotal,label:'Shuffle data ready'});
    }).catch(error=>{
      if(generation===syncGeneration.current){recordError({kind:'executions',org:selected,run:async()=>null},error);setSyncProgress({completed:backgroundTotal,total:backgroundTotal,label:'Background sync finished with errors'})}
    });
  }, [request,resources]);

  const connect = useCallback(async (rawUrl: string, apiKey: string, orgId?: string) => {
    syncGeneration.current += 1;
    organizationWarnings.current = [];
    setConnection(null); setUserEmail(null); setOrganizations([]); setResources(empty); setErrors({}); setExecutionAuth({}); setExecutionOrgIds({});
    if (typeof window !== 'undefined') { try { window.sessionStorage.removeItem('shufflegrid-session'); } catch {} }
    setConnecting(true);
    setSyncProgress({ completed: 0, total: 1, label: 'Validating API key' });
    try {
      const baseUrl = cleanBase(rawUrl);
      const temp: ShuffleConnection = { baseUrl, apiKey, org: null };
      const [orgResponse, identityResponse] = await Promise.all([
        request(temp, '/orgs'),
        request(temp, '/getinfo').catch(() => null),
      ]);
      const identityCandidates = [identityResponse?.email, identityResponse?.username, identityResponse?.user?.email, identityResponse?.user?.username, identityResponse?.userinfo?.email, identityResponse?.userinfo?.username];
      setUserEmail(identityCandidates.map(value => String(value || '').trim()).find(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) || null);
      const roots = rows(orgResponse, 'orgs', 'organizations');
      const discovery = await discoverOrganizations(temp, roots);
      const discovered = discovery.organizations;
      organizationWarnings.current = discovery.warnings;
      const selected = orgId ? discovered.find(org => org.id === orgId) : discovered.find(org => !org.parentId) || discovered[0];
      if (orgId && !selected) throw new Error('That organization was not returned by Shuffle for this API key.');
      const conn: ShuffleConnection = { baseUrl, apiKey, org: selected || null };
      setOrganizations(discovered);
      setConnection(conn);
      setResources(empty);
      setErrors({});
      await loadResources(conn, discovered);
      if (typeof window !== 'undefined') {
        try { window.sessionStorage.setItem('shufflegrid-session', JSON.stringify({ baseUrl, apiKey, orgId: conn.org?.id || '' })); } catch {}
      }
    } catch (error) {
      organizationWarnings.current = [];
      setConnection(null); setUserEmail(null); setOrganizations([]); setResources(empty);
      setSyncProgress({ completed: 0, total: 0, label: '' });
      throw error;
    } finally { setConnecting(false); }
  }, [discoverOrganizations, loadResources, request]);

  useEffect(() => {
    if (sessionRestoreStarted.current) return;
    sessionRestoreStarted.current = true;
    const restore = async () => {
      let stored: { baseUrl?: string; apiKey?: string; orgId?: string } | null = null;
      try {
        const raw = window.sessionStorage.getItem('shufflegrid-session');
        if (raw) stored = JSON.parse(raw);
      } catch {
        try { window.sessionStorage.removeItem('shufflegrid-session'); } catch {}
      }
      if (!stored?.baseUrl || !stored.apiKey) {
        setSessionRestored(true);
        return;
      }
      try { await connect(stored.baseUrl, stored.apiKey, stored.orgId || undefined); }
      catch { try { window.sessionStorage.removeItem('shufflegrid-session'); } catch {} }
      finally { setSessionRestored(true); }
    };
    void restore();
  }, [connect]);

  const refresh = useCallback(async () => { if (connection) await loadResources(connection, organizations, true); }, [connection, organizations, loadResources]);
  const switchOrganization = useCallback(async (id: string) => {
    if (!connection) return;
    const selected = organizations.find(org => org.id === id);
    if (!selected) return;
    const next = { ...connection, org: selected };
    setConnection(next); setResources(empty); setErrors({});
    if (typeof window !== 'undefined') {
      try { window.sessionStorage.setItem('shufflegrid-session', JSON.stringify({ baseUrl: next.baseUrl, apiKey: next.apiKey, orgId: selected.id })); } catch {}
    }
    await loadResources(next, organizations, false);
  }, [connection, organizations, loadResources]);
  const disconnect = useCallback(() => { syncGeneration.current += 1; organizationWarnings.current = []; if (typeof window !== 'undefined') { try { window.sessionStorage.removeItem('shufflegrid-session'); } catch {} } setConnection(null); setUserEmail(null); setOrganizations([]); setResources(empty); setErrors({}); setExecutionAuth({}); setExecutionOrgIds({}); setSyncProgress({ completed: 0, total: 0, label: '' }); }, []);
  const api = useCallback(async (path: string, init?: RequestInit, orgId?: string) => {
    if (!connection) throw new Error('Connect to Shuffle to load this data.');
    return request(connection, path, init, orgId);
  }, [connection, request]);
  const runWorkflow = useCallback(async (workflowId: string, input: unknown, start = '', orgId?: string) => {
    if (!connection) throw new Error('Connect to Shuffle before running a workflow.');
    const result = await request(connection, `/workflows/${encodeURIComponent(workflowId)}/execute`, { method: 'POST', body: JSON.stringify({ execution_argument: JSON.stringify(input), start }) }, orgId);
    if (!result.execution_id) throw new Error('Shuffle accepted the request without returning an execution ID.');
    if (result.authorization) setExecutionAuth(previous => ({ ...previous, [result.execution_id]: result.authorization }));
    if (orgId) setExecutionOrgIds(previous => ({ ...previous, [result.execution_id]: orgId }));
    return String(result.execution_id);
  }, [connection, request]);
  const pollExecution = useCallback(async (executionId: string) => {
    if (!connection) throw new Error('Connect to Shuffle to view execution results.');
    const authorization = executionAuth[executionId];
    if (!authorization) throw new Error('The execution polling key is no longer in memory. Run the workflow again to monitor it.');
    return request(connection, '/streams/results', { method: 'POST', body: JSON.stringify({ execution_id: executionId, authorization }) }, executionOrgIds[executionId]);
  }, [connection, executionAuth, executionOrgIds, request]);

  const value = useMemo(() => ({ connection, userEmail, organizations, resources, errors, connecting, sessionRestored, syncProgress, connect, refresh, switchOrganization, disconnect, api, runWorkflow, pollExecution }), [connection, userEmail, organizations, resources, errors, connecting, sessionRestored, syncProgress, connect, refresh, switchOrganization, disconnect, api, runWorkflow, pollExecution]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useShuffle() {
  const value = useContext(Context);
  if (!value) throw new Error('useShuffle must be used inside ShuffleProvider.');
  return value;
}
