import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import trips from './public/trips.js'
import {find,photo,collection,hero,peek,days,next} from './public/explore.js'
import {tripView,availability,updateTotal,enquiry,prepareLead,dashboard,personal,help} from './public/views.js'
const user={displayName:'Test <traveller>',email:'test@example.org'}
const state={
 departures:[{id:'d1',title:trips[0].name,price:24900,seats:3,date:'2099-02-15',currency:'INR'}],
 travelTypes:[{label:'Domestic',value:'Domestic'}],warnings:[],options:['Transportation Issue','Refund Request'],
 bookings:[{ref:'BKG-001',title:trips[0].name,count:2,status:'Pending',id:'b1',date:'2099-02-15',cases:[{ref:'00010',issue:'Booking Cancellation',status:'Working'}]}]
}
const ctx={user,state,saved:['bali','meghalaya'],style:'Beach',ready:true}
const list=q=>collection(new URLSearchParams(q),ctx.saved,state,false)
assert.equal(list('').match(/class="card"/g).length,10)
assert.equal(list('style=Group+Tour').match(/class="card"/g).length,3)
assert.match(list('q=Bali&days=1'),/1 trip for/)
assert.match(list('q=Bali&days=2'),/Try a wider search/)
assert.equal(list('available=1').match(/class="card"/g).length,1)
assert.doesNotMatch(list('q=%3Cscript%3E'),/<script>/)
assert.equal(next(3,1),0)
for(let n=0;n<4;n++){
 const s=hero(n)
 for(const [,day] of s.matchAll(/data-stop="(\d+)"/g))assert.match(peek(n,+day),/See this day/)
}
for(const p of Object.keys(personal)){
 const view=dashboard(p,ctx,'All')
 assert.doesNotMatch(view,/<traveller>/)
 if(p==='saved')assert.match(view,/Compare saved trips/)
 if(['bookings','support'].includes(p))assert.match(view,/Working/)
}
assert.match(dashboard('bookings',ctx,'All'),/Transportation Issue/)
assert.match(dashboard('bookings',ctx,'Cancelled'),/No bookings/)
assert.match(help(),/Track a case/)
for(const t of trips){
 for(const value of [t.slug,t.name.replace('—','-'),t.key])assert.equal(find(value),t)
 assert.ok(existsSync('public'+photo(t)))
 assert.ok(t.name.toLowerCase().includes(days(t)))
 assert.equal(tripView(t,1,[]).match(/<details/g).length,t.days.length)
 assert.match(availability(t,{ready:true}),/Sign in to check/)
 if(t===trips[0])assert.match(availability(t,ctx),/Request booking/)
 else assert.doesNotMatch(availability(t,ctx),/Request booking/)
 for(const host of ['raahiroutes.app','www.raahiroutes.app']){
   globalThis.location={origin:'https://'+host}
   const html=enquiry(t,user)
   assert.ok(html.includes(location.origin+'/#thanks'))
   assert.match(html,/webto.salesforce.com/)
 }
 const elements={destination:{value:t.key},fullName:{value:'Test Name'},count:{value:'3'},preferred:{value:'2099-02-15'},notes:{value:'Window seat'},description:{},last_name:{},pkg:{},namedItem:k=>k==='00Nbm00004Eukdx'?elements.pkg:null}
 assert.ok(prepareLead({elements}))
 assert.equal(elements.pkg.value,t.name)
 assert.match(elements.description.value,/3 travellers/)
}
const total={},count={value:2,validity:{valid:true}}
updateTotal({elements:{recordId:{value:'d1'},count},querySelector:()=>total},state)
assert.match(total.textContent,/49,800/)
assert.equal(count.max,3)
console.log('Search, route stops, all itineraries, account panels, leads and fare checks passed')
