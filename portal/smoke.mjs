import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import trips from './public/trips.js'
const source=readFileSync('public/app.js','utf8')
const nodes={},document={getElementById:id=>nodes[id]??={children:[],elements:{style:{},0:{}},querySelector:()=>null,insertAdjacentHTML(){},scrollIntoView(){}},addEventListener(){}}
const window={scrollTo(){}},location={hash:'',search:''},localStorage={getItem(){}}
const auth={currentUser:{displayName:'Test <user>',email:'test@example.com',uid:'user'}}
eval(source.slice(source.indexOf('const el='),source.indexOf('attempt(async()=>{await setPersistence'))+`
assert.equal(el('cards').innerHTML.match(/<article/g).length,10)
ready=true
location.hash='#bookings';route();assert.equal(el('authpanel').hidden,false)
userReady=true
state={departures:[{title:trips[0].name,price:24900}],travelTypes:[{label:'Domestic',value:'Domestic'}],options:['Refund'],bookings:[{title:trips[0].name,ref:'BKG-0015',count:1,cases:[{ref:'123',status:'Working'}]}]}
for(const key of Object.keys(links)){
 location.hash='#'+key;route()
 if(key==='profile')assert.match(content.innerHTML,/&lt;user&gt;/)
 if(key==='bookings')assert.match(el('results').innerHTML,/Working/)
 if(key==='support')assert.match(content.innerHTML,/Working/)
}
location.hash='#book/meghalaya';route();assert.match(content.innerHTML,/24,900/)
location.hash='#book/bali';route();assert.match(content.innerHTML,/No open departures/)
location.hash='#find/goa';route();assert.equal(el('cards').innerHTML.match(/<article/g).length,1)
console.log('Portal routing, profile, search, bookings, tickets and departure checks passed')
`)
