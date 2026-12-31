'use client'
import {useEffect,useState} from 'react'
import {Check,Mail,UserPlus,X} from 'lucide-react'
import {supabase} from '@/lib/supabase'
import {BRANCHES,INTERESTS} from '@/lib/profile-options'
import type {FriendRequest,Profile} from '@/lib/types'

export default function StudentProfile({profile,onUpdated}:{profile:Profile,onUpdated:(p:Profile)=>void}){
 const db=supabase()
 const [name,setName]=useState(profile.full_name||''),[year,setYear]=useState(String(profile.year||'')),[branch,setBranch]=useState(profile.branch||''),[section,setSection]=useState(profile.class_section||''),[status,setStatus]=useState(profile.status_text||''),[interests,setInterests]=useState<string[]>(profile.interests||[])
 const [photoNotice,setPhotoNotice]=useState('Choose an image to update your photo.'),[uploading,setUploading]=useState(false),[friendEmail,setFriendEmail]=useState(''),[requests,setRequests]=useState<FriendRequest[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 async function load(){if(!db)return;const {data,error}=await db.from('friend_requests').select('*').order('created_at',{ascending:false});if(!error)setRequests((data||[]) as FriendRequest[])}
 useEffect(()=>{load()},[profile.id])
 async function changePhoto(file?: File) {
   if (!db || !file || uploading || busy) return
   const formats: Record<string,string> = {'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp'}
   if (!formats[file.type] || file.size > 2_097_152 || !file.size) {
     setPhotoNotice('Choose a JPG, PNG or WebP image up to 2 MB.')
     return
   }
   setUploading(true)
   setPhotoNotice('Updating your photo…')
   try {
     const bucket = db.storage.from('profile-avatars')
     const path = `${profile.id}/${crypto.randomUUID()}.${formats[file.type]}`
     const {error: uploadError} = await bucket.upload(path, file, {contentType: file.type})
     if (uploadError) throw uploadError
     const {publicUrl} = bucket.getPublicUrl(path).data
     const {data, error} = await db.from('profiles').update({avatar_url: publicUrl}).eq('id', profile.id).select().single()
     if (error || !data) throw error
     onUpdated(data as Profile)
     setPhotoNotice('Profile photo updated.')
   } catch {
     setPhotoNotice('Could not save your photo. Choose the image again to retry.')
   } finally {
     setUploading(false)
   }
 }
 async function save() {
   if (!db || uploading || busy) return
   if (!name.trim() || !year) { setMessage('Add your name and year.'); return }
   setBusy(true)
   setMessage('')
   try {
     const {data,error} = await db.from('profiles').update({
       full_name:name.trim(), year:Number(year), branch:branch||null, class_section:section.trim()||null,
       status_text:status.trim()||null, interests
     }).eq('id',profile.id).select().single()
     if (error || !data) throw error
     onUpdated(data as Profile)
     setMessage('Profile saved.')
   } catch {
     setMessage('Could not save your profile. Please try again.')
   } finally {
     setBusy(false)
   }
 }
 async function addFriend(){if(!db)return;setBusy(true);setMessage('');const {error}=await db.rpc('send_friend_request',{target_email:friendEmail.trim().toLowerCase()});setBusy(false);setMessage(error?error.message:'Friend request sent.');if(!error){setFriendEmail('');load()}}
 async function respond(r:FriendRequest,answer:'accepted'|'declined'){if(!db)return;const {error}=await db.from('friend_requests').update({status:answer,responded_at:new Date().toISOString()}).eq('id',r.id);setMessage(error?error.message:answer==='accepted'?'Friend added.':'Request declined.');if(!error)load()}
 const incoming=requests.filter(r=>r.recipient_id===profile.id&&r.status==='pending')
 const friends=requests.filter(r=>r.status==='accepted')
 const outgoing=requests.filter(r=>r.sender_id===profile.id&&r.status==='pending')
 return <div className="profile-layout"><div className="profile-main"><div className="profile-hero"><div className="profile-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Your profile"/>:(profile.full_name||profile.email).charAt(0).toUpperCase()}</div><div><h2>{profile.full_name||profile.email.split('@')[0]}</h2><p>{profile.status_text||'Add a short status to introduce yourself.'}</p><small>{profile.email}</small></div></div><section className="profile-panel"><h3>Edit profile</h3><div className="profile-fields"><label>Full name<input value={name} onChange={e=>setName(e.target.value)} maxLength={100}/></label><label>Year<select value={year} onChange={e=>setYear(e.target.value)}><option value="">Select year</option>{[1,2,3,4].map(n=><option key={n} value={n}>Year {n}</option>)}</select></label><label>Branch<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="">Select branch</option>{BRANCHES.map(b=><option key={b}>{b}</option>)}</select></label><label>Class / section<input value={section} onChange={e=>setSection(e.target.value)} placeholder="e.g. CSE A" maxLength={50}/></label><label className="full">Status<input value={status} onChange={e=>setStatus(e.target.value)} placeholder="Building something new…" maxLength={140}/></label><label className="full">Profile photo (JPG, PNG, WebP · 2 MB)<input type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-notice" disabled={busy||uploading} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void changePhoto(file)}}/><small id="photo-notice" role="status">{photoNotice}</small></label></div><div className="interest-picker"><strong>Interests</strong><p>Choose topics to personalize your opportunities.</p><div>{INTERESTS.map(i=><button type="button" key={i} className={interests.includes(i)?'chosen':''} onClick={()=>setInterests(current=>current.includes(i)?current.filter(x=>x!==i):[...current,i])}>{interests.includes(i)&&<Check size={13}/>} {i}</button>)}</div></div><button className="button-primary" disabled={busy||uploading} onClick={save}>Save profile</button></section></div><aside className="profile-side"><section className="profile-panel"><h3>Add a friend</h3><p>Enter a friend&apos;s SNU Chennai email. They will see a request in their notifications.</p><div className="friend-invite"><Mail size={17}/><input type="email" value={friendEmail} onChange={e=>setFriendEmail(e.target.value)} placeholder="name@snuchennai.edu.in"/></div><button className="button-primary" disabled={busy||!friendEmail} onClick={addFriend}><UserPlus size={15}/> Send request</button><small>Your friend needs an account before you can invite them.</small></section><section className="profile-panel"><h3>Requests {incoming.length>0&&<span className="profile-count">{incoming.length}</span>}</h3>{incoming.length?incoming.map(r=><div className="friend-row" key={r.id}><span>{r.sender_email}</span><div><button onClick={()=>respond(r,'accepted')} aria-label={'Accept '+r.sender_email}><Check size={16}/></button><button onClick={()=>respond(r,'declined')} aria-label={'Decline '+r.sender_email}><X size={16}/></button></div></div>):<p>No new requests.</p>}</section><section className="profile-panel"><h3>Friends · {friends.length}</h3>{friends.length?friends.map(r=><div className="friend-row" key={r.id}><span>{r.sender_id===profile.id?r.recipient_email:r.sender_email}</span></div>):<p>Friends you add will appear here.</p>}{outgoing.length>0&&<><h4>Awaiting response</h4>{outgoing.map(r=><div className="friend-row" key={r.id}><span>{r.recipient_email}</span></div>)}</>}</section></aside>{message&&<div className="profile-message" role="status">{message}</div>}</div>
}
