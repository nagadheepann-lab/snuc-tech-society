import type {Event,Profile} from './types'
export const TOPICS:Record<string,string[]>={
 'AI & data':['artificial intelligence','machine learning','data science',' ai ','deep learning','analytics','nlp'],
 'Software':['software','coding','programming','web development','open source','developer','javascript','react'],
 'Security':['cyber','security','ctf','cryptography'],
 'Hardware & robotics':['robotics','hardware','iot','internet of things','embedded','electronics'],
 'Design':['design','ux','ui/ux','creative'],
 'Business':['entrepreneur','business','finance','startup','management','marketing'],
 'Mathematics':['math','algebra','geometry','combinatorics'],
 'Science & research':['research','science','physics','biology','chemistry','fellowship'],
 'Public policy':['policy','government','leadership','governance','sustainability']
}
export type DiscoveryFilters={search:string;kind:string;mode:string;topic:string;location:string;deadline:string;minPrize:string;audience:string;matchOnly:boolean;importantOnly:boolean;hideClosed:boolean;sort:string}
export const DEFAULT_FILTERS:DiscoveryFilters={search:'',kind:'all',mode:'all',topic:'all',location:'',deadline:'all',minPrize:'0',audience:'all',matchOnly:false,importantOnly:false,hideClosed:true,sort:'recommended'}
const text=(e:Event)=>` ${e.title} ${e.organizer} ${e.summary||''} ${e.category||''} ${e.location||''} ${e.kind} `.toLowerCase()
const hasKeyword=(value:string,key:string)=>key.trim()==='ai'?/\bai\b/i.test(value):value.replace(/[-_]/g,' ').includes(key.toLowerCase().trim())
export function interestScore(e:Event,profile:Profile|null){const value=text(e);return (profile?.interests||[]).reduce((score,interest)=>{const word=interest.toLowerCase();const aliases=word.includes('intelligence')||word.includes('data')?TOPICS['AI & data']:word.includes('cyber')?TOPICS.Security:word.includes('robot')||word.includes('hardware')?TOPICS['Hardware & robotics']:word.includes('web')||word.includes('mobile')||word.includes('open source')?TOPICS.Software:word.includes('design')?TOPICS.Design:word.includes('entrepreneur')||word.includes('finance')?TOPICS.Business:word.includes('research')?TOPICS['Science & research']:word.includes('social')?TOPICS['Public policy']:[word];return score+(aliases.some(key=>hasKeyword(value,key))?1:0)},0)}
export function discoverEvents(events:Event[],filters:DiscoveryFilters,profile:Profile|null,now=Date.now()){
 const selected=events.filter(e=>{const value=text(e),closing=e.deadline||e.ends_at||e.starts_at
  if(filters.hideClosed&&closing&&Date.parse(closing)<now)return false
  if(filters.importantOnly&&!e.is_important)return false
  if(filters.search.trim()&&!filters.search.toLowerCase().trim().split(/\s+/).every(part=>value.includes(part)))return false
  if(filters.kind!=='all'&&e.kind!==filters.kind)return false
  if(filters.mode!=='all'&&e.mode!==filters.mode)return false
  if(filters.topic!=='all'&&!TOPICS[filters.topic]?.some(word=>hasKeyword(value,word)))return false
  if(filters.location.trim()&&!`${e.location||''} ${e.mode||''}`.toLowerCase().includes(filters.location.toLowerCase().trim()))return false
  if(Number(filters.minPrize)>0&&(e.prize_amount||0)<Number(filters.minPrize))return false
  if(filters.deadline==='unknown'&&e.deadline)return false
  if(filters.deadline!=='all'&&filters.deadline!=='unknown'){if(!e.deadline)return false;const remaining=Date.parse(e.deadline)-now;if(remaining<0||remaining>Number(filters.deadline)*86400000)return false}
  if(filters.audience==='undergraduate'&&!/undergraduate|bachelor|university students|college students|all years/i.test(value))return false
  if(filters.audience==='graduate'&&!/\bgraduate\b|\bpostgraduate\b|masters|master's|phd|doctoral/i.test(value))return false
  if(filters.audience==='open'&&!/open to all|all citizens|all students|all years|everyone/i.test(value))return false
  if(filters.matchOnly&&interestScore(e,profile)===0)return false
  return true
 });return selected.sort((a,b)=>{const priority=Number(!!b.is_important)-Number(!!a.is_important);if(priority)return priority;if(filters.sort==='recommended'){const score=interestScore(b,profile)-interestScore(a,profile);if(score)return score}if(filters.sort==='prize')return (b.prize_amount||0)-(a.prize_amount||0);if(filters.sort==='newest')return Date.parse(b.created_at||'1970-01-01')-Date.parse(a.created_at||'1970-01-01');const first=filters.sort==='starts'?a.starts_at:a.deadline,second=filters.sort==='starts'?b.starts_at:b.deadline;return (first?Date.parse(first):Infinity)-(second?Date.parse(second):Infinity)})
}
