import {config} from './config.mjs'
import {icon as i} from './icons.js'
import {esc,find,hero,controls,peek,next,collection,searchBar,story,empty,skeleton} from './explore.js'
import {tripView,availability,updateTotal,enquiry,prepareLead,help,dashboard,policy,personal,avatar} from './views.js'

const el=id=>document.getElementById(id)
const screen=el('screen'),notice=el('notice')
const ctx={user:null,state:null,error:'',ready:false,saved:[],style:''}
let auth,fb,busy=false,idx=0,bucket='All',returnTo='',pendingSave='',signup=false,authError='',loadId=0
let page='',arg='',extra='',params,trip
const accountLinks={...personal}
const navigation={trips:'Explore trips','trips/style=Group+Tour':'Group tours',bookings:'My bookings',help:'Help centre'}
const titles={...personal,explore:'Trips across India, Bali and Dubai',trips:'Explore trips',help:'Help centre',enquire:'Request a quote',privacy:'Privacy policy',terms:'Booking terms',thanks:'Enquiry',login:'Sign in'}
const link=(k,title)=>`<a href="#${k}" ${(page===k&&!(k==='trips'&&params.get('style')==='Group Tour'))||(k==='trips/style=Group+Tour'&&page==='trips'&&params.get('style')==='Group Tour')?'aria-current="page"':''}>${title}</a>`
const links=obj=>Object.entries(obj).map(([k,v])=>link(k,v)).join('')
function go(hash){
 if(location.hash==='#'+hash)render()
 else location.hash=hash
}
function info(message){
 notice.textContent=message
 if(message)notice.scrollIntoView({block:'nearest'})
}
function menu(open){
 el('toggle').setAttribute('aria-expanded',String(open))
 el('mobile').hidden=!open
 document.body.classList.toggle('locked',open)
 el('main').inert=open
 document.querySelector('footer').inert=open
}
function header(){
 const user=ctx.user
 el('desktop').innerHTML=links(navigation)
 const saved=`<a href="#saved" class="circle" aria-label="Saved trips">${i(ctx.saved.length?'heart-fill':'heart')}</a>`
 const logout=`<button data-logout class="text">${i('sign-out')} Log out</button>`
 const login=`<a class="btn" href="#login">${i('user-circle')} Log in</a>`
 el('account').innerHTML=saved+(user?`<details id="profileMenu"><summary aria-label="Account menu">${avatar(user)}${i('caret-down')}</summary><nav>${links(accountLinks)}${logout}</nav></details>`:login)
 el('mobile').innerHTML=links({...navigation,enquire:'Request a quote',...(user?accountLinks:{saved:'Saved trips'})})+(user?logout:login)
 for(const [n,a] of [...el('mobile').children].entries())a.style.animationDelay=Math.min(n*60,400)+'ms'
}
function closePeek(){
 document.querySelectorAll('[data-stop]').forEach(b=>b.setAttribute('aria-expanded','false'))
 if(el('peek'))el('peek').hidden=true
}
function toggleStop(b){
 const was=b.getAttribute('aria-expanded')==='true'
 closePeek()
 if(was)return
 b.setAttribute('aria-expanded','true')
 el('peek').innerHTML=peek(idx,+b.dataset.stop)
 el('peek').hidden=false
}
function slide(dir){
 idx=next(idx,dir)
 el('scene').innerHTML=hero(idx)
 const focused=document.activeElement.dataset.step
 el('controls').innerHTML=controls(idx)
 if(focused)el('controls').querySelector('[data-step="'+focused+'"]').focus({preventScroll:true})
}
function observe(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 if(reduced||!window.IntersectionObserver)return
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   entry.target.classList.remove('waiting')
   observer.unobserve(entry.target)
  }
 },{rootMargin:'0px 0px -4% 0px'})
 for(const node of document.querySelectorAll('.reveal,.story h2 span')){
  node.classList.add('waiting')
  observer.observe(node)
 }
 const words=[...document.querySelectorAll('.story h2 span')]
 words.forEach((word,n)=>word.style.transitionDelay=n*95+'ms')
 return observer
}
let observer
function readRoute(){
 const hash=location.hash.slice(1).replace(/^\//,'')
 const val=new URLSearchParams(location.search).get('trip')
 ;[page,arg='',extra='']=hash.split('/')
 if(!page) {page=val?'trip':'explore';arg=val||''}
 if(page==='find'){page='trips';arg='q='+arg}
 page=({book:arg?'trip':'trips',packages:arg?'trip':'trips',passengers:'bookings',payments:'support',quote:'enquire',contact:'enquire','privacy-policy':'privacy','thank-you':'thanks'})[page]||page
 if(page==='explore'&&arg==='enquiry-sent')page='thanks'
 if(page==='trips')params=new URLSearchParams(arg)
 else params=new URLSearchParams()
 if(page!=='trips'&&hash)try{arg=decodeURIComponent(arg)}catch{arg=''}
 trip=arg?find(arg):null
 if(page==='login'&&trip)returnTo='trip/'+trip.key
 if(location.pathname!=='/'&&!hash)page='missing'
 if(ctx.user&&page==='login'){
  history.replaceState(null,'','/#'+(returnTo||'profile'))
  returnTo=''
  return readRoute()
 }
}
function setAvailability(){
 if(!el('availability'))return
 el('availability').innerHTML=availability(trip,ctx)
 if(el('book'))updateTotal(el('book'),ctx.state)
}
function render(reset=true){
 observer?.disconnect()
 menu(false)
 notice.textContent=''
 readRoute()
 if(page!=='login'&&!Object.hasOwn(personal,page)){returnTo='';pendingSave=''}
 const locked=Object.hasOwn(personal,page)&&!ctx.user
 if(locked)returnTo=page
 
 const needsLogin=locked||page==='login'
 header()
 const home=page==='explore'
 document.body.classList.toggle('home',home)
 document.title=(needsLogin?'Sign in':page==='trip'&&trip?trip.city+' itinerary':Object.hasOwn(titles,page)?titles[page]:'Page not found')+' · Raahi Routes'
 if(reset){window.scrollTo(0,0);el('main').focus({preventScroll:true})}
 if(needsLogin){
   if(!ctx.ready){screen.innerHTML=`<div class="wrap">${skeleton}</div>`;return}
   if(authError){screen.innerHTML=empty('Sign in unavailable',authError,'/','Reload site');return}
   signup=false
   screen.innerHTML=el('sign').innerHTML
   if(page==='login'&&trip)el('goal').textContent='Sign in to check dates and fares for '+trip.city+'.'
   if(pendingSave)el('goal').textContent='Sign in to save '+find(pendingSave).city+' in this browser.'
 }else if(home){
   screen.innerHTML=`<section class="hero" aria-label="Featured itineraries"><div id="scene">${hero(idx)}</div>
    <div class="wrap" id="controls">${controls(idx)}</div></section>
    ${searchBar(params)}${collection(params,ctx.saved,ctx.state,true)}${story()}`
   observer=observe()
 }else if(page==='trips'){
   screen.innerHTML=`<div class="wrap"><h1>Explore trips</h1></div>${searchBar(params)}${collection(params,ctx.saved,ctx.state,false)}`
 }else if(page==='trip'&&trip){
   screen.innerHTML=tripView(trip,Number(extra),ctx.saved)
   setAvailability()
   if(extra&&reset)el('day'+Number(extra))?.scrollIntoView({block:'center'})
 }else if(page==='enquire')screen.innerHTML=enquiry(trip,ctx.user)
 else if(page==='help')screen.innerHTML=help()
 else if(page==='terms'||page==='privacy')screen.innerHTML=policy(page)
 else if(Object.hasOwn(personal,page))screen.innerHTML=dashboard(page,ctx,bucket)
 else if(page==='thanks')screen.innerHTML=empty('Thank you for your enquiry','Look out for an email from the travel team. This enquiry does not reserve seats or create a booking.','#explore','Back to explore')
 else screen.innerHTML=empty('Off the map','We could not find that Raahi Routes page.','#explore','Back to explore')
}
function refreshPanel(){
 if(page==='trip'){
   setAvailability()
   const heart=screen.querySelector('[data-save]')
   if(heart&&trip){
     const active=ctx.saved.includes(trip.key)
     heart.setAttribute('aria-pressed',String(active))
     heart.innerHTML=i(active?'heart-fill':'heart')
   }
 }
 else if(['profile','support','bookings','saved'].includes(page)&&ctx.user)screen.innerHTML=dashboard(page,ctx,bucket)
 else if(el('routes'))el('routes').outerHTML=collection(params,ctx.saved,ctx.state,page==='explore')
}
function store(change){
 const key='raahi:'+ctx.user.uid
 try{
  const p={...JSON.parse(localStorage.getItem(key)||'{}'),...change}
  if(change)localStorage.setItem(key,JSON.stringify(p))
  ctx.saved=Array.isArray(p.saved)?p.saved.filter(x=>find(x)):[]
  ctx.style=p.style||''
  return true
 }catch{info('Enable browser storage to keep your saved trips and travel style.');return false}
}
function toggleSaved(key){
 if(!ctx.user){
   pendingSave=key
   returnTo=page==='trip'?'trip/'+key:'saved'
   return go('login')
 }
 const saved=new Set(ctx.saved)
 if(saved.has(key))saved.delete(key);else saved.add(key)
 if(!store({saved:[...saved]}))return
 header()
 for(const b of document.querySelectorAll('[data-save]'))if(b.dataset.save===key){
  b.setAttribute('aria-pressed',String(saved.has(key)))
  b.innerHTML=i(saved.has(key)?'heart-fill':'heart')
 }
 if(page==='saved'||page==='profile')refreshPanel()
}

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
async function refresh(){
 const id=++loadId
 ctx.error=''
 try{
  const data=await api('me')
  if(id===loadId){ctx.state=data;refreshPanel()}
 }catch(ex){
  if(id!==loadId)return
  ctx.error=ex.message
  ctx.state=null
  refreshPanel()
 }
}
async function enter(user){
 if(!user.emailVerified){
   try{await fb.sendEmailVerification(user)}finally{await fb.signOut(auth)}
   info('Check your inbox for the verification link, then sign in again.')
   return
 }
 ctx.user=user
 store()
 if(pendingSave)store({saved:[...new Set([...ctx.saved,pendingSave])]})
 pendingSave=''
 if(page==='login'||Object.hasOwn(personal,page)){
   history.replaceState(null,'','/#'+(returnTo||'profile'))
   returnTo=''
   render()
 }else{
   header()
   refreshPanel()
   if(el('enquiry')){
    const f=el('enquiry').elements
    if(!f.email.value)f.email.value=user.email
    if(!f.fullName.value)f.fullName.value=user.displayName||''
   }
 }
 await refresh()
}
async function start(){
 try{
   const [app,lib]=await Promise.all([import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')])
   fb=lib
   auth=fb.getAuth(app.initializeApp(config))
   await fb.setPersistence(auth,fb.browserSessionPersistence)
   await auth.authStateReady()
 }catch{authError='Check your connection and reload to reconnect to sign in.'}
 ctx.ready=true
 if(!authError&&auth.currentUser?.emailVerified)await enter(auth.currentUser)
 else if(page==='login'||Object.hasOwn(personal,page))render(false)
 else setAvailability()
}
async function attempt(action,button){
 if(busy)return
 busy=true
 if(button)button.disabled=true
 const label=button?.innerHTML
 if(button)button.textContent='Please wait…'
 try{await action()}
 catch(ex){
  const messages={'auth/invalid-credential':'Check your email and password, or use Continue with Google.','auth/user-cancelled':'Sign in was cancelled.','auth/popup-blocked':'Allow popups for this site and try again.','auth/email-already-in-use':'This account already exists. Sign in or reset your password.','auth/weak-password':'Choose a stronger password.','auth/unauthorized-domain':'Sign in is unavailable on this domain. Please contact the team.'}
  info(ex.code?messages[ex.code]||'Sign in failed. Please try again. '+ex.code:ex.message)
 }finally{
  busy=false
  if(button){button.disabled=false;button.innerHTML=label}
 }
}
async function send(form){
 const data=Object.fromEntries(new FormData(form)),isCase=form.classList.contains('case')
 if(isCase&&!data.details.trim())return info('Describe the issue before creating a case.')
 data.key=form.dataset.key ||= crypto.randomUUID()
 data.id=data.recordId
 delete data.recordId
 if(data.count)data.count=Number(data.count)
 try{await api(isCase?'support':'book',data)}
 catch(ex){throw Error(ex instanceof TypeError?'Connection interrupted. Refresh My bookings to check the result before trying again.':ex.message)}
 bucket='All'
 ctx.state=null
 history.replaceState(null,'','/#bookings')
 render()
 const success=isCase?'Support case created.':'Booking request received. Your booking is pending confirmation.'
 info(success)
 await refresh()
 const ticket=isCase&&ctx.state?.bookings.find(b=>b.id===data.id)?.cases.find(c=>c.requestKey===data.key)
 info(ticket?'Case #'+ticket.ref+' created. Status is '+ticket.status+'.':success+(ctx.error?' Refresh later to check the status. Please do not submit again.':''))
}
document.addEventListener('submit',ev=>{
 const f=ev.target,b=ev.submitter
 if(f.id==='enquiry'&&!busy&&prepareLead(f)){
  busy=true
  if(b){b.disabled=true;b.textContent='Sending enquiry…'}
  return
 }
 ev.preventDefault()
 if(f.id==='search'){
   const p=new URLSearchParams(new FormData(f))
   for(const k of [...p.keys()])if(!p.get(k).trim())p.delete(k)
   return go('trips'+(p.size?'/'+p.toString():''))
 }
 if(f.id==='login')return attempt(async()=>{
   const login=signup?fb.createUserWithEmailAndPassword:fb.signInWithEmailAndPassword
   const credential=await login(auth,el('address').value.trim(),el('password').value)
   await enter(credential.user)
   if(!ctx.user&&signup&&el('signup'))el('signup').click()
 },b)
 if(f.id==='edit')return attempt(async()=>{
   const displayName=f.elements.fullName.value.trim()
   if(!displayName)return info('Enter your name.')
   await fb.updateProfile(ctx.user,{displayName})
   if(store({style:f.elements.style.value})){go('profile');sessionNotice='Profile updated.'}
 },b)
 if(f.id==='book'||f.classList.contains('case'))attempt(()=>send(f),b)
})
let sessionNotice=''
document.addEventListener('input',ev=>{
 if(ev.target.form?.id==='book')updateTotal(ev.target.form,ctx.state)
 if(ev.target.name==='destination')el('preview').src=photo(find(ev.target.value))
})
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button,a')
 if(!ev.target.closest('#profileMenu')||b)el('profileMenu')?.removeAttribute('open')
 if(!ev.target.closest('.point,#peek'))closePeek()
 if(!b)return
 if(b.id==='toggle')return menu(el('mobile').hidden)
 if(b.tagName==='A'){
  menu(false)
  if(b.classList.contains('skip')){ev.preventDefault();el('main').focus();return}
  if(b.hash===location.hash&&b.hash){ev.preventDefault();render()}
  return
 }
 const d=b.dataset
 if(d.step)slide(+d.step)
 if(d.stop)toggleStop(b)
 if('dismiss' in d)closePeek()
 if(d.save)toggleSaved(d.save)
 if('available' in d){
   if(params.has('available'))params.delete('available')
   else params.set('available','1')
   history.replaceState(null,'','/#trips'+(params.size?'/'+params:''))
   render(false)
   return
 }
 if('region' in d){
   if(d.region)params.set('region',d.region);else params.delete('region')
   history.replaceState(null,'','/#trips'+(params.size?'/'+params:''))
   render(false)
   el('search').scrollIntoView({block:'start'})
 }
 if(d.bucket){bucket=d.bucket;refreshPanel()}
 if('copy' in d)attempt(async()=>{await navigator.clipboard.writeText(location.href);b.textContent='Link copied'})
 if('reload' in d){notice.textContent='';attempt(refresh,b)}
 if('logout' in d)attempt(async()=>{
   await fb.signOut(auth)
   loadId++
   Object.assign(ctx,{user:null,state:null,saved:[],style:'',error:''})
   returnTo=pendingSave=''
   history.replaceState(null,'','/#explore')
   render()
 },b)
 if(b.id==='google')attempt(async()=>enter((await fb.signInWithPopup(auth,new fb.GoogleAuthProvider())).user),b)
 if(b.id==='signup'){
   signup=!signup
   b.textContent=signup?'Use existing account':'Create account'
   el('signAction').textContent=signup?'Create account':'Sign in'
   el('login').querySelector('h1').textContent=signup?'Create your account':'Welcome to Raahi'
   el('password').autocomplete=signup?'new-password':'current-password'
 }
 if(b.id==='reset'&&el('address').reportValidity())attempt(async()=>{
   await fb.sendPasswordResetEmail(auth,el('address').value.trim())
   info('If your email is registered, check your inbox for a reset link.')
 },b)
})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'){menu(false);closePeek();el('profileMenu')?.removeAttribute('open')}
 if(ev.target.closest('.hero')&&['ArrowLeft','ArrowRight'].includes(ev.key))slide(ev.key==='ArrowLeft'?-1:1)
})
let touch
document.addEventListener('touchstart',ev=>{touch=ev.target.closest('#scene')&&ev.touches[0]},{passive:true})
document.addEventListener('touchend',ev=>{
 if(!touch)return
 const dx=touch.clientX-ev.changedTouches[0].clientX
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(touch.clientY-ev.changedTouches[0].clientY)*1.5)slide(Math.sign(dx))
 touch=null
},{passive:true})
matchMedia('(max-width:940px)').addEventListener('change',()=>menu(false))
window.addEventListener('hashchange',()=>{render();if(sessionNotice){info(sessionNotice);sessionNotice=''}})
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()})
render()
start()
