export const EVENT_WORDS=/hackathon|conference|fellowship|olympiad|competition|quiz|workshop|challenge|contest|summit|ideathon|symposium/i
const HEADER=/^(?:from|to|cc|bcc|sent|date|subject|reply-to)\s*:/i
const FOOTER=/^(?:best\s+(?:regards|wishes)|kind\s+regards|regards|warm\s+regards|thanks(?:\s+and\s+regards)?|sincerely|yours\s+(?:sincerely|faithfully)|thank\s+you)[,!\s]*$/i
const PRINT_NOISE=/^(?:gmail|outlook|microsoft outlook|print|print all|\d+\s+messages?|\d+\s+attachments?|page\s+\d+(?:\s+of\s+\d+)?|\d+\s*\/\s*\d+)$/i
const DISCLAIMER=/^(?:confidentiality notice|disclaimer|this (?:email|e-mail|message) (?:and|is|contains|was)|you (?:are receiving|received) this|unsubscribe|please consider the environment|external (?:email|sender)|caution:|do not reply|sent from my|download outlook|get outlook)/i
const META_LABEL=/^(?:event(?: name| title)?|title|opportunity|organizer|organiser|organi[sz]ed by|hosted by|conducted by|presented by|description|about|summary|registration|deadline|last date|submission|venue|location|mode|format|prize|eligibility|team|duration|contact|website|apply|round|date)\b/i
export function normalizeEmail(text:string){return text.normalize('NFKC').replace(/\r/g,'').replace(/\u00ad/g,'').replace(/[\u200b-\u200d\ufeff]/g,'').replace(/[–—]/g,'-').split('\n').map(line=>line.replace(/^\s*>+\s?/, '').replace(/[\t ]+/g,' ').trim())}
export function emailBody(lines:string[]){
 const body:string[]=[];let signature=false,headerContinuation=false
 for(const line of lines){
  if(!line){if(body.at(-1)!=='')body.push('');continue}
  if(/^-*\s*(?:forwarded message|original message|begin forwarded message)\s*[-:]*$/i.test(line)){signature=false;headerContinuation=false;continue}
  if(HEADER.test(line)){if(/^from\s*:/i.test(line))signature=false;headerContinuation=true;continue}
  if(headerContinuation&&(/^[\w .,'"-]*<[^>]+@[^>]+>/.test(line)||/^[\w.+-]+@\S+/.test(line)||/^\d{1,2}:\d{2}/.test(line)))continue
  headerContinuation=false
  if(FOOTER.test(line)){signature=true;continue}
  if(signature||PRINT_NOISE.test(line)||DISCLAIMER.test(line)||/^(?:https?:\/\/)?(?:mail\.google\.com|outlook\.(?:office|live)|outlook\.office365)/i.test(line))continue
  if(/^(?:dear|hello|hi)\s+(?:students?|all|team|sir|madam|sir\/madam|professor|faculty|placement|coordinator)[,! .]*$/i.test(line))continue
  if(/^on .+wrote:$/i.test(line)||/^[-_=]{4,}$/.test(line)||/^\[?(?:cid:|image\d*\.(?:png|jpe?g)|attachment:)/i.test(line))continue
  if(/^(?:phone|mobile|tel|e-?mail|contact person)\s*:/i.test(line)||/^[+\d ()-]{10,}$/.test(line)||/^[^\s@]+@[^\s@]+$/.test(line))continue
  // Print headers may contain the timestamp and mailbox title on the same line.
  if(/^\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4},?\s+\d{1,2}:\d{2}.*(?:Gmail|Outlook)/i.test(line))continue
  body.push(line)
 }
 return body
}
export function labelledValue(lines:string[],label:RegExp){for(let i=0;i<lines.length;i++){const match=lines[i].match(label);if(!match)continue;let value=(match[1]||'').trim();if(!value){for(let j=i+1;j<=i+2&&j<lines.length;j++){if(lines[j]&&!HEADER.test(lines[j])&&!META_LABEL.test(lines[j])){value=lines[j];break}}}if(value)return value}return ''}
export function makeDescription(lines:string[],title:string){
 const paragraphs:string[]=[];let current=''
 const flush=()=>{if(current.trim())paragraphs.push(current.trim());current=''}
 for(let line of lines){
  if(!line){flush();continue}
  if(line.toLowerCase()===title.toLowerCase())continue
  line=line.replace(/^(?:description|summary|about(?: the (?:event|competition))?)\s*:\s*/i,'')
  if(!line)continue
  if(/^[-•*▪●\d]+[.)\s]/.test(line)||META_LABEL.test(line)||/^https?:/i.test(line)){flush();paragraphs.push(line);continue}
  current+=(current?(current.endsWith('-')?'':' '):'')+line
  if(/[.!?:]$/.test(line))flush()
 }
 flush();return paragraphs.join('\n\n').trim()
}
export function findOrganizer(body:string[],allLines:string[]){
 const explicit=labelledValue(body,/^(?:organi[sz]er(?:s)?|organi[sz]ing (?:institute|institution|body|company|committee)|organi[sz]ed by|hosted by|conducted by|presented by)\b\s*[:\-]?\s*(.*)$/i)
 const prose=body.join(' ').replace(/\s+/g,' ').replace(/\b(Pvt|Ltd|Inc|Co|Corp|Dr|Prof)\./g,'$1')
 const clean=(s:string)=>s.replace(/\s+(?:in association with|in collaboration with|which|who|to be held|scheduled|invites?|is inviting|will be|for (?:all|students|the students)|on (?=\d)|at (?=\d)).*$/i,'').replace(/[,;:.\s]+$/,'').trim().slice(0,200)
 if(explicit)return {value:clean(explicit),source:'Organizer label: '+explicit}
 const passive=prose.match(/\b(?:organi[sz]ed|hosted|conducted|presented)\s+by\s+(.{2,220}?)(?=\s+(?:in association|in collaboration|to be held|scheduled|for students|invites|will be)|[.!?;]|$)/i)
 if(passive)return {value:clean(passive[1]),source:passive[0]}
 // Keep the actor of a sentence such as “IIT Madras is organizing …”.
 const sentences=prose.split(/(?<=[.!?])\s+/)
 for(const sentence of sentences){const m=sentence.match(/(?:^|announce that\s+|inform you that\s+)([A-Z][^.!?]{2,150}?)\s+(?:(?:is|are|will be|has been|have been)\s+)?(?:organi[sz]ing|hosting|conducting|presents?|invites?\s+(?:you|students|applications))\b/);if(m&&!/^(?:we|you|they|this|it|dear|please|the event)\b/i.test(m[1]))return {value:clean(m[1]),source:m[0]}}
 const sender=allLines.map(x=>x.match(/^from\s*:\s*([^<]+)\s*<[^>]+>/i)?.[1]?.trim()).filter((x):x is string=>!!x).find(x=>/university|institute|technolog|foundation|corporation|limited|ltd|inc\b|labs?\b/i.test(x)&&!/placement|career|training|snu|shiv nadar/i.test(x))
 return {value:sender?clean(sender):'',source:sender?'Organization named in the original sender; please confirm.':''}
}
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
export function registrationDate(lines:string[]){
 const index=lines.findIndex(x=>/registration (?:deadline|closes|ends|last date)|last date (?:to register|for registration|to apply)|register (?:by|before|on or before)|apply (?:by|before)|application(?:s)? (?:deadline|close|closes)|deadline (?:to register|for registration)/i.test(x))
 if(index<0)return {value:'',source:'',assumedTime:false}
 const context=[lines[index]]
 for(let i=index+1;i<=index+2&&i<lines.length;i++){if(META_LABEL.test(lines[i])&&!/^time\b/i.test(lines[i]))break;if(!/\d|\bIST\b|\bUTC\b|\bGMT\b/i.test(lines[i]))break;context.push(lines[i])}
 const source=context.join(' ')
 const iso=source.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/),named=source.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,\s-]+(20\d{2})\b/i),monthFirst=source.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(20\d{2})\b/i),numeric=source.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](20\d{2})\b/)
 const pad=(n:string|number)=>String(n).padStart(2,'0')
 const date=iso?`${iso[1]}-${iso[2]}-${iso[3]}`:named?`${named[3]}-${pad(MONTHS.indexOf(named[2].slice(0,3).toLowerCase())+1)}-${pad(named[1])}`:monthFirst?`${monthFirst[3]}-${pad(MONTHS.indexOf(monthFirst[1].slice(0,3).toLowerCase())+1)}-${pad(monthFirst[2])}`:numeric&&Number(numeric[1])>12?`${numeric[3]}-${pad(numeric[2])}-${pad(numeric[1])}`:''
 if(!date||Number.isNaN(Date.parse(date))||!new Date(date).toISOString().startsWith(date))return {value:'',source,assumedTime:false}
 const time=source.match(/\b(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?/i)||source.match(/\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)\b/i)
 let hour=23,minute=59
 if(time){const meridiem=(time.length===3?time[2]:time[3]||'').replaceAll('.','').toLowerCase();hour=Number(time[1]);minute=time.length===3?0:Number(time[2]);if(meridiem){if(hour<1||hour>12)return {value:'',source,assumedTime:false};hour=hour%12+(meridiem==='pm'?12:0)}if(hour>23||minute>59)return {value:'',source,assumedTime:false}}
 // Never silently interpret a foreign timezone as IST.
 if(/\b(?:UTC|GMT|EST|EDT|PST|PDT|CET|CEST)\b/i.test(source))return {value:'',source,assumedTime:false}
 return {value:`${date}T${pad(hour)}:${pad(minute)}`,source,assumedTime:!time}
}
export function registrationLink(text:string,links:string[]){
 const candidates=[...links,...(text.match(/https?:\/\/[^\s<>"\)]+/g)||[])];let best='',bestScore=-Infinity
 for(let link of candidates){try{link=link.replace(/[.,;]+$/,'');let url=new URL(link);if(/safelinks\.protection\.outlook\.com$/.test(url.hostname)&&url.searchParams.get('url'))url=new URL(url.searchParams.get('url')!);if(/^(?:www\.)?google\.com$/.test(url.hostname)&&url.pathname==='/url'&&(url.searchParams.get('q')||url.searchParams.get('url')))url=new URL(url.searchParams.get('q')||url.searchParams.get('url')!);if(!['http:','https:'].includes(url.protocol)||/(?:mail\.google|outlook\.|microsoftonline|unsubscribe|linkedin|facebook|instagram|youtube|whatsapp|privacy|mailto)/i.test(url.hostname+url.pathname))continue
 let score=/register|registration|apply|application|forms\.gle|forms\.g|hackathon|competition|challenge|contest/i.test(url.href)?10:0;if(/unstop|devfolio|devpost|hackerearth/.test(url.hostname))score+=5;if(url.pathname==='/'&&!url.search)score-=4;if(/logo|\.png|\.jpg|tracking|clicktrack/.test(url.href))score-=20
 const at=text.indexOf(link);if(at>=0&&/register|registration|apply|application/i.test(text.slice(Math.max(0,at-100),at)))score+=6
 if(score>bestScore){best=url.toString();bestScore=score}
 }catch{/* Invalid URLs are not importable. */}}
 return best
}

export function extractOpportunityFields(text:string,links:string[]=[]){
 const allLines=normalizeEmail(text),body=emailBody(allLines),nonEmpty=body.filter(Boolean),bodyText=body.join('\n')
 const subject=labelledValue(allLines,/^subject\s*:\s*(.*)$/i)
 const labelledTitle=labelledValue(nonEmpty,/^(?:event(?: name| title)?|competition name|opportunity(?: title)?|title)\s*[:\-]\s*(.*)$/i)
 const titleCandidate=labelledTitle||subject||nonEmpty.find(x=>EVENT_WORDS.test(x)&&x.length<180&&!/@|https?:/i.test(x))||''
 const title=titleCandidate.replace(/^(?:(?:re|fw|fwd)\s*:\s*|\[(?:external|placement|important)\]\s*)+/gi,'').replace(/^(?:invitation to (?:participate in|attend)|opportunity to participate in)\s+(?:the\s+)?/i,'').trim().slice(0,200)
 const organizer=findOrganizer(nonEmpty,allLines),deadline=registrationDate(nonEmpty),description=makeDescription(body,title)
 const prizeMatch=bodyText.match(/(?:prize(?: pool| money|s)?|cash award(?:s)?)\s*(?::|of|worth|up to|-)?\s*(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d+)?)\s*(lakh|lakhs|l|crore|cr|k|million)?\b/i)
 const suffix=prizeMatch?.[2]?.toLowerCase(),amount=prizeMatch?Number(prizeMatch[1].replaceAll(',',''))*(suffix==='l'||suffix==='lakh'||suffix==='lakhs'?100000:suffix==='cr'||suffix==='crore'?10000000:suffix==='k'?1000:suffix==='million'?1000000:1):0
 const kind=/hackathon/i.test(title)?'hackathon':/conference|summit/i.test(title)?'conference':/fellowship/i.test(title)?'fellowship':/olympiad/i.test(title)?'olympiad':/workshop/i.test(title)?'workshop':/quiz/i.test(title)?'quiz':/competition|contest|challenge/i.test(title)?'competition':'event'
 const explicitMode=labelledValue(nonEmpty,/^(?:mode|format|event mode)\s*:\s*(.*)$/i),modeText=explicitMode||bodyText
 const mode=/\bhybrid\b/i.test(modeText)?'Hybrid':/\boffline\b|in[- ]person|on[- ]site/i.test(modeText)?'In person':(explicitMode&&/online|virtual/i.test(explicitMode))||/held online|virtual (?:event|hackathon|competition)|online (?:event|hackathon|competition|quiz|workshop)/i.test(bodyText)?'Online':''
 const location=labelledValue(nonEmpty,/^(?:venue|location|event venue)\s*:\s*(.*)$/i).slice(0,200)
 const source_url=registrationLink(bodyText,links)
 const fields={title,organizer:organizer.value,source_url,source_name:'Placement Cell email',summary:description.slice(0,12000),kind,deadline:deadline.value,mode,location,prize_amount:amount>0&&amount<1e10?String(amount):''}
 const warnings=['Review extracted details before publishing. Mail headers, recipient lists and signatures are excluded from the description.']
 if(!organizer.value)warnings.push('Organizer could not be identified confidently. Please fill it in.')
 if(!title)warnings.push('No event title found. Please enter it.')
 if(deadline.source)warnings.push(`Registration deadline source: ${deadline.source}. ${deadline.value?(deadline.assumedTime?'No time stated; set to 23:59 IST. Confirm before publishing.':'Date and time extracted; confirm the timezone is IST.'):'Please enter the date/time manually; its format or timezone is uncertain.'}`)
 if(!source_url)warnings.push('No registration link found. Add the official event link.')
 if(description.length>12000)warnings.push('The email body is long. The description includes the first 12,000 characters; review the full source text below.')
 return {fields,warnings,excerpt:allLines.join('\n').slice(0,30000),evidence:{organizer:organizer.source,deadline:deadline.source},stats:{descriptionCharacters:fields.summary.length,recognizedFields:Object.entries(fields).filter(([key,value])=>value&&key!=='source_name').map(([key])=>key)}}
}
