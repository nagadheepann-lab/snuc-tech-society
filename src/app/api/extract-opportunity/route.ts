import {NextRequest,NextResponse} from 'next/server'
import {createClient} from '@supabase/supabase-js'
import {extractText,extractLinks,getDocumentProxy} from 'unpdf'
import {extractOpportunityFields} from '@/lib/pdf-opportunity'
export const runtime='nodejs'
export const maxDuration=30
export async function POST(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,token=request.headers.get('authorization')?.replace(/^Bearer /,'')
 if(!url||!key)return NextResponse.json({error:'PDF import is temporarily unavailable.'},{status:503})
 if(!token)return NextResponse.json({error:'Sign in as an admin to import an email.'},{status:401})
 const db=createClient(url,key,{global:{headers:{Authorization:`Bearer ${token}`}}}),{data:{user}}=await db.auth.getUser(token)
 if(!user)return NextResponse.json({error:'Your session expired. Please sign in again.'},{status:401})
 const {data:profile}=await db.from('profiles').select('role,admin_password_set_at').eq('id',user.id).single()
 if(profile?.role!=='admin'||!profile.admin_password_set_at)return NextResponse.json({error:'Only an admin can import placement emails.'},{status:403})
 if(Number(request.headers.get('content-length')||0)>4*1024*1024)return NextResponse.json({error:'Upload a PDF smaller than 3 MB.'},{status:413})
 let pdf:Awaited<ReturnType<typeof getDocumentProxy>>|undefined
 try{const form=await request.formData(),file=form.get('file');if(!(file instanceof File)||!file.name.toLowerCase().endsWith('.pdf')||file.size>3*1024*1024)return NextResponse.json({error:'Choose a PDF file under 3 MB.'},{status:400})
 const bytes=new Uint8Array(await file.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')return NextResponse.json({error:'This file is not a valid PDF.'},{status:400})
 pdf=await getDocumentProxy(bytes);if(pdf.numPages>20)return NextResponse.json({error:'Please upload an email printout with 20 pages or fewer.'},{status:400})
 const {text}=await extractText(pdf,{mergePages:true});if(text.trim().length<40)return NextResponse.json({error:'This PDF has no readable text. Print the original email to PDF instead of uploading a scanned image.'},{status:422})
 let links:string[]=[];try{const result=await extractLinks(pdf);links=result.links.flat()}catch{/* Text URLs are still extracted. */}
 return NextResponse.json(extractOpportunityFields(text,links))
 }catch{return NextResponse.json({error:'Could not read this PDF. Check that it is not password-protected, or print the email to PDF again.'},{status:422})}finally{await pdf?.loadingTask.destroy()}
}
