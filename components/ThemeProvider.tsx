'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeChoice = 'dark' | 'light' | 'system';
type ThemeValue = { theme: ThemeChoice; setTheme: (theme: ThemeChoice) => void };
const ThemeContext=createContext<ThemeValue|null>(null);

export function ThemeProvider({children}:{children:React.ReactNode}){
 const [theme,setThemeState]=useState<ThemeChoice>('dark');
 useEffect(()=>{const stored=localStorage.getItem('shufflegrid-theme') as ThemeChoice|null;if(stored==='dark'||stored==='light'||stored==='system')setThemeState(stored)},[]);
 useEffect(()=>{const apply=()=>{const resolved=theme==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):theme;document.documentElement.dataset.theme=resolved};apply();if(theme==='system'){const media=matchMedia('(prefers-color-scheme: light)');media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply)}},[theme]);
 const setTheme=(value:ThemeChoice)=>{localStorage.setItem('shufflegrid-theme',value);setThemeState(value)};
 const value=useMemo(()=>({theme,setTheme}),[theme]);
 return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
export function useTheme(){const value=useContext(ThemeContext);if(!value)throw new Error('useTheme must be used within ThemeProvider');return value}
