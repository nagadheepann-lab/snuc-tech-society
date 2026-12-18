import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
registerHooks({resolve(specifier,context,next){try{return next(specifier,context)}catch(error){if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier))return next(specifier+'.ts',context);throw error}}})
const {parseConferenceRSS,parseFellowshipRSS,parseMyGovQuizzes,parseUniversityOlympiad,EXTRA_SOURCES}=await import('../src/lib/extra-sources.ts')
const now=new Date('2026-12-19T00:00:00Z')
const conference='<rss><channel><item><title>AI Conference 2027</title><link>http://www.wikicfp.com/cfp/test?id=1</link><description>AI Conference [Chennai, India] [Jul 23, 2027 - Jul 25, 2027]</description></item></channel></rss>'
const fellowship='<rss><channel><item><title>Research Fellowship 2027</title><link>https://opportunitydesk.org/test/</link><description>Deadline: January 11, 2027 Applications are open for undergraduate students.</description></item></channel></rss>'
const quiz='<div class="list-item"><h3>Science Quiz</h3><p>Open to all citizens.</p><div class="sdate">Start Date <span>Dec 1, 2026</span></div><div class="edate">End Date <span>Dec 31, 2026</span></div><a href="https://quiz.mygov.in/quiz/science/" class="start-quiz">Play</a><div class="dep-name">By : <a>Ministry of Science</a></div></div>'
assert.equal(parseConferenceRSS(conference,now)[0].kind,'conference');assert.equal(parseConferenceRSS(conference,now)[0].deadline,null)
assert.equal(parseFellowshipRSS(fellowship,now)[0].kind,'fellowship');assert.ok(parseFellowshipRSS(fellowship,now)[0].deadline)
assert.equal(parseMyGovQuizzes(quiz,now)[0].kind,'quiz');assert.equal(parseMyGovQuizzes(quiz,now)[0].organizer,'Ministry of Science')
assert.equal(parseUniversityOlympiad('<p>IMC 2027 • 2 - 9 August 2027</p>',now)[0].kind,'olympiad');assert.equal(parseUniversityOlympiad('<p>IMC 2020 • 2 - 9 August 2020</p>',now).length,0)
assert.equal(parseFellowshipRSS(fellowship,new Date('2030-01-01')).length,0);assert.equal(parseMyGovQuizzes(quiz,new Date('2030-01-01')).length,0)
console.log('PASS: conference, fellowship, quiz and university competition sources, unknown deadlines and expired listing exclusion')
if(process.argv.includes('--live'))for(const source of EXTRA_SOURCES){const rows=await source.run();console.log(source.name,rows.length);assert.ok(rows.length>0,source.name+' returned no upcoming listings');await fs.writeFile('.tmp-sources/extra-'+source.name.replace(/\W/g,'')+'.json',JSON.stringify(rows))}
