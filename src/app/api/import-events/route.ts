import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { fetchOpportunitySuggestions } from '@/lib/opportunity-feeds'

export const runtime = 'nodejs'
export const maxDuration = 60

async function importSuggestions(client:SupabaseClient){
  try{
    const {rows,sources,duplicates}=await fetchOpportunitySuggestions()
    if(sources.every(source=>source.error))return NextResponse.json({error:'All opportunity feeds are unavailable.',sources},{status:502})
    if(!rows.length)return NextResponse.json({found:0,added:0,sources})
    const {data,error}=await client.rpc('import_opportunity_candidates',{items:rows})
    if(error)throw error
    return NextResponse.json({found:rows.length+duplicates,added:data?.added||0,duplicates:duplicates+(data?.duplicates||0),sources,refreshedAt:new Date().toISOString()})
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Import failed'},{status:502})}
}

export async function POST(request:NextRequest){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if(!url||!key)return NextResponse.json({error:'Service is not configured.'},{status:503})
  const token=request.headers.get('authorization')?.replace(/^Bearer /,'')
  if(!token)return NextResponse.json({error:'Unauthorized'},{status:401})
  const client=createClient(url,key,{global:{headers:{Authorization:`Bearer ${token}`}}})
  const {data:{user}}=await client.auth.getUser(token)
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401})
  const {data:profile}=await client.from('profiles').select('role,admin_password_set_at').eq('id',user.id).single()
  if(profile?.role!=='admin'||!profile.admin_password_set_at)return NextResponse.json({error:'Forbidden'},{status:403})
  return importSuggestions(client)
}

export async function GET(request:NextRequest){
  const secret=process.env.CRON_SECRET
  if(!secret||request.headers.get('authorization')!==`Bearer ${secret}`)return NextResponse.json({error:'Unauthorized'},{status:401})
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!service)return NextResponse.json({error:'Service is not configured.'},{status:503})
  return importSuggestions(createClient(url,service))
}
