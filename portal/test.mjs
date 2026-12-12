import assert from 'node:assert/strict'
import worker,{handle,identify} from './worker.mjs'
const id='a00000000000001',key=crypto.randomUUID(),env={DATE_FIELD:'Departure_Date__c',SEATS_FIELD:'Available_Seats__c'}
const email='test@example.org', writes=[]
const db={query:async q=>{
 if(q.includes('FROM Departure__c')) return [{Id:id,Available_Seats__c:3,Travel_Package__r:{Name:'Manali'}}]
 if(q.includes('FROM RecordType'))return [{Id:q.match(/DeveloperName='(.*?)'/)[1]}]
 if(q.includes('FROM Case'))return []
 assert(q.includes("Portal_Owner__c = '"))
 return q.includes('a'.repeat(64))?[{Id:id}]:[]
},create:(t,b)=>writes.push([t,b])}
const run=(p,data,user=email)=>handle('/api/'+p,{id,key,...data}, {email:user,ownerKey:(user===email?'a':'b').repeat(64)},env,db)
assert.equal((await worker.fetch(new Request('https://example.org/api/me'),{},{})).status,403)
assert.equal((await worker.fetch(new Request('https://example.org/api/book',{method:'POST'}),{ACCESS_AUD:'a'},{access:{aud:'a',getIdentity:async()=>({email})}})).status,403)
await run('book',{count:2,email:'fake@test.com'})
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
