import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
registerHooks({resolve(specifier,context,next){try{return next(specifier,context)}catch(error){if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier))return next(specifier+'.ts',context);throw error}}})
const {parseDevfolio,parseMLH}=await import('../src/lib/direct-sources.ts')
const {sameOpportunity,canonicalSourceUrl}=await import('../src/lib/opportunity-identity.ts')
const {fetchOpportunitySuggestions}=await import('../src/lib/opportunity-feeds.ts')
const now=new Date('2026-12-19T00:00:00Z')
const dev=JSON.stringify({props:{pageProps:{dehydratedState:{queries:[{state:{data:{open_hackathons:[{name:'Campus Hack 2027',slug:'campus-hack',is_online:true,starts_at:'2027-01-20T10:00:00Z',settings:{reg_ends_at:'2027-01-10T18:00:00Z'}},{name:'Old event',slug:'old',settings:{reg_ends_at:'2020-01-01'}}]}}}]}}}})
const dr=parseDevfolio(`<script id="__NEXT_DATA__">${dev}</script>`,now)
assert.equal(dr.length,1);assert.equal(dr[0].source_url,'https://campus-hack.devfolio.co/');assert.equal(dr[0].deadline,'2027-01-10T18:00:00.000Z');assert.equal(dr[0].organizer,null)
const mlh=JSON.stringify({props:{upcomingEvents:[{name:'Campus Hack 2027',startsAt:'2027-01-20T10:00:00Z',endsAt:'2027-01-21T10:00:00Z',websiteUrl:'https://example.com/campus',organizationName:'Campus Club',formatType:'physical',location:'Chennai'}]}})
const mr=parseMLH(`<script data-page="app">${mlh}</script>`,now)
assert.equal(mr[0].deadline,null);assert.equal(mr[0].organizer,'Campus Club');assert.equal(mr[0].starts_at,'2027-01-20T10:00:00.000Z')
assert.equal(sameOpportunity(dr[0],mr[0]),true)
assert.equal(sameOpportunity(dr[0],{...mr[0],title:'Campus Hack 2028',starts_at:'2028-01-20'}),false)
assert.equal(sameOpportunity(dr[0],{...mr[0],starts_at:'2028-01-20'}),false)
assert.equal(sameOpportunity(dr[0],{...mr[0],source_url:dr[0].source_url+'?utm_source=email'}),true)
assert.equal(canonicalSourceUrl('https://example.com/register/?id=42&utm_source=mail#here'),'https://example.com/register?id=42')
assert.throws(()=>parseDevfolio('<html/>',now));assert.throws(()=>parseMLH('<html/>',now))
console.log('PASS: direct source parsing, unknown deadlines, source URLs, expired events, duplicate identity and distinct editions')
const originalFetch=globalThis.fetch
try{globalThis.fetch=async input=>{const address=String(input);if(address.includes('brabble.ai'))throw new Error('Simulated Brabble outage');let body='';if(address.includes('devfolio.co'))body='<script id="__NEXT_DATA__">'+dev.replaceAll('2027','2099')+'</script>';else if(address.includes('mlh.com'))body='<script data-page="app">'+mlh.replaceAll('2027','2099')+'</script>';else if(address.includes('wikicfp.com'))body='<rss><channel><item><title>Research Conference 2099</title><link>http://www.wikicfp.com/cfp/test</link><description>Research conference [India] [Jul 23, 2099 - Jul 25, 2099]</description></item></channel></rss>';else if(address.includes('opportunitydesk.org'))body='<rss><channel><item><title>Research Fellowship 2099</title><link>https://opportunitydesk.org/test/</link><description>Deadline: January 11, 2099 Applications are open.</description></item></channel></rss>';else if(address.includes('mygov.in'))body='<div class="list-item"><h3>Science Quiz</h3><div class="edate"><span>Dec 31, 2099</span></div><a href="https://quiz.mygov.in/quiz/science/" class="start-quiz">Play</a></div>';else if(address.includes('imc-math.org.uk'))body='IMC 2099 • 2 - 9 August 2099';return new Response(body,{status:200})};const outage=await fetchOpportunitySuggestions();assert.equal(outage.sources.filter(s=>s.error).length,4);assert.ok(outage.rows.length>0);assert.ok(outage.sources.filter(s=>!s.error).every(s=>s.count>0));console.log('PASS: independent sources continue when all Brabble feeds fail')}finally{globalThis.fetch=originalFetch}

if(process.argv.includes('--live')){const result=await fetchOpportunitySuggestions();console.log(JSON.stringify({sources:result.sources,unique:result.rows.length,duplicates:result.duplicates}));assert.ok(result.sources.find(s=>s.name==='Devfolio')?.count>0);assert.ok(result.sources.find(s=>s.name==='MLH Hack Days')?.count>0);assert.ok(result.sources.find(s=>s.name==='MLH Season')?.count>0);if(process.argv.includes('--export')){const fs=await import('node:fs/promises');await fs.writeFile('.tmp-sources/candidates.json',JSON.stringify(result.rows))}}
