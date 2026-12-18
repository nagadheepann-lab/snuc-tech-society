import type {ImportedCandidate} from './opportunity-feeds'
type Row=Record<string,unknown>
const obj=(x:unknown):Row=>x&&typeof x==='object'&&!Array.isArray(x)?x as Row:{}
const arr=(x:unknown):unknown[]=>Array.isArray(x)?x:[]
const str=(x:unknown)=>typeof x==='string'?x.trim():''
const clean=(x:unknown)=>str(x).replace(/<[^>]+>/g,' ').replace(/[\t ]+/g,' ').trim()
const date=(x:unknown)=>{const s=str(x);return s&&Number.isFinite(Date.parse(s))?new Date(s).toISOString():null}
const url=(x:unknown)=>{try{const u=new URL(str(x));return ['http:','https:'].includes(u.protocol)?u.toString():null}catch{return null}}
export function pageData(html:string,id:string){for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(match[1].includes(id))return obj(JSON.parse(match[2]))}throw new Error('The source page format changed; please retry later.')}
export function parseDevfolio(html:string,now=new Date()):ImportedCandidate[]{
 const root=pageData(html,'__NEXT_DATA__'),page=obj(obj(root.props).pageProps),queries=arr(obj(page.dehydratedState).queries)
 const groups=queries.map(q=>obj(obj(obj(q).state).data)).find(x=>Array.isArray(x.open_hackathons))
 if(!groups)throw new Error('Devfolio listings are unavailable in the page.')
 return [...arr(groups.open_hackathons),...arr(groups.upcoming_hackathons)].flatMap(value=>{
  const e=obj(value),settings=obj(e.settings),title=clean(e.name).slice(0,200),slug=str(e.slug),deadline=date(settings.reg_ends_at),starts=date(e.starts_at),ends=date(e.ends_at)
  if(!title||!/^[a-z0-9-]{1,120}$/.test(slug)||!((deadline||starts)&&Date.parse(deadline||starts!)>now.getTime()+6*3600000))return []
  const themes=arr(e.themes).map(t=>str(obj(obj(t).theme).name)).filter(Boolean).join(', ')
  return [{title,organizer:null,source_url:`https://${slug}.devfolio.co/`,source_name:'Devfolio',summary:themes?`Themes: ${themes}. See the event page for eligibility and application details.`:null,kind:'hackathon' as const,deadline,starts_at:starts,ends_at:ends,mode:settings.is_hybrid?'Hybrid' as const:e.is_online===true?'Online' as const:e.is_online===false?'In person' as const:null,location:null,prize_amount:null,status:'pending' as const}]
 })
}
export function enrichDevfolio(candidate:ImportedCandidate,html:string):ImportedCandidate{
 const e=obj(obj(obj(pageData(html,'__NEXT_DATA__').props).pageProps).hackathon)
 if(!e.name)return candidate
 const summary=clean(e.desc).slice(0,5000)||candidate.summary
 const organizer=summary?.match(/\b(?:organized|organised|hosted) by\s+(.{3,180}?)(?=\.|\n|\s+in collaboration|\s+in association|$)/i)?.[1]?.replace(/\*+/g,'').trim()||null
 const location=[clean(e.city),clean(e.country)].filter(Boolean).join(', ')||clean(e.location)||null
 return {...candidate,summary,organizer,location}
}
export function parseMLH(html:string,now=new Date()):ImportedCandidate[]{
 const props=obj(pageData(html,'data-page="app"').props)
 if(!Array.isArray(props.upcomingEvents))throw new Error('MLH listings are unavailable in the page.')
 return arr(props.upcomingEvents).flatMap(value=>{
  const e=obj(value),title=clean(e.name).slice(0,200),starts=date(e.startsAt),ends=date(e.endsAt)
  if(!title||!starts||Date.parse(starts)<=now.getTime()+6*3600000)return []
  const source=url(e.websiteUrl)||url('https://www.mlh.com'+str(e.url));if(!source)return []
  const mode=e.formatType==='physical'?'In person' as const:e.formatType==='hybrid'?'Hybrid' as const:e.formatType==='digital'||e.formatType==='online'||/online|virtual/i.test(str(e.formatLabel))?'Online' as const:null
  return [{title,organizer:clean(e.organizationName)||null,source_url:source,source_name:'Major League Hacking',summary:null,kind:'hackathon' as const,deadline:null,starts_at:starts,ends_at:ends,mode,location:clean(e.location)||null,prize_amount:null,status:'pending' as const}]
 })
}
export async function fetchSourcePage(source:string){let lastError:unknown;for(let attempt=0;attempt<2;attempt++){try{const response=await fetch(source,{headers:{accept:'text/html,application/xml;q=0.9','User-Agent':'SNUC-Tech-Society/1.0 (+https://tech-society-snuc.vercel.app)'},signal:AbortSignal.timeout(9000),cache:'no-store'});if(!response.ok){if(response.status>=500&&attempt===0)continue;throw new Error(`Source returned HTTP ${response.status}`)}const text=await response.text();if(text.length>4_000_000)throw new Error('Source response is too large');return text}catch(error){lastError=error;if(error instanceof Error&&/^Source returned|Source response/.test(error.message))throw error}}throw lastError instanceof Error?lastError:new Error('Source is temporarily unavailable')}
export async function fetchDevfolio(){const candidates=parseDevfolio(await fetchSourcePage('https://devfolio.co/explore')).sort((a,b)=>Date.parse(a.deadline||a.starts_at!)-Date.parse(b.deadline||b.starts_at!)).slice(0,40);let next=0;await Promise.all(Array.from({length:4},async()=>{while(next<Math.min(candidates.length,12)){const index=next++;try{candidates[index]=enrichDevfolio(candidates[index],await fetchSourcePage(candidates[index].source_url))}catch{/* Listing still has verified dates and a direct source link. */}}}));return candidates}
export async function fetchMLH(source:string){const rows:ImportedCandidate[]=[];let address=source;for(let page=0;page<3;page++){const html=await fetchSourcePage(address);rows.push(...parseMLH(html));const data=pageData(html,'data-page="app"'),next=obj(obj(data.scrollProps).upcomingEvents).nextPage;if(typeof next!=='number'||next<=page+1)break;const target=new URL(source);target.searchParams.set('upcoming_page',String(next));address=target.toString()}return rows}
