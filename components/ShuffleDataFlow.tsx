import Image from 'next/image';
import { ArrowRight, Activity } from 'lucide-react';
import ShuffleGridBrand from './ShuffleGridBrand';

export default function ShuffleDataFlow({ progress, label, baseUrl }: { progress: number; label: string; baseUrl?: string }) {
  let host = 'shuffler.io';
  try { if (baseUrl) host = new URL(baseUrl).hostname; } catch {}
  return <div className="shuffle-data-flow" aria-label={`Loading Shuffle data from ${host} into ShuffleGrid`}>
    <div className="data-flow-endpoint shuffle-source"><span className="shuffle-source-logo"><Image src="/shuffle-logo.png" alt="Shuffle" width={52} height={52} priority/></span><b>{host}</b><small>SHUFFLE API</small></div>
    <div className="data-flow-transfer"><div className="data-flow-stream"><i/><i/><i/><i/><ArrowRight size={18}/></div><div className="data-flow-tags"><span>orgs</span><span>workflows</span><span>health</span></div></div>
    <div className="data-flow-endpoint shufflegrid-target"><span className="shufflegrid-target-logo"><ShuffleGridBrand size={45}/></span><small>YOUR OPERATIONS VIEW</small></div>
    <div className="data-flow-status"><span><Activity size={13}/>{label||'Connecting to Shuffle'}</span><b>{progress}%</b><div className="data-flow-progress"><i style={{width:`${progress}%`}}/></div></div>
  </div>;
}
