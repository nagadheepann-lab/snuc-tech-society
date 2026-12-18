'use client'
import {useState} from 'react'
import {ChevronLeft,ChevronRight,ExternalLink,Check,Star} from 'lucide-react'
import type {Event,OpportunityTask} from '@/lib/types'
import {calendarDay as dayKey,googleCalendarLink,competitionColor} from '@/lib/calendar'
import {supabase} from '@/lib/supabase'

export default function DeadlineCalendar({events,tasks,onOpen,onChanged}:{events:Event[];tasks:OpportunityTask[];onOpen:(e:Event)=>void;onChanged:()=>void}){
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1))
 const [selectedDay,setSelectedDay]=useState<string|null>(null),[message,setMessage]=useState(''),[pending,setPending]=useState<string|null>(null)
 const today=dayKey(new Date().toISOString())
 const items=tasks.map(task=>({task,event:events.find(e=>e.id===task.event_id)})).filter((x):x is {task:OpportunityTask,event:Event}=>!!x.event)
 const prefix=`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}`
 const visible=items.filter(x=>dayKey(x.task.due_at).startsWith(prefix)).sort((a,b)=>Date.parse(a.task.due_at)-Date.parse(b.task.due_at))
 const agenda=selectedDay?visible.filter(x=>dayKey(x.task.due_at)===selectedDay):visible
 const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),offset=(month.getDay()+6)%7
 function changeMonth(delta:number){setMonth(new Date(month.getFullYear(),month.getMonth()+delta,1));setSelectedDay(null)}
 async function toggle(task:OpportunityTask,field:'completed'|'important'){const db=supabase();if(!db)return;setPending(task.id);const {data,error}=await db.from('opportunity_tasks').update({[field]:!task[field]}).eq('id',task.id).select('id');setPending(null);if(error||!data?.length)setMessage('Could not save your task. Please refresh and try again.');else{setMessage('');onChanged()}}
 function actions(task:OpportunityTask){return <div className="task-actions"><button disabled={pending===task.id} aria-label={task.completed?'Mark not done':'Mark done'} aria-pressed={task.completed} onClick={()=>toggle(task,'completed')}><Check size={15}/><span className="task-action-label">{task.completed?'Done':'Mark done'}</span></button><button disabled={pending===task.id||task.completed||(!task.important&&Date.parse(task.due_at)<Date.now())} aria-label={task.important?'Remove important mark':'Mark important'} aria-pressed={task.important} onClick={()=>toggle(task,'important')}><Star size={15}/><span className="task-action-label">Important</span></button></div>}
 return <section className="calendar-page">
  <div className="calendar-toolbar"><div><span className="section-kicker">YOUR DEADLINE NOTEBOOK</span><h1>Calendar<span className="period">.</span></h1><p>One color per competition. Cross off completed tasks; circle the important ones.</p></div><div className="calendar-controls"><button aria-label="Previous month" onClick={()=>changeMonth(-1)}><ChevronLeft size={18}/></button><strong aria-live="polite">{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong><button aria-label="Next month" onClick={()=>changeMonth(1)}><ChevronRight size={18}/></button><button onClick={()=>{const [y,m]=today.split('-').map(Number);setMonth(new Date(y,m-1,1));setSelectedDay(today)}}>Today</button></div></div>
  <div className="calendar-month-summary"><span><strong>{visible.filter(x=>!x.task.completed).length}</strong> to do</span><span><strong>{visible.filter(x=>x.task.completed).length}</strong> done</span><small>THIS MONTH · IST</small></div>
  <div className="calendar-legend">{[...new Map(visible.map(x=>[x.event.id,x.event])).values()].map(e=><span key={e.id}><i style={{background:competitionColor(e.id)}}/>{e.title}</span>)}</div>
  {message&&<p role="alert">{message}</p>}
  <div className="calendar-paper"><div className="calendar-grid weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><span key={d}>{d}</span>)}</div><div className="calendar-grid">{Array.from({length:offset},(_,i)=><div className="calendar-day blank" key={'blank'+i}/>)}{Array.from({length:days},(_,i)=>{
   const key=`${prefix}-${String(i+1).padStart(2,'0')}`,entries=visible.filter(x=>dayKey(x.task.due_at)===key),important=entries.some(x=>x.task.important&&!x.task.completed)
   return <div className={'calendar-day '+(key===today?'is-today ':'')+(key===selectedDay?'is-selected':'')} key={key}>
    <span className="date-number desktop-date-number">{i+1}</span>
    <button className={'mobile-day-picker '+(important?'has-important':'')} aria-pressed={key===selectedDay} aria-current={key===today?'date':undefined} aria-label={`${i+1} ${month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}, ${entries.length} task${entries.length===1?'':'s'}${important?', important task':''}`} onClick={()=>setSelectedDay(key===selectedDay?null:key)}><span className="date-number">{i+1}</span><span className="day-task-dots" aria-hidden="true">{entries.slice(0,3).map(x=><i className={x.task.completed?'dot-done':''} key={x.task.id} style={{background:competitionColor(x.event.id)}}/>)}{entries.length>3&&<b>+</b>}</span></button>
    <div className="desktop-day-tasks">{entries.map(({task,event})=><div className={'calendar-task '+(task.completed?'task-done ':'')+(task.important&&!task.completed?'task-important':'')} key={task.id} style={{color:competitionColor(event.id)}}><button className="calendar-scribble" onClick={()=>onOpen(event)}><small>{event.title}</small>{task.title}</button>{actions(task)}</div>)}</div>
   </div>
  })}</div></div>
  <p className="mobile-calendar-hint">Tap a date to see its tasks below. A red circle marks an important task.</p>
  <div className="calendar-agenda"><div className="agenda-heading"><div><span className="section-kicker">YOUR TASKS</span><h2>{selectedDay?new Date(selectedDay+'T12:00:00+05:30').toLocaleDateString('en-IN',{day:'numeric',month:'long',timeZone:'Asia/Kolkata'}):'This month’s notes'} <span className="agenda-count">{agenda.length}</span></h2></div>{selectedDay&&<button className="button-ghost" onClick={()=>setSelectedDay(null)}>All month</button>}</div>
   {agenda.length?agenda.map(({task,event})=><article className={(task.completed?'task-done ':'')+(task.important&&!task.completed?'task-important':'')} key={task.id} style={{borderLeft:`4px solid ${competitionColor(event.id)}`}}><div className="agenda-task-copy"><span className="agenda-event-name" style={{color:competitionColor(event.id)}}>{event.title}</span><small>{new Date(task.due_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} IST{task.important&&!task.completed?' · Important':''}</small><button className="agenda-task-title" onClick={()=>onOpen(event)}>{task.title}</button></div>{actions(task)}<a className="button-ghost agenda-google" href={googleCalendarLink(event,task.due_at,task.title)} target="_blank" rel="noreferrer">Google Calendar <ExternalLink size={13}/></a></article>):<div className="calendar-empty"><CalendarEmpty/><strong>{selectedDay?'A clear day.':'A fresh page.'}</strong><p>{selectedDay?'No tasks on this date. Choose another day or view the whole month.':'Open an opportunity and add a track date to start planning.'}</p>{selectedDay&&<button className="button-ghost" onClick={()=>setSelectedDay(null)}>See this month</button>}</div>}
   <p className="fineprint">Custom dates are saved at 9:00 AM IST. Google Calendar entries are saved separately; later changes here do not sync automatically.</p>
  </div>
 </section>
}
function CalendarEmpty(){return <span className="calendar-empty-mark" aria-hidden="true">✓</span>}
