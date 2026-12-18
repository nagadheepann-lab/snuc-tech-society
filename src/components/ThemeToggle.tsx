'use client'
import {useEffect,useState} from 'react'
import {Moon,Sun} from 'lucide-react'
export default function ThemeToggle(){const [dark,setDark]=useState(false);useEffect(()=>{const value=localStorage.getItem('snuc-theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=value;setDark(value==='dark')},[]);return <button className="theme-toggle" aria-label={dark?'Switch to light mode':'Switch to dark mode'} title={dark?'Light mode':'Dark mode'} onClick={()=>{const next=!dark;setDark(next);document.documentElement.dataset.theme=next?'dark':'light';localStorage.setItem('snuc-theme',next?'dark':'light')}}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button>}
