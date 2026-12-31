'use client'
import { useState } from 'react'
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {authError} from '@/lib/auth-errors'
import ThemeToggle from '@/components/ThemeToggle'
import {CommunityButton} from '@/components/CommunityLinks'
import type { Profile } from '@/lib/types'

type Mode = 'student' | 'admin'
type AdminFlow = 'sign-in' | 'first-time' | 'recovery'
type Props = { profile:Profile|null; onAuthenticated:(profile:Profile,userId:string)=>void; onSignOut:()=>void }
const domain=process.env.NEXT_PUBLIC_STUDENT_EMAIL_DOMAIN||'snuchennai.edu.in'

export default function AuthGate({profile,onAuthenticated,onSignOut}:Props){
  const db=supabase()
  const [mode,setMode]=useState<Mode>('student')
  const [adminFlow,setAdminFlow]=useState<AdminFlow>('sign-in')
  const [email,setEmail]=useState('')
  const [code,setCode]=useState('')
  const [password,setPassword]=useState('')
  const [confirm,setConfirm]=useState('')
  const [showPassword,setShowPassword]=useState(false)
  const [sent,setSent]=useState(false)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [recoveryProfile,setRecoveryProfile]=useState<Profile|null>(null)
  const needsPassword=!!profile&&(profile.role==='admin'?!profile.admin_password_set_at:!profile.password_set_at)
  const settingPassword=needsPassword||!!recoveryProfile
  const address=email.trim().toLowerCase()

  function switchMode(next:Mode){setMode(next);setAdminFlow('sign-in');setSent(false);setCode('');setPassword('');setMessage('')}
  function switchAdmin(next:AdminFlow){setAdminFlow(next);setSent(false);setCode('');setPassword('');setMessage('')}
  async function sendCode(){
    if(!db)return
    if(!/^[^@\s]+@[^@\s]+$/.test(address)){setMessage('Enter a valid email address.');return}
    if(mode==='student'&&!address.endsWith('@'+domain)){setMessage(`Use your @${domain} email address.`);return}
    setBusy(true);setMessage('')
    if(mode==='admin'){try{const response=await fetch('/api/admin-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:address,setup:adminFlow==='first-time'})});const result=await response.json();if(!response.ok){setMessage(result.error||'Could not send your admin code.');return}setSent(true);if(sent)setMessage('A new code was sent. Use the latest email.')}catch{setMessage('We could not connect. Check your connection and try again.')}finally{setBusy(false)}return}
    const {error}=await db.auth.signInWithOtp({email:address,options:{shouldCreateUser:adminFlow==='first-time'}})
    setBusy(false)
    if(error){setMessage(authError(error,mode));return}
    setSent(true);if(sent)setMessage('A new code was sent. Use the latest email.')
  }
  async function verifyCode(){
    if(!db)return
    if(!/^\d{6,8}$/.test(code.trim())){setMessage('Enter the code from your email.');return}
    setBusy(true);setMessage('')
    const {data,error}=await db.auth.verifyOtp({email:address,token:code.trim(),type:'email'})
    if(error||!data.user){setBusy(false);setMessage(authError(error,'otp'));return}
    const {data:person,error:profileError}=await db.from('profiles').select('*').eq('id',data.user.id).single()
    if(profileError||!person||person.role!==mode){await db.auth.signOut();setBusy(false);setMessage('This account does not have access to this sign-in area.');return}
    const p=person as Profile
    if(mode==='student'&&adminFlow==='first-time'&&p.password_set_at){await db.auth.signOut();setBusy(false);switchAdmin('sign-in');setMessage('Your account already has a password. Sign in or choose Forgot password to reset it.');return}
    if(mode==='admin'&&adminFlow==='first-time'&&p.admin_password_set_at){await db.auth.signOut();setBusy(false);switchAdmin('sign-in');setMessage('This admin account is already set up. Sign in with your password.');return}
    setCode('');setBusy(false)
    if(adminFlow==='recovery'){setRecoveryProfile(p);return}
    onAuthenticated(p,data.user.id)
  }
  async function signInAccount(){
    if(!db)return
    if(!/^[^@\s]+@[^@\s]+$/.test(address)||!password){setMessage('Enter your email and password.');return}
    if(mode==='student'&&!address.endsWith('@'+domain)){setMessage(`Use your @${domain} email address.`);return}
    setBusy(true);setMessage('')
    const {data,error}=await db.auth.signInWithPassword({email:address,password})
    if(error||!data.user){setBusy(false);setMessage('Email or password is incorrect.');return}
    const {data:person}=await db.from('profiles').select('*').eq('id',data.user.id).single()
    if(!person||person.role!==mode){await db.auth.signOut();setBusy(false);setMessage('This account does not have access to this sign-in area.');return}
    setBusy(false);setPassword('')
    onAuthenticated(person as Profile,data.user.id)
  }
  async function savePassword(){
    const admin=recoveryProfile||profile
    if(!db||!admin)return
    if(password.length<12){setMessage('Use at least 12 characters for your password.');return}
    if(password!==confirm){setMessage('The passwords do not match.');return}
    setBusy(true);setMessage('')
    const {error}=await db.auth.updateUser({password})
    if(error){setBusy(false);setMessage(authError(error,'password'));return}
    const {data:person,error:profileError}=await db.from('profiles').select('*').eq('id',admin.id).single()
    setBusy(false)
    if(profileError||!person?.password_set_at){setMessage('Password saved. Refresh the page to continue.');return}
    setPassword('');setConfirm('');setRecoveryProfile(null);onAuthenticated(person as Profile,admin.id)
  }

  const title=settingPassword?'Choose your password':sent?'Check your email':adminFlow==='first-time'?(mode==='student'?'Join the society':'Set up admin access'):adminFlow==='recovery'?'Reset your password':mode==='student'?'Welcome back':'Admin sign in'
  const intro=sent&&!settingPassword?`Enter the verification code sent to ${address}.`:settingPassword?'Your email is verified. Set a password of at least 12 characters to sign in next time.':adminFlow==='recovery'?'Verify the code from your email, then choose a new password.':adminFlow==='first-time'?'Verify your email once, then set a password for future sign-ins.':mode==='student'?'Sign in with your SNU Chennai email and password.':'Use your invited admin email and password.'
  return <main className="auth-shell"><div className="auth-utility"><CommunityButton/><ThemeToggle/></div>
    <section className="auth-story">
      <div className="auth-brand"><img src="/snu-chennai-logo.jpg" alt="Shiv Nadar University Chennai"/><span>TECH SOCIETY</span></div>
      <div className="auth-story-main"><span className="auth-eyebrow">THE STUDENT OPPORTUNITY SPACE</span><h1>Find your<br/>next <em>big thing.</em></h1><p>Hackathons, conferences, fellowships, and the people building what comes next.</p><div className="auth-story-rule"/><div className="auth-story-facts"><span><strong>01</strong> Discover opportunities</span><span><strong>02</strong> Track your journey</span><span><strong>03</strong> Share your work</span></div></div>
      <div className="auth-story-footer">Made for the SNU Chennai community</div>
    </section>
    <section className="auth-panel"><div className="auth-panel-inner"><div className="auth-ticket"><span>YOUR CAMPUS. YOUR NEXT CHAPTER.</span><b>ACCESS PASS <ArrowRight size={17}/></b></div><div className="auth-panel-label">SNUC TECH SOCIETY <span>MEMBER ACCESS</span></div>
      {!settingPassword&&<div className="auth-tabs" role="tablist" aria-label="Sign-in area"><button type="button" role="tab" aria-selected={mode==='student'} className={mode==='student'?'selected':''} onClick={()=>switchMode('student')}>Student</button><button type="button" role="tab" aria-selected={mode==='admin'} className={mode==='admin'?'selected':''} onClick={()=>switchMode('admin')}>Admin</button></div>}
      <span className="auth-form-kicker">{settingPassword?'PASSWORD SETUP':mode==='student'?'STUDENT ACCESS':'ADMIN ACCESS'}</span><h2>{title}</h2><p className="auth-intro">{intro}</p>
      {!settingPassword&&!sent&&<div className="auth-subtabs"><button type="button" className={adminFlow==='sign-in'?'selected':''} onClick={()=>switchAdmin('sign-in')}>Sign in</button><button type="button" className={adminFlow==='first-time'?'selected':''} onClick={()=>switchAdmin('first-time')}>{mode==='student'?'Create account / set password':'First-time setup'}</button></div>}
      {settingPassword?<form onSubmit={e=>{e.preventDefault();savePassword()}}><label className="auth-field"><span>New password</span><div className="auth-input"><LockKeyhole size={17}/><input type={showPassword?'text':'password'} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 12 characters"/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label><label className="auth-field"><span>Confirm password</span><div className="auth-input"><LockKeyhole size={17}/><input type={showPassword?'text':'password'} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat your password"/></div></label><button className="auth-submit" disabled={busy}>{busy?'Saving…':'Save password and continue'}<ArrowRight size={17}/></button><button className="auth-secondary" type="button" onClick={onSignOut}>Sign out</button></form>:<form onSubmit={e=>{e.preventDefault();sent?verifyCode():adminFlow==='sign-in'?signInAccount():sendCode()}}><label className="auth-field"><span>{mode==='student'?'College email':'Admin email'}</span><div className="auth-input"><Mail size={17}/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder={mode==='student'?`you@${domain}`:'admin@example.com'} disabled={sent}/></div></label>{adminFlow==='sign-in'&&<label className="auth-field"><span>Password</span><div className="auth-input"><LockKeyhole size={17}/><input type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>}{sent&&<label className="auth-field"><span>Verification code</span><div className="auth-input"><ShieldCheck size={17}/><input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={e=>setCode(e.target.value)} placeholder="6-digit code"/></div></label>}<button className="auth-submit" disabled={busy||!db}>{busy?'Please wait…':sent?'Verify code':adminFlow==='sign-in'?'Sign in':'Send verification code'}<ArrowRight size={17}/></button>{sent&&<button type="button" className="auth-secondary" disabled={busy} onClick={()=>{setCode('');sendCode()}}>Resend code</button>}{sent&&<button type="button" disabled={busy} className="auth-secondary" onClick={()=>{setSent(false);setCode('');setMessage('')}}>Change email</button>}{adminFlow==='sign-in'&&!sent&&<button type="button" className="auth-secondary" onClick={()=>switchAdmin('recovery')}>Forgot password?</button>}{adminFlow==='recovery'&&!sent&&<button type="button" className="auth-secondary" onClick={()=>switchAdmin('sign-in')}>Back to sign in</button>}</form>}
      {message&&<div className="auth-message" role="alert">{message}</div>}
      <div className="auth-assurance"><Check size={15}/>{mode==='admin'?'Admin access is limited to invited accounts.':'Only @'+domain+' addresses can join.'}</div>
    </div></section>
  </main>
}
