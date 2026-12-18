export function authError(error:{message?:string;code?:string;status?:number}|null,context:'admin'|'student'|'otp'|'password'){
 const value=(error?.code+' '+error?.message).toLowerCase()
 if(error?.status===429||/rate|too many|over_email_send/.test(value))return 'Too many attempts. Please wait a few minutes and try again.'
 if(/fetch|network|timeout/.test(value))return 'We could not connect. Check your internet connection and try again.'
 if(context==='otp')return 'That code is incorrect or has expired. Check your email, or request a new code.'
 if(context==='admin')return 'Not a valid admin credential. Use your invited admin email address.'
 if(context==='password')return /same_password/.test(value)?'Choose a password different from your current password.':'Could not save this password. Use at least 12 characters and try again.'
 if(/signup_disabled|not.*found|user_not_found/.test(value))return 'No student account was found. Choose Create account to join first.'
 return 'We could not send your code. Check your college email address and try again shortly.'
}
