import {NextRequest,NextResponse} from 'next/server'
import {createClient} from '@supabase/supabase-js'
export async function POST(request:NextRequest){
 try{const body=await request.json(),email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 if(!/^[^@\s]+@[^@\s]+$/.test(email))return NextResponse.json({error:'Enter a valid admin email address.'},{status:400});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!service||!key)return NextResponse.json({error:'Admin sign-in is temporarily unavailable. Please try again later.'},{status:503});
 const admin=createClient(url,service,{auth:{persistSession:false}}),{data,error}=await admin.from('admin_invites').select('email').eq('email',email).maybeSingle();
 if(error)return NextResponse.json({error:'We could not check admin access. Please try again shortly.'},{status:503});
 if(!data)return NextResponse.json({error:'Not a valid admin credential. Use your invited admin email address.'},{status:403});
 const auth=createClient(url,key,{auth:{persistSession:false}}),result=await auth.auth.signInWithOtp({email,options:{shouldCreateUser:body.setup===true}});
 if(result.error)return NextResponse.json({error:result.error.status===429?'Too many attempts. Wait a few minutes before requesting another code.':'We could not send your admin code. Check your email address and try again shortly.'},{status:result.error.status===429?429:400});
 return NextResponse.json({sent:true});
 }catch{return NextResponse.json({error:'Could not process this request. Please try again.'},{status:400})}
}
