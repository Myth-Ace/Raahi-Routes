import assert from 'node:assert/strict'
import worker,{handle} from './worker.mjs'
const id='a00000000000001',key=crypto.randomUUID(),env={DATE_FIELD:'Departure_Date__c',SEATS_FIELD:'Available_Seats__c'}
const email='test@example.org', writes=[]
const db={query:async q=>{
 if(q.includes('FROM Departure__c')) return [{Id:id,Available_Seats__c:3,Travel_Package__r:{Name:'Manali'}}]
 if(q.includes('FROM RecordType'))return [{Id:q.match(/DeveloperName='(.*?)'/)[1]}]
 if(q.includes('FROM Case'))return []
 assert(q.includes("Portal_Email__c = 'test@example.org'")||q.includes("Portal_Email__c = 'other@example.org'"))
 return q.includes("'test@example.org'")?[{Id:id}]:[]
},create:(t,b)=>writes.push([t,b])}
const run=(p,data,user=email)=>handle('/api/'+p,{id,key,...data},user,env,db)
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
console.log('Portal checks passed')
