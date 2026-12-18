import { XMLParser } from 'fast-xml-parser'
import type { OpportunityKind } from './types'
import {fetchDevfolio,fetchMLH} from './direct-sources'
import {canonicalSourceUrl,sameOpportunity} from './opportunity-identity'
import {EXTRA_SOURCES} from './extra-sources'

export const FEEDS = [
  {name:'Unstop',url:'https://brabble.ai/rss/platforms/unstop.xml'},
  {name:'Hackathons',url:'https://brabble.ai/rss/hackathons.xml'},
  {name:'Chennai',url:'https://brabble.ai/rss/in/chennai.xml'},
  {name:'Competitions',url:'https://brabble.ai/rss/case-competitions.xml'}
] as const

export type ImportedCandidate = {
  title:string; organizer:string|null; source_url:string; source_name:string
  summary:string|null; kind:OpportunityKind; deadline:string|null
  mode:'Online'|'In person'|'Hybrid'|null; location:string|null
  prize_amount:number|null; status:'pending'
  starts_at?:string|null; ends_at?:string|null
}

function clean(value:unknown){return typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():''}
function prizeFrom(description:string){
  const match=description.match(/Prize:\s*₹\s*([\d,.]+)\s*(Cr|L|K)?\b/i)
  if(!match)return null
  const number=Number(match[1].replace(/,/g,''))
  const multiplier=match[2]?.toLowerCase()==='cr'?10_000_000:match[2]?.toLowerCase()==='l'?100_000:match[2]?.toLowerCase()==='k'?1_000:1
  const amount=number*multiplier
  return Number.isFinite(amount)&&amount>0&&amount<=9_999_999_999?amount:null
}
function kindFrom(category:string,title:string):OpportunityKind{
  const value=(category+' '+title).toLowerCase()
  if(value.includes('hackathon'))return 'hackathon'
  if(value.includes('conference')||value.includes('summit'))return 'conference'
  if(value.includes('fellowship'))return 'fellowship'
  if(value.includes('olympiad'))return 'olympiad'
  if(value.includes('quiz'))return 'quiz'
  if(value.includes('workshop'))return 'workshop'
  if(/competition|case study|contest|coding|quiz|design|innovation/.test(value))return 'competition'
  return 'event'
}
function placeFrom(description:string){
  const match=description.match(/(?:^| - )(In person|Hybrid):\s*([^-]+?)(?:\s+-\s+|$)/i)
  if(match)return {mode:match[1].toLowerCase()==='hybrid'?'Hybrid' as const:'In person' as const,location:match[2].trim()}
  if(/(?:^| - )Online(?:\s+-\s+|$)/i.test(description))return {mode:'Online' as const,location:'Online'}
  return {mode:null,location:null}
}

export function parseOpportunityFeed(xml:string,feedName:string,now=new Date()):ImportedCandidate[]{
  const parsed=new XMLParser({ignoreAttributes:false,removeNSPrefix:true}).parse(xml)
  const raw=parsed?.rss?.channel?.item||parsed?.feed?.entry||[]
  const items=Array.isArray(raw)?raw:[raw]
  const result:ImportedCandidate[]=[]
  for(const item of items){
    if(!item||typeof item!=='object')continue
    const title=clean(item.title).slice(0,200)
    const description=clean(item.description||item.summary).slice(0,800)
    const link=typeof item.link==='string'?item.link:typeof item.link==='object'&&item.link?String(item.link['@_href']||''):''
    let linkUrl:URL
    try{linkUrl=new URL(link);if(linkUrl.protocol!=='https:'||linkUrl.hostname!=='brabble.ai')continue}catch{continue}
    const deadlineDate=new Date(String(item.pubDate||item.updated||''))
    if(!title||Number.isNaN(deadlineDate.getTime())||deadlineDate<=now)continue
    const beforeVia=description.split(' · via ')[0]
    const organizer=beforeVia&& !beforeVia.startsWith('Listed on ')?beforeVia.slice(0,200):null
    const platform=description.match(/· via ([^-]+?) - /)?.[1]?.trim()||feedName
    const place=placeFrom(description)
    result.push({title,organizer,source_url:linkUrl.toString(),source_name:`${platform} via Brabble`,summary:null,kind:kindFrom(clean(item.category),title),deadline:deadlineDate.toISOString(),mode:place.mode,location:place.location,prize_amount:prizeFrom(description),status:'pending'})
  }
  return result
}

export async function fetchOpportunitySuggestions(){
  const earliestUsefulDeadline=Date.now()+12*60*60*1000
  const current=new Date(),season=current.getUTCFullYear()+(current.getUTCMonth()>=6?1:0)
  const jobs=[{name:'Devfolio',run:fetchDevfolio},{name:'MLH Hack Days',run:()=>fetchMLH('https://www.mlh.com/programs/hack-days/events')},{name:'MLH Season',run:()=>fetchMLH(`https://www.mlh.com/seasons/${season}/events`)},...FEEDS.map(feed=>({name:`${feed.name} via Brabble`,run:async()=>{
    const response=await fetch(feed.url,{headers:{accept:'application/rss+xml, application/xml'},signal:AbortSignal.timeout(12000),next:{revalidate:0}})
    if(!response.ok)throw new Error(`HTTP ${response.status}`)
    const xml=await response.text()
    if(xml.length>2_000_000)throw new Error('Feed is too large')
    return parseOpportunityFeed(xml,feed.name).filter(row=>Date.parse(row.deadline||'')>=earliestUsefulDeadline).slice(0,30)
  }}))]
  jobs.splice(3,0,...EXTRA_SOURCES)
  const outcomes=await Promise.allSettled(jobs.map(async job=>({name:job.name,rows:await job.run()})))
  const sources:{name:string,count:number,error?:string}[]=[]
  const all:ImportedCandidate[]=[]
  outcomes.forEach((outcome,index)=>{
    if(outcome.status==='fulfilled'){sources.push({name:outcome.value.name,count:outcome.value.rows.length});all.push(...outcome.value.rows)}
    else sources.push({name:jobs[index].name,count:0,error:outcome.reason instanceof Error?outcome.reason.message:'Feed unavailable'})
  })
  const rows:ImportedCandidate[]=[];for(const row of all){row.source_url=canonicalSourceUrl(row.source_url);if(!rows.some(existing=>sameOpportunity(row,existing)))rows.push(row)}
  return {rows,sources,duplicates:all.length-rows.length}
}
