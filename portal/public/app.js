import {config} from './config.mjs'
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'
import {getAuth,setPersistence,browserSessionPersistence,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'
const auth=getAuth(initializeApp(config))
const el=id=>document.getElementById(id)
const content=el('content'),notice=el('notice')
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const date=s=>s?new Date(s.slice(0,10)+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Date pending'
let state,busy=false
async function api(route,body){
  const token=await auth.currentUser.getIdToken()
  const res=await fetch('/api/'+route,{headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},cache:'no-store',...(body?{method:'POST',body:JSON.stringify(body)}:{})})
  if(!res.ok || !res.headers.get('content-type')?.includes('application/json')){
    if(res.status===400 && body){
      const {issues}=await res.json().catch(()=>({}))
      if(issues?.length)throw Error('Request rejected. Share these checks with support. '+issues.join(' • '))
    }
    if(res.status===503){
      const {reason}=await res.json().catch(()=>({}))
      throw Error('Signed in. Booking service unavailable. Support code: '+(reason||'EDGE_RESPONSE'))
    }
    throw Error(({409:'Already submitted. Refresh to see the latest status.',422:'Those seats are no longer available. Refresh to see departures.',403:'Please verify your email and sign in again.'})[res.status]||'Unable to verify the result. Refresh your bookings before trying again.')
  }
  return res.json()
}
function render(book=false){
  el('mine').setAttribute('aria-pressed',String(!book))
  el('newTrip').setAttribute('aria-pressed',String(book))
  const {departures,bookings,options}=state
  const trip=new URLSearchParams(location.search).get('trip')
  const issue=state.warnings?.find(s=>s.startsWith(book?'DEPARTURES_':'BOOKINGS_'))
  if(issue){content.textContent='Unable to load this section. Refresh to retry.';return}
  if(book){
    if(!state.travelTypes?.length){content.textContent='Travel types are unavailable. Please contact support before booking.';return}
    const list=departures.filter(d=>trip && d.title===trip)
    const available=list.length?list:departures
    content.innerHTML=!available.length?'<article>No open departures right now. Check back soon.</article>':
      '<form><h2>Request a booking</h2><p>We’ll confirm availability and the final fare before payment. A pending request does not reserve seats.</p>'+
      (trip&&!list.length?'<p>No open dates for this package. Other trips are listed below.</p>':'')+
      '<label>Trip and departure<select required name="id"><option value="">Choose a departure</option>'+
      available.map(d=>'<option '+(d.price>=1?'':'disabled ')+'value="'+escape(d.id)+'">'+escape(d.title)+' · '+date(d.date)+' · '+d.seats+' seats left · '+(d.price>=1?escape(d.currency)+' '+Number(d.price).toLocaleString('en-IN')+' per person':'Price unavailable')+'</option>').join('')+
      '</select></label><label>Travel type<select required name="travelType"><option value="">Choose a travel type</option>'+
      state.travelTypes.map(t=>'<option value="'+escape(t.value)+'">'+escape(t.label)+'</option>').join('')+
      '</select></label><label>Full name<input name="fullName" autocomplete="name" required maxlength="80"></label><label>Travellers<input name="count" type="number" min="1" required value="1"></label><button>Request booking</button></form>'
    const select=content.querySelector('select')
    if(select) select.onchange=()=>{content.querySelector('[name=count]').max=available.find(d=>d.id===select.value)?.seats||''}
    return
  }
  content.innerHTML=bookings.map(b=>'<article><div class="row"><span>Booking '+escape(b.ref)+'</span><b>'+escape(b.status)+'</b></div><h2>'+escape(b.title)+'</h2>'+date(b.date)+' · '+b.count+' traveller'+(b.count===1?'':'s')+
    b.cases.map(c=>'<div class="row ticket"><span>Case #'+escape(c.ref)+' · '+escape(c.issue)+'</span><b>'+escape(c.status)+'</b></div>').join('')+
    '<details><summary>Get support for this booking</summary><form><input type="hidden" name="id" value="'+escape(b.id)+'"><label>Issue category<select name="issue" required><option value="">Choose a category</option>'+
    options.map(s=>'<option>'+escape(s)+'</option>').join('')+'</select></label><label>How can we help?<textarea name="details" required rows="4" maxlength="4000" placeholder="Leave out passwords and payment details."></textarea></label><button>Create support case</button></form></details></article>').join('')||
    '<article><h2>No bookings yet</h2><p>Choose Book a trip to see upcoming departures.</p></article>'
}
async function refresh(book,message){
  state=await api('me')
  el('email').textContent=state.email
  render(book)
  notice.textContent=[message,state.warnings?.length?'Some trip data is unavailable. Support code: '+state.warnings.join(', '):''].filter(Boolean).join(' ')
}
el('mine').onclick=()=>{if(!busy&&state)render()}
el('newTrip').onclick=()=>{if(!busy&&state)render(true)}
content.onsubmit=async event=>{
  event.preventDefault()
  if(busy)return
  busy=true
  const form=event.target,button=form.querySelector('button')
  button.disabled=true
  const data=Object.fromEntries(new FormData(form))
  data.key=form.dataset.key ||= crypto.randomUUID()
  if(data.count)data.count=Number(data.count)
  try{
    await api(data.issue?'support':'book',data)
    form.remove()
    history.replaceState(null,'','/')
    if(data.issue){
      const saved='Support case created. Tracking is currently unavailable. Refresh My bookings later. Please do not submit again.'
      try{
        await refresh(false,'')
        const ticket=state.bookings.find(b=>b.id===data.id)?.cases.find(c=>c.requestKey===data.key)
        const msg=ticket?.ref?'Case #'+ticket.ref+' created. Status: '+ticket.status+'.':saved
        notice.textContent=[msg,notice.textContent].filter(Boolean).join(' ')
      }catch{notice.textContent=saved}
    }else await refresh(false,'Request received. Your booking is pending confirmation.')
  }catch(e){notice.style.overflowWrap='anywhere';notice.textContent=e.message}
  finally{button.disabled=false;busy=false;notice.scrollIntoView()}
}
window.onpageshow=e=>{if(e.persisted)location.reload()}
const login=el('login'),address=el('address'),password=el('password')
const info=msg=>{notice.textContent=msg;notice.scrollIntoView({block:'nearest'})}
async function attempt(action){
  if(busy)return
  busy=true
  try{await action()}
  catch(e){
    info(e.code?'Sign-in error ('+e.code+'). Please try again.':e.message)
  }finally{busy=false}
}
async function enter(user){
  if(!user){login.hidden=false;notice.textContent='';return}
  if(!user.emailVerified){
    try{await sendEmailVerification(user)}
    finally{await signOut(auth);login.hidden=false;password.value=''}
    info('Check your inbox for the verification link, then sign in again.')
    return
  }
  login.hidden=true
  password.value=''
  el('logout').hidden=false
  el('email').textContent=user.email
  notice.textContent='Loading your trips…'
  await refresh(location.search.includes('trip='),'')
  el('tabs').hidden=false
}
login.onsubmit=e=>{
  e.preventDefault()
  const fn=e.submitter?.name==='signup'?createUserWithEmailAndPassword:signInWithEmailAndPassword
  attempt(async()=>enter((await fn(auth,address.value.trim(),password.value)).user))
}
el('google').onclick=()=>attempt(async()=>enter((await signInWithPopup(auth,new GoogleAuthProvider())).user))
el('reset').onclick=()=>attempt(async()=>{
  if(!address.reportValidity())return
  await sendPasswordResetEmail(auth,address.value.trim())
  info('If your email is registered, check your inbox for a reset link.')
})
el('logout').onclick=async()=>{content.replaceChildren();await signOut(auth);location.replace('/')}
attempt(async()=>{await setPersistence(auth,browserSessionPersistence);await auth.authStateReady();await enter(auth.currentUser)})
