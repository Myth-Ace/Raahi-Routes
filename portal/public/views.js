import trips from './trips.js'
import {icon as i} from './icons.js'
import {esc as e,find,photo,date,today,days,opt,styles,matchesType,departures,money,heart,cards,empty,skeleton,faq} from './explore.js'

export const personal={profile:'My profile',bookings:'My bookings',saved:'Saved trips',support:'Support',settings:'Edit profile'}
export const display=u=>u?.displayName||u?.email?.split('@')[0]||'Traveller'
const counts=n=>n+' traveller'+(n===1?'':'s')
export const avatar=u=>`<span class="avatar">${e(display(u).slice(0,1).toUpperCase())}</span>`
const again=`<button data-reload class="secondary">${i('arrows-clockwise')} Refresh</button>`
const nameInput=user=>`<label>Full name<input autocomplete="name" maxlength="80" required name="fullName" pattern=".*\\S.*" value="${e(user?.displayName)}"></label>`
const countInput=`<label>Travellers<input type="number" required min="1" max="99" name="count" value="1"></label>`
export function tripView(t,day,saved){
 return `<section class="wrap trip">
 <div class="row"><a href="#trips">${i('caret-left')} All trips</a>
 <div class="actions">${heart(t,saved)}<button class="secondary" data-copy>${i('copy')} Copy link</button></div></div>
 <div class="tripHero"><img src="${photo(t)}" alt="${t.city}"><div><small>${t.key==='bali'?'Indonesia':t.key==='dubai'?'UAE':t.region} · ${t.group?'Group tour':t.type}</small>
 <h1>${t.city}</h1><p>${t.tag}</p><strong>${days(t)} · ${t.days.length-1} nights</strong></div></div>
 <div class="split">
 <div class="itinerary"><h2>Day by day</h2><p>Suggested itinerary. Check the final stops and inclusions with your advisor.</p>
 ${t.days.map(([name,text],n)=>`<details id="day${n+1}" ${n+1===(day||1)?'open':''}><summary><span>Day ${n+1}</span> ${name} ${i('caret-down')}</summary><p>${text}</p></details>`).join('')}</div>
 <aside class="box" id="availability"></aside>
 </div></section>`
}
export function availability(t,{user,state,error,ready}){
 const quote=`<a class="btn secondary" href="#enquire/${t.key}">Request a quote ${i('arrow-right')}</a>`
 const login=`<a class="btn" href="#login/${t.key}">Sign in to check dates ${i('arrow-right')}</a>`
 const ds=departures(t,state)
 if(!ready)return skeleton+quote
 if(!user)return `<h2>Plan your trip</h2><p>Sign in to see published dates, base fares and remaining seats. You can also ask for a custom quote without an account.</p>${login}${quote}`
 if(!state&&!error)return skeleton+quote
 if(error||state?.warnings.some(x=>x.startsWith('DEPARTURES'))||ds.length&&!state.travelTypes.length)
 return `<h2>Dates unavailable</h2><p>We could not load booking options. Try again or ask for a quote.</p>${again}${quote}`
 if(!ds.length)return `<h2>Choose your dates</h2><p>There are no open departures listed for ${t.city}. Send your preferred date to the travel team.</p>${quote}${again}`
 return `<h2>Request a booking</h2>
 <form id="book">
 <label>Departure<select name="recordId" required>${ds.map(d=>opt(d.id,date(d.date)+' · '+d.seats+' seats')).join('')}</select></label>
 <div class="pair">${countInput}<label>Travel type<select name="travelType" required>${opt('','Select type')}${state.travelTypes.map(x=>opt(x.value,x.label)).join('')}</select></label></div>
 ${nameInput(user)}<output id="fare" aria-live="polite"></output>
 <p class="fine">The team confirms your final fare. Seats are reserved only after confirmation.</p>
 <button>Request booking ${i('arrow-right')}</button></form>
 <p class="fine">Want a different date?</p>${quote}`
}
export function updateTotal(form,state){
 const d=state.departures.find(x=>x.id===form.elements.recordId.value)
 const count=form.elements.count
 count.max=d.seats
 form.querySelector('output').textContent=count.validity.valid?
 money(d)+' × '+counts(+count.value)+' · Base total '+money(d,+count.value):'Choose between 1 and '+d.seats+' travellers.'
}
export function enquiry(t,user){
 return `<section class="wrap split request"><div><small>Personal trip planning</small><h1>Request a quote</h1>
 <p>Tell us what you have in mind. A travel advisor will follow up by email. This enquiry does not reserve seats or appear in My bookings.</p>
 <img id="preview" src="${photo(t||find('kerala'))}" alt=""></div>
 <form class="box" id="enquiry" method="POST" action="https://webto.salesforce.com/servlet/servlet.WebToLead?encoding=UTF-8&amp;orgId=00Dbm000014xzRF">
 <input type="hidden" name="oid" value="00Dbm000014xzRF"><input type="hidden" name="lead_source" value="Web">
 <input type="hidden" name="retURL" value="${e(location.origin)}/#thanks">
 <input type="hidden" name="company" value="Individual Traveller">
 <input type="hidden" name="00Nbm00004Eukdx"><input type="hidden" name="last_name"><input type="hidden" name="description">
 <label>Destination<select required name="destination">${opt('','Choose a trip')}${trips.map(x=>opt(x.key,x.city+' · '+days(x),t?.key)).join('')}</select></label>
 <div class="pair"><label>Preferred date (optional)<input type="date" min="${today()}" name="preferred"></label>${countInput}</div>
 ${nameInput(user)}
 <label>Email<input name="email" type="email" autocomplete="email" required maxlength="80" value="${e(user?.email)}"></label>
 <label>Phone (optional)<input type="tel" name="phone" autocomplete="tel" maxlength="25" pattern="[+0-9 \\-]{7,25}"></label>
 <label>Preferences (optional)<textarea name="notes" rows="3" maxlength="900" placeholder="Starting city, budget, activities or special requests"></textarea></label>
 <p class="fine">We use these details to reply to your enquiry. <a href="#privacy">Privacy policy</a></p>
 <button>Send enquiry ${i('paper-plane-tilt')}</button></form></section>`
}
export function prepareLead(form){
 const f=form.elements,t=find(f.destination.value)
 if(!t||!f.fullName.value.trim())return false
 f.namedItem('00Nbm00004Eukdx').value=t.name
 f.last_name.value=f.fullName.value.trim()
 f.description.value=['Travel quote | '+t.name,counts(Number(f.count.value)),f.preferred.value||'Dates flexible',f.notes.value.trim()].join('\n')
 return true
}
export function help(){
 return `<section class="wrap"><h1>How can we help?</h1><div class="helpgrid">
 <a href="#bookings" class="box">${i('suitcase-simple')}<h3>Help with a trip</h3><p>Choose a booking to request a change, cancellation or refund.</p>My bookings ${i('arrow-right')}</a>
 <a href="#support" class="box">${i('lifebuoy')}<h3>Track a case</h3><p>Check the status of your support cases under each booking.</p>My support cases ${i('arrow-right')}</a>
 <a href="#enquire" class="box">${i('compass')}<h3>Planning a trip?</h3><p>Ask about dates, pricing and itinerary changes before booking.</p>Request a quote ${i('arrow-right')}</a>
 </div></section>${faq()}`
}
const tickets=b=>b.cases.map(c=>`<div class="ticket row"><div>Case #${e(c.ref)}<br><strong>${e(c.issue)}</strong></div><span class="badge">${e(c.status)}</span></div>`).join('')
function booking(b,options){
 const t=find(b.title)
 return `<article class="box booking"><div class="row"><small>${e(b.ref)}</small><span class="badge">${e(b.status)}</span></div>
 <div class="bookingMain"><img src="${photo(t)}" alt=""><div><h3>${e(b.title)}</h3><p>${date(b.date)} · ${counts(Number(b.count))}</p>
 ${t?`<a href="#trip/${t.key}">View itinerary ${i('arrow-right')}</a>`:''}</div></div>
 ${tickets(b)}
 <details><summary>${i('lifebuoy')} Get support for this booking ${i('caret-down')}</summary>
 <form class="case"><input type="hidden" name="recordId" value="${e(b.id)}">
 <label>Issue category<select required name="issue">${opt('','Choose a category')}${options.map(x=>opt(x,x)).join('')}</select></label>
 <label>How can we help?<textarea required name="details" rows="4" maxlength="4000" placeholder="Leave out passwords and payment details."></textarea></label>
 <button>Create support case</button></form></details></article>`
}
export function dashboard(page,ctx,bucket){
 const {user,state,error,saved,style}=ctx,bs=state?.bookings||[]
 const name=e(display(user))
 const nav=Object.entries(personal).map(([k,title])=>`<a href="#${k}" ${k===page?'aria-current="page"':''}>${title}</a>`).join('')
 const title=`<div class="titlebar row"><h1>${personal[page]}</h1>${['support','bookings'].includes(page)?again:''}</div>`
 function panel(){
   if(page==='settings')return `<form class="box" id="edit">${nameInput(user)}<label>Verified email<input readonly type="email" value="${e(user.email)}"></label><label>Favourite travel style<select name="style">${opt('','Any style')}${styles(style)}</select></label>
   <p>Your name is saved to your login account. Saved trips and travel style stay in this browser.</p><button>Save profile</button></form>`
   if(page==='saved'){
     const list=trips.filter(t=>saved.includes(t.key))
     if(!list.length)return empty('Build your shortlist','Choose the heart on a trip to save it here in this browser.')
     return '<p>Saved in this browser</p>'+(list.length>1?`<details class="box compare"><summary>Compare saved trips ${i('caret-down')}</summary>
       ${list.map(t=>{
         const d=departures(t,state)[0]
         return `<a href="#trip/${t.key}"><strong>${t.city}</strong><span>${days(t)} · ${t.group?'Group':t.type}</span><span>${d?date(d.date)+' · '+money(d)+' per person':'Ask for dates'}</span>${i('arrow-right')}</a>`
       }).join('')}</details>`:'')+cards(list,saved,state)
   }
   if(page==='profile'){
     const rec=trips.filter(t=>matchesType(t,style)).slice(0,2)
     return `<article class="box"><div class="row"><h2>Hi, ${name}</h2><a href="#settings">Edit profile ${i('arrow-right')}</a></div><p>${e(user.email)}</p>
     <div class="stats">${[['bookings',state&&!state.warnings.some(x=>x.startsWith('BOOKINGS'))?bs.length:'View'],['saved',saved.length],['support',state&&!state.warnings.some(x=>/^(CASES|BOOKINGS)/.test(x))?bs.reduce((sum,x)=>sum+x.cases.length,0):'View']].map(([k,n])=>`<a href="#${k}"><strong>${n}</strong>${personal[k]}</a>`).join('')}</div></article>
     <h2 class="rec">${style?e(style)+' picks':'Trips to try'}</h2>${cards(rec,saved,state)}`
   }
   if(error||state?.warnings.some(x=>x.startsWith('BOOKINGS')))return `<div class="box"><p>${e(error||'Unable to load bookings. Use Refresh to try again.')}</p></div>`
   if(!state)return skeleton
   const warning=state.warnings.some(x=>x.startsWith('CASES'))?'<p>Case history is unavailable. Refresh before opening another case.</p>':''
   if(page==='support'){
     const groups=bs.filter(b=>b.cases.length)
     return warning+(groups.length?`<p>For new requests, open <a href="#bookings">My bookings</a> and choose Get support.</p>${groups.map(b=>`<article class="box"><h3>${e(b.title)}</h3>${e(b.ref)}${tickets(b)}</article>`).join('')}`:warning?'':empty('No cases yet','Open a booking and select Get support to create your first case.','#bookings','My bookings'))
   }
   const visible=bs.filter(b=>bucket==='All'||bucket===(/cancel/i.test(b.status)?'Cancelled':b.date&&b.date<today()?'Past':'Upcoming'))
   return warning+`<div class="tabs">${['All','Upcoming','Past','Cancelled'].map(v=>`<button data-bucket="${v}" aria-pressed="${v===bucket}">${v}</button>`).join('')}</div>`+
   (visible.map(b=>booking(b,state.options)).join('')||empty('No bookings in this view','Quote enquiries are handled by email. Requests for scheduled departures appear here.'))
 }
 return `<div class="wrap account"><aside><div class="row">${avatar(user)}${name}</div><nav aria-label="My account">${nav}</nav><button data-logout class="text">${i('sign-out')} Log out</button></aside><section>${title}${panel()}</section></div>`
}
export function policy(page){
 return `<section class="wrap legal"><a href="#explore">${i('caret-left')} Explore</a>
 ${page==='terms'?`<h1>Booking terms</h1>
 <h3>Enquiries and confirmation</h3><p>An enquiry asks for a quote. A booking request is pending until confirmed by the travel team. Neither guarantees availability. No payment is collected on this website.</p>
 <h3>Prices and itinerary</h3><p>The displayed base fare is per person. Check your written quote for the final amount, transport, accommodation, taxes, activities and any exclusions before accepting. The daily plans are suggestions. The Kashmir cover is an illustration and the dotted lines show selected stops, not navigation directions.</p>
 <h3>Changes and refunds</h3><p>Check the terms supplied with your quote before confirming. Open a support case from My bookings for a change, cancellation or refund. Creating a case requests a review.</p>`:
 `<h1>Privacy policy</h1><h3>Account and travel details</h3><p>We use Firebase Authentication to sign you in. Your session stays in this browser tab. Your saved trips and favourite style are stored locally in this browser and can be removed here or by clearing site data.</p>
 <h3>Enquiries, bookings and support</h3><p>Raahi Routes uses Salesforce to manage your name, email, optional phone, trip preferences, booking and case information. Enquiries go directly to Salesforce. Our portal uses Cloudflare to process account requests. The travel team uses your details to provide quotes and follow up on requests, including email notifications.</p>
 <h3>Your choices</h3><p>For questions or to request access, correction or deletion, contact us by email.</p>`}
 <a href="mailto:raahiroutes.myth@gmail.com">raahiroutes.myth@gmail.com</a></section>`
}
