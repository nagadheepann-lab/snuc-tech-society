import assert from 'node:assert/strict'
import {DEFAULT_FILTERS,discoverEvents} from '../src/lib/discovery.ts'
const now=Date.parse('2026-12-19T00:00:00Z'),profile={interests:['Artificial intelligence']},base={id:'1',title:'AI research fellowship',organizer:'Campus',summary:'Undergraduate research program',kind:'fellowship',mode:'Online',location:'Online',deadline:'2026-12-22T12:00:00Z',starts_at:null,ends_at:null,category:null,prize_amount:null,created_at:'2026-12-01'},other={...base,id:'2',title:'Business quiz',kind:'quiz',summary:'Open to all citizens',location:'Chennai',mode:'In person',deadline:null},closed={...base,id:'3',deadline:'2020-01-01'}
const run=filters=>discoverEvents([base,other,closed],{...DEFAULT_FILTERS,...filters},profile,now)
assert.equal(run({}).length,2);assert.equal(run({kind:'quiz'})[0].id,'2');assert.equal(run({matchOnly:true})[0].id,'1');assert.equal(run({deadline:'7'}).length,1);assert.equal(run({deadline:'unknown'})[0].id,'2');assert.equal(run({audience:'graduate'}).length,0);assert.equal(run({audience:'undergraduate'})[0].id,'1');assert.equal(run({location:'chennai'})[0].id,'2');assert.equal(run({minPrize:'10000'}).length,0);assert.equal(run({hideClosed:false}).length,3);assert.equal(run({search:'research undergraduate'})[0].id,'1')
console.log('PASS: interest matching, categories, deadline windows, unknown dates, audience, location, prize and closed-event filters')
const priority={...other,id:'important',is_important:true,deadline:'2027-03-01',prize_amount:1,created_at:'2020-01-01'}
for(const sort of ['recommended','deadline','starts','prize','newest']){
 const result=discoverEvents([base,priority,other],{...DEFAULT_FILTERS,sort},profile,now)
 assert.equal(result[0].id,'important',sort)
 assert.deepEqual(result.slice(1).map(x=>x.id),discoverEvents([base,other],{...DEFAULT_FILTERS,sort},profile,now).map(x=>x.id))
}
assert.deepEqual(discoverEvents([base,priority],{...DEFAULT_FILTERS,importantOnly:true},profile,now).map(x=>x.id),['important'])
for(const filters of [{kind:'fellowship'},{mode:'Online'},{matchOnly:true},{deadline:'7'},{minPrize:'100'}])assert.ok(!discoverEvents([base,priority],{...DEFAULT_FILTERS,...filters},profile,now).some(x=>x.id==='important'))
assert.equal(discoverEvents([{...priority,deadline:'2000-01-01'}],DEFAULT_FILTERS,profile,now).length,0)
assert.equal(discoverEvents([base,{...priority,is_important:false}],DEFAULT_FILTERS,profile,now)[0].id,'1')
console.log('PASS: priority precedes every sort, within-group ordering, important-only, filter exclusions and removal')
