import trips from './trips.js'
import {icon as i} from './icons.js'

export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'')
export const find=s=>trips.find(t=>[t.key,t.slug,t.name].some(v=>norm(v)===norm(s)))
export const date=s=>s?new Date(s.slice(0,10)+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Date pending'
export const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
export const photo=t=>'/photos/'+(t?.key||'dal')+'.webp'
export const days=t=>t.days.length+' days'
export const opt=(value,label,selected)=>`<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(label)}</option>`
export const types=['Group Tour','Adventure','Beach','Heritage','Nature & Leisure','International']
export const styles=chosen=>types.map(v=>opt(v,v==='Group Tour'?'Group tours':v,chosen)).join('')
export const matchesType=(t,v)=>!v||t.type===v||v==='Group Tour'&&t.group
export const departures=(t,state)=>state?.departures.filter(d=>find(d.title)===t&&d.seats>0&&d.price>0&&d.date>=today()).sort((a,b)=>a.date.localeCompare(b.date))||[]
export function money(d,n=1){
 return new Intl.NumberFormat('en-IN',{style:'currency',currency:d.currency||'INR',maximumFractionDigits:0}).format(d.price*n)
}
export function heart(t,saved){
 return `<button class="circle heart" aria-label="Save ${t.city}" data-save="${t.key}" aria-pressed="${saved.includes(t.key)}">${i(saved.includes(t.key)?'heart-fill':'heart')}</button>`
}
export const empty=(title,msg,url='#trips',cta='Browse trips')=>`<article class="empty"><h2>${title}</h2><p>${msg}</p><a class="btn" href="${url}">${cta} ${i('arrow-right')}</a></article>`
export const skeleton=`<div class="skeleton" role="status" aria-label="Loading your trips"><span></span><span></span><span></span></div>`
const slides=[
 ['kashmir','India','Glide across Dal Lake at sunset and ride the gondola above the pines of Gulmarg.',[['Dal Lake',1],['Gulmarg',3],['Sonamarg',5]]],
 ['bali','Indonesia','Explore the terraces of Ubud, the temples of Lake Bratan and the cliffs of Nusa Penida.',[['Ubud',2],['Lake Bratan',3],['Nusa Penida',4]]],
 ['ladakh','India','Ride from Leh across high passes to the dunes of Nubra and the shores of Pangong.',[['Leh',1],['Nubra',4],['Pangong',5]]],
 ['kerala','India','Walk the tea gardens of Munnar and spend a night on the backwaters of Alleppey.',[['Munnar',2],['Thekkady',3],['Alleppey',4]]]
]
export function hero(index){
 const [key,place,copy,stops]=slides[index], t=find(key)
 return `<img class="vista" alt="${['An illustrated shikara on Dal Lake at sunrise','Lakeside temple at dusk in Bali','A motorcyclist on a mountain road in Ladakh','A houseboat in the Kerala backwaters'][index]}" fetchpriority="high" src="${index?photo(t):'/photos/dal.webp'}">
 <div class="wrap stage">
 <div class="intro" aria-live="polite">
 <div class="meta">${i('map-pin')} ${place} <span></span> ${days(t)} · ${t.days.length-1} nights</div>
 <h1 class="heading-1">${t.city}</h1><p>${copy}</p>
 <a class="btn gold" href="#trip/${key}">View itinerary ${i('arrow-up-right')}</a></div>
 <div class="trail" aria-label="Itinerary stops">
 <svg class="thread" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true"><path d="M28 164 C15 95 185 167 185 70 S325 135 373 25" fill="none" stroke="white" stroke-width="1.6" stroke-dasharray="4 6" stroke-linecap="round"/></svg>
 ${stops.map(([name,day],n)=>`<button class="point p${n}" data-stop="${day}" aria-expanded="false" aria-controls="peek"><span class="dot"></span><span>${name}</span></button>`).join('')}
 <aside id="peek" hidden></aside></div>
 </div>`
}
export const controls=idx=>`<div class="counter"><span>0${idx+1}</span><div class="meter"><span style="transform:scaleX(${(idx+1)/slides.length})"></span></div>0${slides.length}</div>
 <button class="circle" data-step="-1" aria-label="Previous destination">${i('caret-left')}</button>
 <button class="circle" data-step="1" aria-label="Next destination">${i('caret-right')}</button>`
export const next=(idx,dir)=>(idx+dir+slides.length)%slides.length
export function peek(index,day){
 const t=find(slides[index][0]),[name,body]=t.days[day-1]
 return `<button class="circle" data-dismiss aria-label="Close stop">${i('x')}</button><small>Day ${day}</small><h3>${name}</h3><p>${body}</p><a href="#trip/${t.key}/${day}">See this day ${i('arrow-right')}</a>`
}
export function searchBar(params){
 const duration=params.get('days')
 return `<form id="search" class="wrap">
 <label>${i('map-pin')}<span>Destination<input type="search" name="q" value="${esc(params.get('q'))}" maxlength="80" placeholder="Where to?" list="places" autocomplete="off"></span>
 <datalist id="places">${trips.map(t=>opt(t.city,t.city)).join('')}</datalist></label>
 <label>${i('compass')}<span>Travel style<select name="style">${opt('','All styles')}${styles(params.get('style'))}</select></span>${i('caret-down')}</label>
 <label>${i('calendar-blank')}<span>Duration<select name="days">${opt('','Any length')}${['3 to 4 days','5 to 6 days','7 days or more'].map((v,n)=>opt(String(n),v,duration)).join('')}</select></span>${i('caret-down')}</label>
 <button>${i('magnifying-glass')} Find trips</button></form>`
}
export function cards(items,saved,state){
 return `<div class="cards">${items.map(t=>{
 const d=departures(t,state)[0]
 return `<article class="card"><a href="#trip/${t.key}">
 <div class="art"><img loading="lazy" alt="${t.city}" src="${photo(t)}"><span>${i('clock')} ${days(t)}</span></div>
 <div class="row"><h3>${t.city}</h3>${i('arrow-up-right')}</div>
 <p>${t.tag}</p><div class="fine">${t.group?'Group tour':t.type} ${d?' · '+date(d.date)+' · '+money(d)+'/person':''}</div>
 </a>${heart(t,saved)}</article>`
 }).join('')}</div>`
}
export function collection(params,saved,state,home){
 const region=params.get('region')||'',style=params.get('style'),duration=params.get('days'),q=params.get('q')||''
 let items=['meghalaya','bali','ladakh','rajasthan','kerala','dubai','kashmir','goa','manali','rishikesh'].map(find).filter(t=>{
 const words=JSON.stringify([t.city,t.name,t.tag,t.type,t.region,t.days,t.group?'group':'',t.key==='bali'?'Indonesia':t.key==='dubai'?'UAE':'']).toLowerCase()
 return (!state||!params.has('available')||departures(t,state).length)&&(!region||region===t.region)&&matchesType(t,style)&&(!duration||Number(duration)===Math.floor((t.days.length-3)/2))&&q.toLowerCase().trim().split(/\s+/).every(w=>words.includes(w.replace(/^beaches$/,'beach')))
 })
 return `<section class="wrap collection" id="routes">
 <div class="row titlebar"><h2>${home?'Explore trips':items.length+' trip'+(items.length===1?'':'s')+(q?' for “'+esc(q)+'”':'')}</h2>
 <div class="tabs">${!home&&state&&!state.warnings.some(x=>x.startsWith('DEPARTURES'))?`<button data-available aria-pressed="${params.has('available')}">Open dates</button>`:''}${['','India','International'].map(v=>`<button data-region="${v}" aria-pressed="${region===v}">${v||'All trips'}</button>`).join('')}</div></div>
 ${!home&&(q||region||style||duration||params.has('available'))?'<a class="clear" href="#trips">Clear filters '+i('x')+'</a>':''}
 ${items.length?cards(home?items.slice(0,4):items,saved,state):empty('Try a wider search','Change the duration or search for a destination such as Bali.','#trips','Clear filters')}
 ${home?`<div class="center"><a class="btn secondary" href="#trips">View all ${items.length} trips ${i('arrow-right')}</a></div>`:''}
 ${!home?`<aside class="tail row"><div><h3>Need a different date?</h3><p>Tell the team where and when you want to go.</p></div><a class="btn" href="#enquire">Request a quote ${i('arrow-right')}</a></aside>`:''}
 </section>`
}
const questions=[
 ['Can I change the itinerary?','Yes. Choose a trip, then use Request a quote to share preferred dates, places and activities. The team will reply by email.'],
 ['How can I see fares and seats?','Sign in and open an itinerary. Published departures show the date, available seats and base fare per person. For other dates, request a quote.'],
 ['Does an enquiry reserve a seat?','No. An enquiry goes to a travel advisor. Only a booking request against a listed departure appears in My bookings. Seats are reserved on confirmation.'],
 ['Where can I find my booking?','Sign in with the account you used to book and open My bookings. You can filter upcoming, past and cancelled trips.'],
 ['Can I change or cancel a booking?','In My bookings, open Get support on the trip and choose Trip Rescheduling or Booking Cancellation. Check the terms in your quote. Opening a case does not change your booking automatically.'],
 ['How do I track a refund?','Open Get support on your booking and choose Refund Request. Track the case number in Support. Your travel advisor will confirm the amount and timing.'],
 ['Where are my saved trips?','Open the heart in the main menu in the same browser. Saved trips and preferences are stored on this device.']
]
export const faq=()=>`<section class="questions wrap"><h2>Before you go</h2><div>${questions.map(([q,a])=>`<details><summary>${q} ${i('plus')}</summary><p>${a}</p></details>`).join('')}</div></section>`
export function story(){
 const line=s=>s.split(' ').map(w=>`<span>${w}</span>`).join(' ')
 return `<section class="story reveal"><div class="wrap">
 <h2>${line('Know the route.')}<br>${line('Pick your own pace.')}</h2>
 <div class="steps">${[['map-trifold','Trace each day','See the stops and activities across all ten itineraries before you sign in.'],['calendar-blank','Choose your dates','Check published departures or ask for a quote that fits your schedule.'],['suitcase-simple','Follow your trip','Track your booking and ask for help from the same account.']].map(([ico,n,p])=>`<article>${i(ico)}<h3>${n}</h3><p>${p}</p></article>`).join('')}</div>
 </div></section>
 <div class="reveal">${faq()}</div><section class="wrap closing reveal"><img src="/photos/kerala.webp" loading="lazy" alt="Houseboat near palms in Kerala"><div><h2>Start on the water</h2><p>Spend five days in Kerala, from Munnar to Alleppey.</p><a class="btn gold" href="#trip/kerala">View itinerary ${i('arrow-up-right')}</a></div></section>`
}
