'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeChoice } from './ThemeProvider';

const options:{value:ThemeChoice,label:string,Icon:any}[]=[{value:'dark',label:'Dark',Icon:Moon},{value:'light',label:'Light',Icon:Sun},{value:'system',label:'System',Icon:Monitor}];
export default function ThemeToggle(){const {theme,setTheme}=useTheme();return <div className="theme-switch" role="group" aria-label="Color theme">{options.map(({value,label,Icon})=><button key={value} className={theme===value?'active':''} aria-label={`${label} theme`} title={`${label} theme`} onClick={()=>setTheme(value)}><Icon size={15}/></button>)}</div>}
