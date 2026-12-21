import trips from './trips.js'
import {config} from './config.mjs'
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'
import {getAuth,updateProfile,setPersistence,browserSessionPersistence,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'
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
const site='https://myth-ace.github.io/Raahi-Routes/'
const paths={
 down:'m6 9 6 6 6-6',
 profile:'M12 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M4 21a8 7 0 0 1 16 0',
 bookings:'M3 6h18v15H3zM8 6V3h8v3M8 10v7m8-7v7',
 book:'M12 3v18M3 12h18',
 support:'M3 16v-5a9 9 0 0 1 18 0v5h-4v-6h4m-18 0h4v6H3m18 0q0 5-9 5',
 settings:'M3 7h18M3 17h18M7 4v6m10 4v6',
 saved:'M5 3h14v18l-7-5-7 5z',
 payments:'M2 5h20v14H2zM2 10h20M6 15h3',
 quote:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h4',
 passengers:'M3 20a6 6 0 0 1 12 0M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16 5q6 3 0 6m1 4q4 0 4 5',
 logout:'M10 3H3v18h7M8 12h13l-5-5m5 5-5 5'
}
const icon=k=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+paths[k]+'"/></svg>'
const links={profile:'My Profile',bookings:'My Bookings',book:'Book a trip',saved:'Saved trips',quote:'My Quotations',payments:'Payments & Refunds',passengers:'My Passengers',support:'Support & FAQs',settings:'My Account'}
for(const item of el('drop').children)item.insertAdjacentHTML('afterbegin',icon(item.hash?.slice(1)||'logout'))
const photo=t=>site+'images/'+t.key+(t.key==='meghalaya'?'-2.jpg':'-1.jpg')
const field=()=>auth.currentUser.displayName||auth.currentUser.email.split('@')[0]
const face=()=>{
 const url=auth.currentUser.photoURL||''
 return '<span class="face">'+(/^https:\/\/lh3\.googleusercontent\.com\//.test(url)?'<img referrerpolicy="no-referrer" alt="" src="'+escape(url)+'">':escape(field().slice(0,1).toUpperCase()))+'</span>'
}
const storage=()=> 'raahi:'+auth.currentUser.uid
function prefs(){try{return JSON.parse(localStorage.getItem(storage()))||{}}catch{return {}}}
function save(data){try{localStorage.setItem(storage(),JSON.stringify({...prefs(),...data}));return true}catch{info('Browser storage is unavailable. Please enable it to save changes.');return false}}
function cards(items){
 return items.map(t=>'<article class="card"><img alt="" loading="lazy" src="'+photo(t)+'"><small>'+escape(t.type)+'</small><button data-save="'+t.key+'" aria-label="Save '+t.city+'" aria-pressed="'+(!!userReady&&!!prefs().saved?.includes(t.key))+'">'+icon('saved')+'</button><span class="duration">'+escape(t.name.match(/\d+ Days/i)?.[0])+'</span><h3>'+t.city+'</h3><p>'+escape(t.tag)+'</p><div class="row"><a href="'+site+'#/packages/'+t.slug+'">Itinerary <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a><a class="button" href="#book/'+t.key+'">Book now</a></div></article>').join('')
}
let pendingKey='',userReady=false,ready=false,filter='All trips',query='',page='',selected='',pending='',bucket='All'
function discover(){
 el('query').hidden=!query
 el('query').innerHTML=query?'Results for “'+escape(query)+'” <a href="#explore">Clear search</a>':''
 el('filters').innerHTML=['All trips','India','International','Adventure','Beach','Group Tour','Heritage','Nature & Leisure'].map(x=>'<button aria-pressed="'+(filter===x)+'">'+x+'</button>').join('')
 const results=trips.filter(t=>(filter==='All trips'||[t.type,t.region].includes(filter))&&query.toLowerCase().split(/\s+/).every(word=>Object.values(t).join(' ').toLowerCase().includes(word.replace(/^beaches$/,'beach'))))
 el('cards').innerHTML=cards(results)||'<article>No matching trips. <a href="#explore">Clear search</a></article>'
}
el('filters').onclick=e=>{if(e.target.matches('button')){filter=e.target.textContent;discover()}}
function go(x){if(location.hash==='#'+x)route();else location.hash=x}
el('search').onsubmit=e=>{e.preventDefault();go('find/'+encodeURIComponent(e.target.elements[0].value.trim()))}
document.addEventListener('click',e=>{
 if(!el('account').contains(e.target)||e.target.closest('#drop'))el('account').open=false
 const key=e.target.closest('[data-save]')?.dataset.save
 if(!key)return
 if(!userReady){pending='saved';pendingKey=key;go('login');return}
 const saved=new Set(prefs().saved||[])
 if(saved.has(key))saved.delete(key);else saved.add(key)
 if(save({saved:[...saved]})){if(page==='saved')draw();else discover()}
})
document.onkeydown=e=>{if(e.key==='Escape')el('account').open=false}
function resolveTrip(value){
 const normalize=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,'')
 const key=normalize(value)
 return trips.find(t=>[t.key,t.slug,t.name].some(v=>normalize(v)===key))
}
function route(){
 const [dest,arg]=location.hash.slice(1).split('/')
 page=dest|| (location.search.includes('trip=')?'book':'explore')
 selected=resolveTrip(arg)?.name||(!dest?new URLSearchParams(location.search).get('trip'):'')
 const home=['explore','find'].includes(page)
 for(const item of document.querySelectorAll?.('header nav a')||[]){
   if(item.hash==='#'+(home?'explore':page)) item.setAttribute('aria-current','page')
   else item.removeAttribute('aria-current')
 }
 el('explore').hidden=!home
 el('authpanel').hidden=home||userReady||!ready
 el('workspace').hidden=home||!userReady
 notice.textContent=''
 document.title=(links[page]|| (home?'Explore':'Sign in'))+' · Raahi Routes'
 window.scrollTo(0,0)
 if(home){
   query=''
   if(page==='find')try{query=decodeURIComponent(arg||'')}catch{}
   filter='All trips'
   el('search').elements[0].value=query
   discover()
   if(page==='explore'&&arg==='enquiry-sent')notice.textContent='Thank you for your enquiry. Our team will follow up by email. This request does not reserve seats or appear in My Bookings.'
   if(page==='find')el('routes').scrollIntoView()
   return
 }
 if(!ready){notice.textContent='Connecting…';return}
 if(!userReady){if(pendingKey)notice.textContent='Log in to save this trip.';if(page!=='login')pending=location.hash.slice(1)||(resolveTrip(selected)?'book/'+resolveTrip(selected).key:'book');return}
 if(!Object.hasOwn(links,page)){go('profile');return}
 draw()
}
window.onhashchange=route
function draw(){
 const u=auth.currentUser,p=prefs(),name=escape(field()),email=escape(u.email)
 el('avatar').innerHTML=face()+'<span>Hi, '+escape(field().split(' ')[0])+'</span>'+icon('down')
 const nav=Object.entries(links).map(([k,v])=>'<a href="#'+k+'" class="'+(page===k?'current':'')+'">'+icon(k)+v+'</a>').join('')
 el('sidebar').innerHTML='<div class="identity">'+face()+'<strong>'+name+'</strong>'+email+'</div><div class="menu">'+nav+'</div>'
 el('workspace').className=page
 const bookings=state?.bookings||[]
 const tickets=bookings.flatMap(b=>b.cases.map(c=>({...c,booking:b.ref})))
 const header='<div class="row heading"><h2>'+links[page]+'</h2><a href="#explore">Explore trips <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a></div>'
 const help='<a class="button" href="#bookings">Get help with a booking</a>'
 const faq='<article><h3>Frequently asked questions</h3>'+[
 ['Do pending requests hold seats?','Seats are reserved when the team confirms your booking.'],
 ['How do I reschedule or request a refund?','Open My Bookings, choose Get support under your trip and select the relevant issue. Our team will review your request.'],
 ['Where can I see an update?','Refresh this page to see the latest ticket status. You can also check the ticket under its booking.']
 ].map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+'<a href="'+site+'#/contact">Contact the travel team <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a></article>'
 if(page==='profile'){
  const n=Number(!!u.displayName)+Number(!!p.style)
  content.innerHTML='<article class="passport"><div class="person">'+face()+'<div><h2>Hi, '+name+'</h2>'+email+'</div></div><a class="progress" href="#settings">Complete your travel profile <span>'+n+'/2 &nbsp; ›</span><progress max="2" value="'+n+'"></progress></a></article><article class="choices">'+Object.entries({bookings:'Check upcoming and past journeys',saved:'Revisit your shortlist on this device',support:'Track support tickets and find answers',payments:'Payment guidance and refund requests',settings:'Edit your name and travel preferences'}).map(([k,s])=>'<a href="#'+k+'">'+icon(k)+'<div>'+links[k]+'<p>'+s+'</p></div>›</a>').join('')+'</article>'
  return
 }
 if(page==='settings'){
  content.innerHTML=header+'<article><form id="edit"><label>Full name<input name="display" maxlength="80" required value="'+escape(u.displayName)+'"></label><label>Verified email<input readonly value="'+email+'"></label><label>Favourite travel style<select name="style"><option value="">Choose a style</option>'+['Group Tour','Adventure','Beach','Heritage','Nature & Leisure','International'].map(s=>'<option>'+s+'</option>').join('')+'</select></label><p>Your display name is saved to your sign-in account. Preferences and saved trips stay in this browser.</p><button>Save profile</button></form></article>'
  el('edit').elements.style.value=p.style||''
  return
 }
 if(page==='saved'){content.innerHTML=header+'<p>Saved on this browser</p><div id="cardsSaved">'+(cards(trips.filter(t=>p.saved?.includes(t.key)))||'<article>Use the bookmark on an <a href="#explore">explore card</a> to save a trip.</article>')+'</div>';return}
 if(page==='quote'){content.innerHTML=header+'<article><h3>Need a personalised quote?</h3><p>Choose a package and send an enquiry. Your travel advisor will follow up directly. Quotes are shared outside the portal.</p><a class="button" href="'+site+'#/packages">Browse packages <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a></article>';return}
 if(!state){content.innerHTML=header+'<article>Loading your trips… <a href="'+escape(location.href)+'">Reload</a></article>'+(page==='support'?faq:'');return}
 if(state.warnings?.length)notice.textContent='Some trip data is unavailable. '+state.warnings.join(', ')
 if(page==='support'||page==='payments'){
 const payment=page==='payments'
 content.innerHTML=header+'<article><h3>'+(payment?'Refund requests':'My support tickets')+'</h3>'+(payment?'<p>Your advisor confirms the final fare before payment. Online payment and transaction history are unavailable here.</p>':'')+(tickets.filter(t=>!payment||/refund/i.test(t.issue)).map(t=>'<div class="row ticket"><span>'+escape(t.booking)+' · #'+escape(t.ref)+'<br>'+escape(t.issue)+'</span><b>'+escape(t.status)+'</b></div>').join('')||'<p>No visible requests.</p>')+help+'</article>'+faq
 return
 }
 if(page==='passengers'){content.innerHTML=header+'<article><h3>Travel parties</h3><p>Traveller counts by booking. Individual passenger names are collected separately.</p>'+bookings.map(b=>'<div class="row ticket">'+escape(b.ref)+' · '+escape(b.title)+'<b>'+b.count+' total</b></div>').join('')+'<a href="#bookings">View bookings <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a></article>';return}
 render(page==='book')
 content.insertAdjacentHTML('afterbegin',header)
}
route()
function render(book=false,preferred=""){
  const {departures,bookings,options}=state
  const trip=selected
  const issue=state.warnings?.find(s=>s.startsWith(book?'DEPARTURES_':'BOOKINGS_'))
  if(issue&&!book){content.textContent='Unable to load this section. Refresh to retry.';return}
  if(book){
    const chosen=resolveTrip(trip)
    const available=chosen?departures.filter(d=>resolveTrip(d.title)===chosen && d.price>=1 && (chosen.group||d.date?.slice(0,10)===preferred)):[]
    const group=chosen?.group
    const scheduled=available.length>0
    const picker='<label>Trip and departure<select name="package" required><option value="">Choose a package</option>'+
      trips.map(t=>'<option value="'+t.key+'"'+(chosen===t?' selected':'')+'>'+escape(t.name)+'</option>').join('')+'</select></label>'
    const details='<label>Full name<input name="fullName" autocomplete="name" required maxlength="80" value="'+escape(auth.currentUser.displayName)+'"></label>'+
      '<label>Travellers<input name="count" type="number" min="1" required value="1"></label>'
    const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
    const calendar=chosen&&!group?'<label>Preferred travel date<input type="date" name="preferred" min="'+today+'" value="'+escape(preferred)+'" required></label>':''
    let fields=''
    if(scheduled && state.travelTypes?.length){
      fields='<p>Seats are reserved after confirmation.</p><label>'+(group?'Group departure':'Available departure')+
        '<select required name="id">'+(available.length>1?'<option value="">Choose a departure</option>':'')+
        available.map(d=>'<option value="'+escape(d.id)+'">'+date(d.date)+' · '+Number(d.seats)+' seats left · '+escape(d.currency)+' '+Number(d.price).toLocaleString('en-IN')+' per person</option>').join('')+
        '</select></label><label>Travel type<select required name="travelType"><option value="">Choose a travel type</option>'+
        state.travelTypes.map(t=>'<option value="'+escape(t.value)+'">'+escape(t.label)+'</option>').join('')+
        '</select></label>'+details+'<button>Request booking</button>'
    }else if(chosen){
      fields='<p>'+(group?'Request the next group departure. ':'')+'Our team will email you to confirm dates and fares. This enquiry won’t reserve seats or appear in My Bookings.</p>'+
        details+'<label>Email<input readonly name="email" value="'+escape(auth.currentUser.email)+'"></label>'+
        '<input type="hidden" name="oid" value="00Dbm000014xzRF"><input type="hidden" name="lead_source" value="Web">'+
        '<input type="hidden" name="retURL" value="'+escape(location.origin)+'/#explore/enquiry-sent"><input type="hidden" name="company" value="Individual Traveller">'+
        '<input type="hidden" name="00Nbm00004Eukdx" value="'+escape(chosen.name)+'">'+
        '<input type="hidden" name="last_name"><input type="hidden" name="description"><button>Send booking request</button>'
    }
    const lead=chosen && !(scheduled && state.travelTypes?.length)
    content.innerHTML='<form '+(lead?'id="dateRequest" method="POST" action="https://webto.salesforce.com/servlet/servlet.WebToLead?encoding=UTF-8&amp;orgId=00Dbm000014xzRF"':'')+'><h2>Request a booking</h2>'+picker+calendar+fields+'</form>'
    const calendarNode=content.querySelector('[name=preferred]')
    if(calendarNode)calendarNode.onchange=()=>{
      const matches=departures.some(d=>resolveTrip(d.title)===chosen && d.price>=1 && d.date?.slice(0,10)===calendarNode.value)
      if(!matches&&!scheduled)return
      const previous=calendarNode.form.elements
      const heading=content.firstElementChild
      render(true,calendarNode.value)
      content.prepend(heading)
      for(const key of ['fullName','count'])content.querySelector('[name='+key+']').value=previous[key].value
    }
    const pickerNode=content.querySelector('[name=package]')
    if(pickerNode)pickerNode.onchange=()=>go(pickerNode.value?'book/'+pickerNode.value:'book')
    const select=content.querySelector('[name=id]')
    if(select){
      select.onchange=()=>{content.querySelector('[name=count]').max=available.find(d=>d.id===select.value)?.seats||''}
      select.onchange()
    }
    return
  }
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
  const category=b=>/cancel/i.test(b.status)?'Cancelled':b.date&&b.date<today?'Past':'Upcoming'
  content.innerHTML='<div id="bucket" class="tabs">'+['All','Upcoming','Past','Cancelled'].map(x=>'<button aria-pressed="'+(x===bucket)+'">'+x+'</button>').join('')+'</div><div id="results"></div>'
  el('bucket').onclick=e=>{if(e.target.matches('button')){bucket=e.target.textContent;draw()}}
  el('results').innerHTML=bookings.filter(b=>bucket==='All'||category(b)===bucket).map(b=>'<article class="booking"><img class="cover" alt="" src="'+(trips.find(t=>t.name===b.title)?photo(trips.find(t=>t.name===b.title)):'/hero.jpg')+'"><div class="row"><span>Booking '+escape(b.ref)+'</span><b class="status-'+escape(b.status)+'">'+escape(b.status)+'</b></div><h2>'+escape(b.title)+'</h2>'+date(b.date)+' · '+b.count+' traveller'+(b.count===1?'':'s')+
    b.cases.map(c=>'<div class="row ticket"><span>Case #'+escape(c.ref)+' · '+escape(c.issue)+'</span><b>'+escape(c.status)+'</b></div>').join('')+
    '<details><summary>Get support for this booking</summary><form><input type="hidden" name="id" value="'+escape(b.id)+'"><label>Issue category<select name="issue" required><option value="">Choose a category</option>'+
    options.map(s=>'<option>'+escape(s)+'</option>').join('')+'</select></label><label>How can we help?<textarea name="details" required rows="4" maxlength="4000" placeholder="Leave out passwords and payment details."></textarea></label><button>Create support case</button></form></details></article>').join('')||
    '<article class="empty"><h2>No trips in this view</h2><p><a href="#book">See upcoming departures <svg class="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg></a></p></article>'
}
async function refresh(book,message){
  state=await api('me')
  if(!book){history.replaceState(null,'','/#bookings');bucket='All';route()}else route()
  notice.textContent=[message,notice.textContent].filter(Boolean).join(' ')
}
content.onsubmit=async event=>{
  if(event.target.id==='dateRequest'){
    const f=event.target.elements
    const trip=resolveTrip(f.namedItem('package').value)
    if(!trip||!f.fullName.value.trim()||busy){event.preventDefault();return info('Please check your package and name.')}
    f.last_name.value=f.fullName.value.trim()
    f.description.value='Booking request | '+trip.name+' | '+f.count.value+' travellers | '+(f.preferred?.value||'Next group departure')
    return
  }
  event.preventDefault()
  if(busy)return
  if(event.target.id==='edit'){
    const fields=event.target.elements
    const displayName=fields.display.value.trim(),style=fields.style.value
    if(!displayName)return info('Please enter your name.')
    return attempt(async()=>{
      await updateProfile(auth.currentUser,{displayName})
      if(save({style})){draw();info('Profile updated.')}
    })
  }
  busy=true
  const form=event.target,button=form.querySelector('button')
  button.disabled=true
  const data=Object.fromEntries(new FormData(form))
  delete data.preferred
  delete data.package
  data.key=form.dataset.key ||= crypto.randomUUID()
  if(data.count)data.count=Number(data.count)
  try{
    await api(data.issue?'support':'book',data)
    form.remove()
    history.replaceState(null,'','/#bookings')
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
  ready=true
  if(!user){route();return}
  if(!user.emailVerified){
    try{await sendEmailVerification(user)}
    finally{await signOut(auth);login.hidden=false;password.value='';route()}
    info('Check your inbox for the verification link, then sign in again.')
    return
  }
  password.value=''
  userReady=true
  el('signin').hidden=true
  el('account').hidden=false
  el('avatar').innerHTML=face()+icon('down')
  if(page==='login')history.replaceState(null,'',location.search+'#'+(pending||'explore'))
  if(pendingKey)save({saved:[...new Set([...(prefs().saved||[]),pendingKey])]})
  route()
  try{state=await api('me');if(!['explore','find','settings'].includes(page))draw()}
  catch(e){info(e.message);if(!el('workspace').hidden&&!state&&content.textContent.includes('Loading your trips'))content.innerHTML='<article>Could not load trips. <a href="'+escape(location.href)+'" >Reload</a></article>'}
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
el('logout').onclick=()=>attempt(async()=>{await signOut(auth);state=null;document.body.replaceChildren();location.replace('/')})
attempt(async()=>{await setPersistence(auth,browserSessionPersistence);await auth.authStateReady();await enter(auth.currentUser)})
