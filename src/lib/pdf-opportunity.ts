// Conservative extraction: use labelled facts and never turn the email's sent date into a deadline.
export function extractOpportunityFields(text:string,links:string[]=[]){
 const lines=text.split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),flat=lines.join('\n')
 const labelled=(pattern:RegExp)=>lines.map(x=>x.match(pattern)?.[1]?.trim()).find(Boolean)||''
 const title=(labelled(/^(?:subject|event(?: name)?|opportunity(?: title)?|title)\s*:\s*(.+)/i)||lines.find(x=>/hackathon|conference|fellowship|olympiad|competition|quiz|workshop/i.test(x)&&!/@|https?:|Gmail|Outlook/i.test(x))||'').replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/gi,'').slice(0,200)
 const organizer=labelled(/^(?:organi[sz]er|organi[sz]ed by|hosted by)\s*:\s*(.+)/i).slice(0,200)
 const deadlineLine=lines.find(x=>/registration (?:deadline|closes)|last date (?:to register|for registration)|apply by|application deadline/i.test(x))||''
 // Numeric day/month dates remain blank when both numbers could be months.
 const iso=deadlineLine.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/),named=deadlineLine.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,\s-]+(20\d{2})\b/i),numeric=deadlineLine.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](20\d{2})\b/)
 const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],pad=(x:string|number)=>String(x).padStart(2,'0')
 const date=iso?`${iso[1]}-${iso[2]}-${iso[3]}`:named?`${named[3]}-${pad(months.indexOf(named[2].slice(0,3).toLowerCase())+1)}-${pad(named[1])}`:numeric&&Number(numeric[1])>12?`${numeric[3]}-${pad(numeric[2])}-${pad(numeric[1])}`:''
 const validDate=date&&!Number.isNaN(Date.parse(date))&&new Date(date).toISOString().startsWith(date)
 const urls=[...links,...(flat.match(/https?:\/\/[^\s<>"\)]+/g)||[])].map(x=>x.replace(/[.,;]+$/,''))
 const source_url=urls.find(x=>{try{const u=new URL(x);return ['http:','https:'].includes(u.protocol)&&!/(?:mail\.google|outlook\.|microsoftonline|unsubscribe|linkedin|facebook|instagram|youtube)/i.test(u.hostname+u.pathname)}catch{return false}})||''
 const prizeMatch=flat.match(/(?:prize(?: pool| money)?|cash award)\s*[:\-]?\s*(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d+)?)\s*(lakh|lakhs|l|crore|cr|k)?\b/i)
 const amount=prizeMatch?Number(prizeMatch[1].replaceAll(',',''))*(/^(l|lakh|lakhs)$/i.test(prizeMatch[2]||'')?100000:/^(cr|crore)$/i.test(prizeMatch[2]||'')?10000000:/k/i.test(prizeMatch[2]||'')?1000:1):0
 const kind=/hackathon/i.test(title)?'hackathon':/conference|summit/i.test(title)?'conference':/fellowship/i.test(title)?'fellowship':/olympiad/i.test(title)?'olympiad':/workshop/i.test(title)?'workshop':/competition|quiz|contest/i.test(title)?'competition':'event'
 const mode=labelled(/^format\s*:\s*(Online|Hybrid|In person)$/i)||(/\bonline\b/i.test(flat)?'Online':'')
 const fields={title,organizer,source_url,source_name:'Placement Cell email',summary:labelled(/^(?:description|about|summary)\s*:\s*(.+)/i).slice(0,1200),kind,deadline:validDate?date+'T23:59':'',mode:mode.toLowerCase()==='online'?'Online':mode.toLowerCase()==='hybrid'?'Hybrid':mode?'In person':'',location:labelled(/^(?:venue|location)\s*:\s*(.+)/i).slice(0,200),prize_amount:amount>0&&amount<1e10?String(amount):''}
 const warnings=['Review every field before adding. Email sent dates are ignored.']
 if(deadlineLine)warnings.push(`Registration date source: ${deadlineLine}. ${validDate?'Time set to 23:59 IST; confirm the closing time.':'Please enter the date and time manually.'}`)
 if(/submission|round|shortlist|presentation/i.test(flat))warnings.push('This email mentions other rounds or submissions. Students can add those as personal track dates.')
 if(!source_url)warnings.push('No event link found. Add the official registration link before saving.')
 return {fields,warnings,excerpt:flat.slice(0,10000)}
}
