import assert from 'node:assert/strict'
import worker,{handle,identify} from './worker.mjs'
const id='a00000000000001',key=crypto.randomUUID(),env={DATE_FIELD:'Departure_Date__c',SEATS_FIELD:'Available_Seats__c'}
const email='test@example.org', writes=[]
const getTypes=async()=>[{label:'Example',value:'TEST'}]
const db={getTypes,query:async q=>{
 if(q.includes('FROM Contact'))return [{Id:id,Email:email}]
 if(q.includes('FROM Departure__c')) return [{Id:id,Available_Seats__c:3,Travel_Package__r:{Name:'Manali',Base_Price__c:9500,CurrencyIsoCode:'INR'}}]
 if(q.includes('FROM RecordType'))return [{Id:q.match(/DeveloperName='(.*?)'/)[1]}]
 if(q.includes('FROM Case'))return []
 assert(q.includes("Portal_Owner__c = '"))
 return q.includes('a'.repeat(64))?[{Id:id}]:[]
},create:(t,b)=>writes.push([t,b])}
const run=(p,data,user=email)=>handle('/api/'+p,{id,key,travelType:'TEST',...data}, {email:user,ownerKey:(user===email?'a':'b').repeat(64)},env,db)
assert.equal((await worker.fetch(new Request('https://example.org/api/me'),{},{})).status,403)
assert.equal((await worker.fetch(new Request('https://example.org/api/book',{method:'POST'}),{ACCESS_AUD:'a'},{access:{aud:'a',getIdentity:async()=>({email})}})).status,403)
await run('book',{count:2,email:'fake@test.com',Price_Per_Person__c:1,Contact__c:'fake'})
assert.equal(writes[0][1].Portal_Email__c,email)
assert.equal(writes[0][1].Status__c,'Pending')
await assert.rejects(run('book',{count:4}),e=>e===422)
await assert.rejects(run('book',{count:-2}),e=>e===400)
const issue={issue:'Refund Request',details:'Help'}
await assert.rejects(run('support',issue,'other@example.org'),e=>e===404)
assert.equal((await run('me',{},'other@example.org')).bookings.length,0)
assert.equal(writes.length,1)
for(const [category,group] of [['Refund Request','Finance'],['Itinerary Request','Booking'],['Transportation Issue','Travel']]){
 await run('support',{...issue,issue:category})
 assert.equal(writes.at(-1)[1].RecordTypeId,group+'_Support')
 assert.equal(writes.at(-1)[1].Booking__c,id)
}
const tokenReq = new Request('https://example.org/api/me',{headers:{Authorization:'Bearer test.mock.value'}})
const mock=(emailVerified,localId)=>async()=>Response.json({users:[{email,emailVerified,localId}]})
await assert.rejects(identify(tokenReq,mock(false,'1')),e=>e===403)
await assert.rejects(identify(tokenReq,async()=>new Response(null,{status:400})),e=>e===403)
const a=await identify(tokenReq,mock(true,'1')),b=await identify(tokenReq,mock(true,'2'))
assert.notEqual(a.ownerKey,b.ownerKey)
assert.equal(writes[0][1].Portal_Owner__c,'a'.repeat(64))
console.log('Portal checks passed')

const {salesforce}=await import('./worker.mjs')
const original=globalThis.fetch
try{
  const env={SF_HOST:' sample.my.salesforce.com/ ',SF_CLIENT_ID:'test',SF_CLIENT_SECRET:'dummy'}
  const failure=async (settings,reason)=>{
    let response
    try{await salesforce(settings)}catch(e){response=e}
    assert.equal(response.status,503)
    assert.deepEqual(await response.json(),{error:true,reason})
  }
  await failure({},'CONFIG_HOST')
  await failure({...env,SF_HOST:'https://other.example.org'},'HOST_FORMAT')
  await failure({...env,SF_CLIENT_ID:''},'CONFIG_OAUTH')
  globalThis.fetch=async()=>Response.json({error:'invalid_grant',error_description:'sensitive'},{status:400})
  await failure(env,'GRANT')
  globalThis.fetch=async url=>{
    assert.equal(url,'https://sample.my.salesforce.com/services/oauth2/token')
    return Response.json({access_token:'mock'})
  }
  await salesforce(env)
}finally{globalThis.fetch=original}
console.log('Connection checks passed')

try{
  globalThis.fetch=async(url,init)=>{
    if(url.includes('accounts:lookup'))return Response.json({users:[{email,emailVerified:true,localId:'abc'}]})
    if(url.includes('/oauth2/token')){
      assert.equal(new URLSearchParams(init.body).get('grant_type'),'client_credentials')
      return Response.json({access_token:'fake'})
    }
    if(url.endsWith('/describe'))return Response.json({fields:[{name:'Travel_Type__c',createable:true,picklistValues:[{active:true,label:'Example',value:'TEST'},{active:false,value:'OLD'}]}]})
    const q=new URL(url).searchParams.get('q')
    if(q.includes('FROM Case'))return Response.json([{errorCode:'INVALID_FIELD',message:'private'}],{status:400})
    if(q.includes('FROM Departure__c'))return Response.json({records:[{Travel_Package__r:null},{Travel_Package__r:{Name:'Manali'}}]})
    return Response.json({records:[]})
  }
  const r=await worker.fetch(tokenReq,{SF_HOST:'demo.my.salesforce.com',SF_CLIENT_ID:'test',SF_CLIENT_SECRET:'test'})
  const state=await r.json()
  assert.deepEqual(state.travelTypes,await getTypes())
  assert.equal(state.departures.length,1)
  assert.deepEqual(state.warnings,['CASES_INVALID_FIELD','PACKAGE_ACCESS'])
  assert(!JSON.stringify(state).includes('private'))
}finally{globalThis.fetch=original}
console.log('Partial load passed')

try{
  let writes=0, reads=0
  globalThis.fetch=async(url,init)=>{
    if(url.endsWith('/token'))return Response.json({access_token:'fake'})
    if(url.endsWith('/describe')){
      reads++
      return Response.json({createable:true,fields:[]})
    }
    writes++
    assert.equal(init.redirect,'manual')
    assert.equal(init.headers['Sforce-Auto-Assign'],url.endsWith('/Case')?'TRUE':undefined)
    return Response.json(['Enter customer, departure, traveller count, price, and status.','Price_Must_Be_Positive','private@example.org'].map(message=>({errorCode:'FIELD_CUSTOM_VALIDATION_EXCEPTION',message})),{status:400})
  }
  const api=await salesforce({SF_HOST:'mock.my.salesforce.com',SF_CLIENT_ID:'x',SF_CLIENT_SECRET:'x'})
  for(const type of ['Booking__c','Case']){
    try{await api.create(type,{Status__c:'Pending'});assert.fail()}catch(e){
      assert.equal(e.status,400)
      const msg=JSON.stringify(await e.json())
      for(const s of ['Booking_Required_Details','Price_Must_Be_Positive','CHECK_WRITE / Contact__c','CHECK_WRITE / Price_Per_Person__c'])assert(msg.includes(s))
      assert(!msg.includes('private'))
    }
  }
  assert.equal(writes,2)
  assert.equal(reads,4)
}finally{globalThis.fetch=original}
console.log('Multiple errors, schema checks, routing and redaction passed')

assert.equal(writes[0][1].Price_Per_Person__c,9500)
assert.equal(writes[0][1].Contact__c,id)
const submit=(contacts,price=9500)=>handle('/api/book',{id,key,travelType:'TEST',count:1,fullName:'Demo Traveller'},{email,ownerKey:'b'.repeat(64)},env,{getTypes,
 query:async q=>q.includes('FROM Contact')?contacts:[{Id:id,Available_Seats__c:3,Travel_Package__r:{Base_Price__c:price,CurrencyIsoCode:'INR'}}],
 createPair:async(c,b)=>{assert.equal(b.Travel_Type__c,"TEST");assert.equal(c.Email,email);assert.equal(b.Price_Per_Person__c,9500)}
})
assert.equal((await submit([])).ok,true)
await assert.rejects(submit([],0),e=>e.status===503)
await assert.rejects(submit([{},{}]),e=>e.status===503)
try{
 globalThis.fetch=async(url,init)=>{
 if(url.endsWith('/token'))return Response.json({access_token:'mock'})
 const data=JSON.parse(init.body)
 assert(data.allOrNone)
 assert.equal(data.compositeRequest[1].body.Contact__c,'@{customer.id}')
 return Response.json({compositeResponse:[1,2].map(()=>({httpStatusCode:201,body:{success:true}}))})
 }
 const api=await salesforce({SF_HOST:'pair.my.salesforce.com',SF_CLIENT_ID:'test',SF_CLIENT_SECRET:'test'})
 assert((await api.createPair({},{})).success)
}finally{globalThis.fetch=original}
console.log('Contact, composite request, duplicate and price tests passed')

for(const outcome of ['committed','missing','different','unreadable']){
 let attempts=0
 const request=handle('/api/book',{id,key,travelType:'TEST',count:2},{email,ownerKey:'a'.repeat(64)},env,{getTypes,
  query:async q=>{
   if(!q.includes('FROM Booking__c'))return db.query(q)
   assert(q.includes("Portal_Owner__c = '"+'a'.repeat(64)+"'"))
   assert(q.includes("Portal_Request__c = '"+key+"'"))
   if(outcome==='unreadable')throw Error()
   return outcome==='missing'?[]:[{Departure__c:id,Number_of_Travellers__c:outcome==='different'?1:2}]
  },
  create:async()=>{attempts++;throw Response.json({issues:['validation']},{status:400})}
 })
 if(outcome==='committed')assert.equal((await request).recovered,true)
 else await assert.rejects(request,e=>outcome==='different'?e===409:e.status===(outcome==='missing'?400:503))
 assert.equal(attempts,1)
}
console.log('Booking reconciliation checks passed')

assert.equal(writes[0][1].Travel_Type__c,'TEST')
for(const travelType of [undefined,'','OLD'])await assert.rejects(run('book',{count:1,travelType}),e=>e.status===400)
console.log('Travel type checks passed')

for(const allowed of [true,false]){
 const contact='003000000000001'
 await handle('/api/support',{id,key,...issue,ContactId:'003000000000002'},{email,ownerKey:'a'.repeat(64)},env,{
  query:async q=>q.includes('FROM Booking__c')?[{Id:id,Contact__c:contact}]:db.query(q),
  canLinkContact:async()=>allowed,
  create:async(type,body)=>{assert.equal(body.ContactId,allowed?contact:undefined);assert.equal(body.Booking__c,id)}
 })
}
console.log('Case contact mapping passed')
