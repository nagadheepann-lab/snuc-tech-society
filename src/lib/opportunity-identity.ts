export function canonicalSourceUrl(value:string){try{const u=new URL(value);u.hash='';for(const key of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid|ref)$/i.test(key))u.searchParams.delete(key);u.searchParams.sort();u.pathname=u.pathname.replace(/\/+$/,'')||'/';return u.toString()}catch{return value}}
export function normalizedOpportunityTitle(value:string){return value.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]/g,'')}
export function sameOpportunity(a:{title:string;source_url:string;deadline?:string|null;starts_at?:string|null},b:{title:string;source_url:string;deadline?:string|null;starts_at?:string|null}){
 if(canonicalSourceUrl(a.source_url)===canonicalSourceUrl(b.source_url))return true
 const title=normalizedOpportunityTitle(a.title);if(title.length<8||title!==normalizedOpportunityTitle(b.title))return false
 const first=a.starts_at||a.deadline,second=b.starts_at||b.deadline
 return !!first&&!!second&&Math.abs(Date.parse(first)-Date.parse(second))<=120*86400000
}
