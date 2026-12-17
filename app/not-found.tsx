'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Compass, Radar } from 'lucide-react';
import ShuffleGridBrand from '../components/ShuffleGridBrand';

export default function NotFound() {
  return <main className="not-found-page">
    <div className="not-found-noise" aria-hidden="true"/>
    <header><Link href="/app/overview" aria-label="Go to ShuffleGrid"><ShuffleGridBrand size={36}/></Link><span><i/> SYSTEM ONLINE</span></header>
    <section className="not-found-content">
      <div className="not-found-radar" aria-hidden="true"><div className="radar-ring ring-one"/><div className="radar-ring ring-two"/><div className="radar-ring ring-three"/><div className="radar-sweep"/><div className="radar-center"><Radar size={28}/></div><i className="radar-point point-a"/><i className="radar-point point-b"/><i className="radar-point point-c"/></div>
      <span className="eyebrow"><Compass size={14}/> ROUTE NOT FOUND</span>
      <h1>Looks like this page<br/><em>is off the grid.</em></h1>
      <p>The address doesn’t match a ShuffleGrid view. Head back to your operations dashboard or return to the previous page.</p>
      <div className="not-found-actions"><Link href="/app/overview" className="primary-btn"><Radar size={15}/> Back to dashboard <ArrowUpRight size={14}/></Link><button className="button-light" onClick={()=>history.back()}><ArrowLeft size={14}/> Go back</button></div>
      <div className="not-found-code"><span>ERROR CODE</span><b>404</b><i/><span>NO SIGNAL FOUND AT THIS ADDRESS</span></div>
    </section>
    <footer><span><i/> YOUR SHUFFLE GRID IS OPERATIONAL</span><span>SHUFFLEGRID <b>·</b> SECURITY OPERATIONS</span></footer>
  </main>;
}
