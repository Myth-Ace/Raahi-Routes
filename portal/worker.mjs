import {config} from './public/config.mjs'
export async function identify(req,request=fetch){
  const token=req.headers.get('Authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1]
  check(token && token.length<10000,403)
  const res=await request('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+config.apiKey,{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})
  })
  check(res.ok,403)
  const user=(await res.json()).users?.[0]
  check(user?.emailVerified===true && !user.disabled && user.localId && user.email?.length<=80,403)
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(config.projectId+':'+user.localId))
  return {email:user.email,ownerKey:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
}
const categories = {
  Booking_Support: ['Booking Cancellation','Trip Rescheduling','Itinerary Request','Travel Document Issue','General Enquiry','Other'],
  Finance_Support: ['Refund Request','Payment Issue'],
  Travel_Support: ['Accommodation Issue','Transportation Issue','Service Complaint']
}
const check = (ok,status=400) => { if (!ok) throw status }
const validId = v => typeof v==='string' && /^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$/.test(v)
const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
let cached
function unavailable(reason){throw reply({error:true,reason},503)}
export async function salesforce(env) {
  const raw=(env.SF_HOST||'').trim().replace(/\/+$/,'')
  if(!raw) unavailable('CONFIG_HOST')
  const host=raw.includes('://')?raw:'https://'+raw
  if(!(/^https:\/\/[a-z0-9.-]+\.my\.salesforce\.com$/i.test(host))) unavailable('HOST_FORMAT')
  const id=env.SF_CLIENT_ID?.trim(),secret=env.SF_CLIENT_SECRET?.trim()
  if(!id || !secret) unavailable('CONFIG_OAUTH')
  if (!cached || cached.host!==host || cached.until<Date.now()) {
    const res=await fetch(host+'/services/oauth2/token',{method:'POST',redirect:'error',body:new URLSearchParams({
      grant_type:'client_credentials',client_id:id,client_secret:secret
    })}).catch(()=>unavailable('HOST_CONNECTION'))
    const result=await res.json().catch(()=>({}))
    if(!res.ok || !result.access_token){
      const reason=new Map([['invalid_client','CLIENT'],['invalid_client_id','CLIENT'],['invalid_grant','GRANT'],['unsupported_grant_type','FLOW']])
      unavailable(reason.get(result.error)||'OAUTH')
    }
    cached={host,token:result.access_token,until:Date.now()+300000}
  }
  async function call(path,body) {
    const result=await fetch(host+'/services/data/v64.0/'+path,{
      method:body?'POST':'GET',redirect:'error',
      headers:{Authorization:'Bearer '+cached.token,'Content-Type':'application/json','Sforce-Auto-Assign':'TRUE'},
      body:body?JSON.stringify(body):undefined
    })
    if(result.status===401) cached=null
    if(!result.ok){
      const code=(await result.json())?.[0]?.errorCode
      console.warn('Salesforce request failed',result.status,code)
      throw code==='DUPLICATE_VALUE'?409:502
    }
    return result.json()
  }
  return {query: async q=>(await call('query?q='+encodeURIComponent(q))).records,create:(type,data)=>call('sobjects/'+type,data)}
}
export async function handle(path,data,{email,ownerKey},env,{query,create}){
  const date=env.DATE_FIELD,seats=env.SEATS_FIELD
  check([date,seats].every(k=>/^[A-Za-z][A-Za-z0-9_]*__c$/.test(k)),503)
  check(/^[a-f0-9]{64}$/.test(ownerKey),403)
  const owner="Portal_Owner__c = '"+ownerKey+"'"
  const departures='SELECT Id,Travel_Package__r.Name,'+date+','+seats+' FROM Departure__c WHERE Portal_Open__c = TRUE AND Travel_Package__c != NULL AND '+date+' >= TODAY AND '+seats+' > 0'
  if(path==='/api/me'){
    const [ds,bs,cs]=await Promise.all([
      query(departures+' ORDER BY '+date+' LIMIT 300'),
      query('SELECT Id,Name,Status__c,Number_of_Travellers__c,Departure__r.Travel_Package__r.Name,Departure__r.'+date+' FROM Booking__c WHERE '+owner+' ORDER BY CreatedDate DESC LIMIT 200'),
      query('SELECT Booking__c,CaseNumber,Status,Issue_Category__c FROM Case WHERE Booking__r.'+owner+' AND Portal_Request__c != NULL ORDER BY CreatedDate DESC LIMIT 500')
    ])
    return {email,options:Object.values(categories).flat(),
      departures:ds.map(d=>({id:d.Id,title:d.Travel_Package__r.Name,date:d[date],seats:d[seats]})),
      bookings:bs.map(b=>({id:b.Id,ref:b.Name,status:b.Status__c,count:b.Number_of_Travellers__c,
        title:b.Departure__r?.Travel_Package__r?.Name||'Trip',date:b.Departure__r?.[date],
        cases:cs.filter(c=>c.Booking__c===b.Id).map(c=>({ref:c.CaseNumber,status:c.Status,issue:c.Issue_Category__c}))}))}
  }
  check(validId(data.id) && typeof data.key==='string' && /^[0-9a-f-]{36}$/.test(data.key))
  if(path==='/api/book'){
    check(Number.isInteger(data.count) && data.count>0)
    const [d]=await query(departures+" AND Id = '"+data.id+"' LIMIT 1")
    check(d && data.count<=d[seats],422)
    await create('Booking__c',{Departure__c:d.Id,Number_of_Travellers__c:data.count,Status__c:'Pending',
      Portal_Owner__c:ownerKey,Portal_Email__c:email,Portal_Request__c:data.key})
    return {ok:true}
  }
  check(path==='/api/support')
  const group=Object.keys(categories).find(k=>categories[k].includes(data.issue))
  check(group && typeof data.details==='string' && data.details.trim() && data.details.length<=4000)
  const [booking]=await query("SELECT Id FROM Booking__c WHERE "+owner+" AND Id = '"+data.id+"' LIMIT 1")
  check(booking,404)
  const [type]=await query("SELECT Id FROM RecordType WHERE SobjectType='Case' AND IsActive=TRUE AND DeveloperName='"+group+"' LIMIT 1")
  check(type,503)
  await create('Case',{Booking__c:booking.Id,RecordTypeId:type.Id,Origin:'Web',Status:'New',SuppliedEmail:email,
    Subject:data.issue+' — traveller portal',Issue_Category__c:data.issue,Description:data.details.trim(),Portal_Request__c:data.key})
  return {ok:true}
}
export default {
  async fetch(req,env,ctx){
    try{
      const url=new URL(req.url)
      if(!url.pathname.startsWith('/api/')){
        const asset=await env.ASSETS.fetch(req)
        const res=new Response(asset.body,asset)
        res.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.gstatic.com https://apis.google.com; connect-src 'self' https://*.googleapis.com https://raahi-routes-travel-8a594.firebaseapp.com; frame-src https://raahi-routes-travel-8a594.firebaseapp.com https://accounts.google.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        res.headers.set('Cache-Control','private, no-store')
        return res
      }
      const read=url.pathname==='/api/me'
      check(read?req.method==='GET':req.method==='POST' && req.headers.get('Origin')===url.origin &&
        req.headers.get('Content-Type')==='application/json',403)
      const account=await identify(req)
      const raw=read?'{}':await req.text()
      check(raw.length<=10000)
      let body
      try{body=JSON.parse(raw)}catch{throw 400}
      check(body && typeof body==='object')
      return reply(await handle(url.pathname,body,account,env,await salesforce(env)))
    }catch(e){if(e instanceof Response)return e;return reply({error:true},Number.isInteger(e)?e:503)}
  }
}
