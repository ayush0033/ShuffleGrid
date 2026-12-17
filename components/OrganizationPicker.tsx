'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, LoaderCircle, Search } from 'lucide-react';
import type { ShuffleOrg } from '../lib/ShuffleContext';

export default function OrganizationPicker({organizations,active,onSwitch}:{organizations:ShuffleOrg[];active:ShuffleOrg|null;onSwitch:(id:string)=>Promise<void>}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[switching,setSwitching]=useState(false);
  const root=useRef<HTMLDivElement>(null);const input=useRef<HTMLInputElement>(null);const router=useRouter();
  const matches=useMemo(()=>{const q=query.trim().toLowerCase();if(q.length<2)return organizations;return organizations.filter(org=>`${org.name} ${org.id} ${String(org.description||'')}`.toLowerCase().includes(q))},[organizations,query]);
  useEffect(()=>{function outside(event:MouseEvent){if(!root.current?.contains(event.target as Node))setOpen(false)}document.addEventListener('mousedown',outside);return()=>document.removeEventListener('mousedown',outside)},[]);
  useEffect(()=>{if(open)input.current?.focus()},[open]);
  async function choose(org:ShuffleOrg){if(org.id===active?.id)return;setSwitching(true);try{await onSwitch(org.id);router.refresh();setOpen(false);setQuery('')}finally{setSwitching(false)}}
  return <div className="organization-picker" ref={root}>
    <button type="button" className="organization-picker-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(v=>!v)} disabled={switching}>
      <span className="picker-org-icon">{switching?<LoaderCircle className="spin" size={14}/>:<i/>}</span><span className="picker-org-copy"><small>ACTIVE ORGANIZATION</small><b>{active?.name||'Choose organization'}</b></span><ChevronDown size={14}/>
    </button>
    {open&&<div className="organization-picker-popover"><div className="organization-picker-search"><Search size={14}/><input ref={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search organizations…"/><span>{query.trim().length<2?'2+ chars':matches.length}</span></div><div className="organization-picker-options" role="listbox" aria-label="Shuffle organizations">{matches.map(org=><button type="button" role="option" aria-selected={org.id===active?.id} className={`organization-option ${org.id===active?.id?'selected':''}`} key={org.id} onClick={()=>void choose(org)}><span className="org-depth" style={{width:Math.min(org.depth||0,5)*10}}/><span className="org-option-name"><b>{org.depth?'↳ ':''}{org.name}</b><small>{org.parentId?`Child organization · ${org.id}`:org.id}</small></span>{org.id===active?.id&&<Check size={15}/>}</button>)}{!matches.length&&<div className="organization-no-results">No organizations match “{query}”.</div>}</div><div className="organization-picker-hint">{query.trim().length<2?'Type at least 2 characters to filter':'Matching names, IDs and descriptions'}</div></div>}
  </div>
}
