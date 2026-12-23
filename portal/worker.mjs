import {config} from './public/config.mjs'
export async function identify(req,request=(...args)=>globalThis.fetch(...args)){
  const token=req.headers.get('Authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1]
  check(token && token.length<10000,403)
  let res
  try { res=await request('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+config.apiKey,{
    method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})
  }) } catch { unavailable('IDENTITY_CONNECTION') }
  if(res.status>=300 && res.status<400) unavailable('IDENTITY_REDIRECT')
  if(res.status===429 || res.status>=500) unavailable('IDENTITY_UPSTREAM')
  check(res.ok,403)
  let user
  try { user=(await res.json())?.users?.[0] } catch { unavailable('IDENTITY_FORMAT') }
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
    const res=await globalThis.fetch(host+'/services/oauth2/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({
      grant_type:'client_credentials',client_id:id,client_secret:secret
    }).toString()}).catch(()=>unavailable('HOST_CONNECTION'))
    if(res.status>=300 && res.status<400) unavailable('HOST_REDIRECT')
    const result=await res.json().catch(()=>({}))
    if(!res.ok || !result.access_token){
      const reason=new Map([['invalid_client','CLIENT'],['invalid_client_id','CLIENT'],['invalid_grant','GRANT'],['unsupported_grant_type','FLOW']])
      unavailable(reason.get(result.error)||'OAUTH')
    }
    cached={host,token:result.access_token,until:Date.now()+300000}
  }
  async function call(path,body) {
    const token=cached?.token
    if(!token)unavailable("SESSION")
    const result=await globalThis.fetch(host+'/services/data/v64.0/'+path,{
      method:body?'POST':'GET',redirect:'manual',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(path==='sobjects/Case'?{'Sforce-Auto-Assign':'TRUE'}:{})},
      body:body?JSON.stringify(body):undefined
    }).catch(()=>unavailable('API_CONNECTION'))
    if(result.status>=300 && result.status<400) unavailable('API_REDIRECT')
    if(result.status===401) cached=null
    let failed,composite
    if(result.ok && path==='composite'){
      composite=await result.json().catch(()=>null)
      const rows=composite?.compositeResponse
      if(!Array.isArray(rows)||rows.length!==2)unavailable('COMPOSITE_RESPONSE')
      failed=rows.find(r=>r.httpStatusCode>=400 && r.body?.[0]?.errorCode!=='PROCESSING_HALTED')
      if(!failed && rows.every(r=>r.httpStatusCode===201 && r.body?.success))return rows[1].body
      if(!failed)unavailable('COMPOSITE_RESULT')
      body=body.compositeRequest.find(r=>r.referenceId===failed.referenceId)?.body
      path=failed.referenceId==='customer'?'sobjects/Contact':'sobjects/Booking__c'
    }
    if(!result.ok || failed){
      const errors=failed?failed.body:await result.json().catch(()=>[])
      const problem=Array.isArray(errors)?errors[0]:errors
      const code=problem?.errorCode
      if(body && (failed || result.status===400) && code!=='DUPLICATE_VALUE'){
        const problems=Array.isArray(errors)?errors:[errors]
        const issues=new Set()
        const object=path.slice('sobjects/'.length)
        const known=[...Object.keys(body),'Contact__c','Opportunity__c','Price_Per_Person__c','Travel_Type__c','Registration_ID__c','Travel_Package__c','CurrencyIsoCode']
        for(const p of problems){
          const name=/^[A-Z][A-Z0-9_]{1,75}$/.test(p?.errorCode||'')?p.errorCode:'HTTP_400'
          const message=String(p?.message||'')
          const fields=known.filter(k=>p?.fields?.includes?.(k)||message.split(/[^a-zA-Z0-9_]+/).includes(k))
          const rule=[
            [/enter customer, departure, traveller count, price, and status/i,'Booking_Required_Details'],
            [/price_must_be_positive/i,'Price_Must_Be_Positive'],
            [/amount paid cannot be negative/i,'Amount_Paid_Must_Be_Valid'],
            [/enter a cancellation reason/i,'Cancellation_Reason_Required'],
            [/discount must be in range/i,'Discount_Must_Be_In_Range'],
            [/does not have enough available seats/i,'Prevent_Departure_Overbooking'],
            [/traveller must be positive/i,'Travellers_Must_Be_Positive']
          ].find(([pattern])=>pattern.test(message))?.[1]
          issues.add([object,rule||name,...fields].join(' / '))
        }
        // Only read schema after a rejected write. Never replay a write.
        await Promise.all(['Booking__c','Case'].map(async type=>{
          try{
            const meta=await call('sobjects/'+type+'/describe')
            if(!Array.isArray(meta.fields))throw Error()
            if(!meta.createable)issues.add(type+' / CREATE_ACCESS')
            const expected=type==='Booking__c'?['Travel_Type__c','Contact__c','Price_Per_Person__c','Departure__c','Number_of_Travellers__c','Status__c','Portal_Owner__c','Portal_Email__c','Portal_Request__c']:['Booking__c','RecordTypeId','Origin','Status','SuppliedEmail','Subject','Issue_Category__c','Description','Portal_Request__c']
            const names=new Map(meta.fields.map(f=>[f.name,f]))
            for(const k of expected){
              const f=names.get(k)
              if(!f?.createable)issues.add(type+' / CHECK_WRITE / '+k)
              const v=type===object?body[k]:({Status__c:'Pending',Status:'New',Origin:'Web'})[k]
              if(v && f?.restrictedPicklist && f.picklistValues?.length && !f.picklistValues.some(x=>x.active&&x.value===v))issues.add(type+' / PICKLIST / '+k)
              if(typeof v==='string' && f?.length>0 && v.length>f.length)issues.add(type+' / LENGTH / '+k)
            }
            for(const f of meta.fields)if(f.createable && !f.nillable && !f.defaultedOnCreate && !f.autoNumber && !expected.includes(f.name))issues.add(type+' / REQUIRED / '+(known.includes(f.name)?f.name:'OTHER_FIELD'))
            if(type==='Case' && meta.recordTypeInfos)for(const group of Object.keys(categories)){
              if(!meta.recordTypeInfos.some(r=>r.available && (r.developerName===group||r.name===group.replaceAll('_',' '))))issues.add('Case / CHECK_RECORD_TYPE / '+group)
            }
          }catch{issues.add(type+' / SCHEMA_UNAVAILABLE')}
        }))
        throw reply({error:true,issues:[...issues],reason:'REQUEST_REJECTED'},400)
      }
      console.warn('Salesforce request failed',result.status,code)
      if(code==='DUPLICATE_VALUE')throw 409
      if(['INVALID_FIELD','INVALID_TYPE','INSUFFICIENT_ACCESS_OR_READONLY','INVALID_SESSION_ID','API_DISABLED_FOR_ORG','REQUEST_LIMIT_EXCEEDED','MALFORMED_QUERY','REQUIRED_FIELD_MISSING','CANNOT_EXECUTE_FLOW_TRIGGER'].includes(code)) unavailable(code)
      unavailable('HTTP_'+result.status)
    }
    return result.json().catch(()=>unavailable('API_FORMAT'))
  }
  return {query: async q=>(await call('query?q='+encodeURIComponent(q))).records,create:(type,data)=>call('sobjects/'+type,data),
    caseChoices:async id=>{
      const meta=await call('ui-api/object-info/Case/picklist-values/'+id+'/Issue_Category__c')
      return meta.values
    },
    canLinkContact:async()=> (await call("sobjects/Case/describe")).fields.some(f=>f.name==="ContactId" && f.createable),
    getTypes:async()=>{
      const meta=await call('sobjects/Booking__c/describe')
      const field=meta.fields.find(f=>f.name==='Travel_Type__c')
      if(!field?.createable)unavailable('TRAVEL_TYPE_ACCESS')
      const choices=field.picklistValues.filter(p=>p.active && p.value).map(({label,value})=>({label,value}))
      if(!choices.length)unavailable('TRAVEL_TYPE_EMPTY')
      return choices
    },
    createPair:(customer,booking)=>call('composite',{allOrNone:true,compositeRequest:[
      {method:'POST',url:'/services/data/v64.0/sobjects/Contact',referenceId:'customer',body:customer},
      {method:'POST',url:'/services/data/v64.0/sobjects/Booking__c',referenceId:'booking',body:{...booking,Contact__c:'@{customer.id}'}}
    ]})}
}
export async function handle(path,data,{email,ownerKey},env,{query,create,createPair,getTypes,canLinkContact,caseChoices}){
  const date=env.DATE_FIELD?.trim()||'Start_Date__c',seats=env.SEATS_FIELD?.trim()||'Available_Seats__c'
  if(![date,seats].every(k=>/^[A-Za-z][A-Za-z0-9_]*__c$/.test(k)))unavailable('FIELD_CONFIG')
  check(/^[a-f0-9]{64}$/.test(ownerKey),403)
  const owner="Portal_Owner__c = '"+ownerKey+"'"
  const departures='SELECT Id,Travel_Package__r.Name,Travel_Package__r.Base_Price__c,Travel_Package__r.CurrencyIsoCode,'+date+','+seats+' FROM Departure__c WHERE Portal_Open__c = TRUE AND Travel_Package__c != NULL AND '+date+' >= TODAY AND '+seats+' > 0'
  if(path==='/api/me'){
    const warnings=[]
    const results=await Promise.allSettled([
      query(departures+' ORDER BY '+date+' LIMIT 300'),
      query('SELECT Id,Name,Status__c,Number_of_Travellers__c,Departure__r.Travel_Package__r.Name,Departure__r.'+date+' FROM Booking__c WHERE '+owner+' ORDER BY CreatedDate DESC LIMIT 200'),
      query('SELECT Booking__c,Portal_Request__c,CaseNumber,Status,Issue_Category__c FROM Case WHERE Booking__r.'+owner+' AND Portal_Request__c != NULL ORDER BY CreatedDate DESC LIMIT 500')
    ])
    const [ds,bs,cs]=await Promise.all(results.map(async (result,i)=>{
      if(result.status==='fulfilled'&&Array.isArray(result.value))return result.value
      const e=result.reason
      const code=e instanceof Response?(await e.json()).reason:'QUERY'
      warnings.push(['DEPARTURES','BOOKINGS','CASES'][i]+'_'+code)
      return []
    }))
    if(ds.some(d=>!d.Travel_Package__r?.Name))warnings.push('PACKAGE_ACCESS')
    const travelTypes=await getTypes().catch(async e=>{
      warnings.push(e instanceof Response?(await e.json()).reason:'TRAVEL_TYPE_LOOKUP')
      return []
    })
    return {email,warnings,travelTypes,options:Object.values(categories).flat(),
      departures:ds.filter(d=>d.Travel_Package__r?.Name).map(d=>({id:d.Id,title:d.Travel_Package__r.Name,price:d.Travel_Package__r.Base_Price__c,currency:d.Travel_Package__r.CurrencyIsoCode,date:d[date],seats:d[seats]})),
      bookings:bs.map(b=>({id:b.Id,ref:b.Name,status:b.Status__c,count:b.Number_of_Travellers__c,
        title:b.Departure__r?.Travel_Package__r?.Name||'Trip',date:b.Departure__r?.[date],
        cases:cs.filter(c=>c.Booking__c===b.Id).map(c=>({requestKey:c.Portal_Request__c,ref:c.CaseNumber,status:c.Status,issue:c.Issue_Category__c}))}))}
  }
  check(validId(data.id) && typeof data.key==='string' && /^[0-9a-f-]{36}$/.test(data.key))
  if(path==='/api/book'){
    check(Number.isInteger(data.count) && data.count>0)
    const [d]=await query(departures+" AND Id = '"+data.id+"' LIMIT 1")
    check(d && data.count<=d[seats],422)
    const price=d.Travel_Package__r?.Base_Price__c,currency=d.Travel_Package__r?.CurrencyIsoCode
    if(!Number.isSafeInteger(price)||price<=0||!/^[A-Z]{3}$/.test(currency||''))unavailable('PACKAGE_PRICE')
    check(typeof email==='string' && !/[\x00-\x1f\x7f]/.test(email),403)
    const choices=await getTypes()
    if(!choices.some(p=>p.value===data.travelType))throw reply({issues:['Refresh and select an available travel type.']},400)
    const escaped=email.replace(/\\/g,'\\\\').replace(/'/g,"\\'")
    const contacts=await query("SELECT Id,Email FROM Contact WHERE Email = '"+escaped+"' LIMIT 2")
    if(contacts.length>1 || (contacts.length && (!validId(contacts[0].Id)||contacts[0].Email?.toLowerCase()!==email.toLowerCase())))unavailable('CONTACT_REVIEW')
    const booking={Travel_Type__c:data.travelType,Price_Per_Person__c:price,CurrencyIsoCode:currency,Departure__c:d.Id,Number_of_Travellers__c:data.count,Status__c:'Pending',
      Portal_Owner__c:ownerKey,Portal_Email__c:email,Portal_Request__c:data.key}
    try{
      if(contacts.length)await create('Booking__c',{...booking,Contact__c:contacts[0].Id})
      else{
        const name=typeof data.fullName==='string'?data.fullName.trim():''
        if(!name||name.length>80||/[\r\n]/.test(name))throw reply({issues:['Enter your full name (up to 80 characters).']},400)
        await createPair({LastName:name,Email:email},booking)
      }
    }catch(error){
      // A failed response alone cannot establish whether the write committed.
      // Never repeat the insert or rely on email alone for ownership.
      let saved
      try{
        saved=await query("SELECT Id,Departure__c,Number_of_Travellers__c FROM Booking__c WHERE "+owner+
          " AND Portal_Request__c = '"+data.key+"' LIMIT 2")
      }catch{unavailable('BOOKING_RESULT_UNKNOWN')}
      if(!Array.isArray(saved))unavailable('BOOKING_RESULT_UNKNOWN')
      if(saved.length){
        if(saved.length!==1 || saved[0].Departure__c!==d.Id || saved[0].Number_of_Travellers__c!==data.count)throw 409
        return {ok:true,recovered:true}
      }
      if(error instanceof Response && error.status===400){
        const details=await error.clone().json().catch(()=>null)
        if(details?.issues)throw reply({...details,issues:['No matching booking visible for this request.',...details.issues]},400)
      }
      throw error
    }
    return {ok:true}
  }
  check(path==='/api/support')
  const group=Object.keys(categories).find(k=>categories[k].includes(data.issue))
  check(group && typeof data.details==='string' && data.details.trim() && data.details.length<=4000)
  const [booking]=await query("SELECT Id,Contact__c FROM Booking__c WHERE "+owner+" AND Id = '"+data.id+"' LIMIT 1")
  check(booking,404)
  let [type]=await query("SELECT Id FROM RecordType WHERE SobjectType='Case' AND IsActive=TRUE AND DeveloperName='"+group+"' LIMIT 1")
  if(!type) unavailable('CASE_TYPE')
  let value=data.issue
  if(caseChoices){
    const normalize=s=>String(s||'').toLowerCase().replace(/[ _-]+/g,'').replace(/^transportationissue$/,'transportissue')
    const matches=async record=>{
      const choices=await caseChoices(record.Id).catch(()=>null)
      if(!Array.isArray(choices))return null
      return choices.filter(c=>c.value && [c.label,c.value].some(s=>normalize(s)===normalize(data.issue)))
        .map(c=>({record,value:c.value}))
    }
    let found=await matches(type)
    // If UI API is unavailable, retain the existing mapping and Salesforce validation.
    if(found){
      if(!found.length){
        const others=Object.keys(categories).filter(k=>k!==group)
        const records=await query("SELECT Id FROM RecordType WHERE SobjectType='Case' AND IsActive=TRUE AND DeveloperName IN ('"+others.join("','")+"')")
        const results=await Promise.all(records.map(matches))
        if(results.every(Array.isArray))found=results.flat()
      }
      if(found.length!==1)throw reply({issues:[data.issue+' is unavailable or ambiguous. Check Case record types and Issue Category in Salesforce.']},400)
      type=found[0].record
      value=found[0].value
    }
  }
  const link=validId(booking.Contact__c) && await canLinkContact().catch(()=>false)
  await create('Case',{Booking__c:booking.Id,...(link?{ContactId:booking.Contact__c}:{}),RecordTypeId:type.Id,Origin:'Web',Status:'New',SuppliedEmail:email,
    Subject:data.issue+' — traveller portal',Issue_Category__c:value,Description:data.details.trim(),Portal_Request__c:data.key})
  return {ok:true}
}
export default {
  async fetch(req,env,ctx){
    let stage="REQUEST"
    try{
      const url=new URL(req.url)
      if(!url.pathname.startsWith('/api/')){
        const asset=await env.ASSETS.fetch(req)
        const res=new Response(asset.body,asset)
        res.headers.set('Content-Security-Policy',"default-src 'self'; img-src 'self' https://myth-ace.github.io https://lh3.googleusercontent.com; script-src 'self' https://www.gstatic.com https://apis.google.com; connect-src 'self' https://*.googleapis.com https://raahi-routes-travel-8a594.firebaseapp.com; frame-src https://raahi-routes-travel-8a594.firebaseapp.com https://accounts.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://webto.salesforce.com https://myth-ace.github.io")
        res.headers.set('Cache-Control','private, no-store')
        return res
      }
      const read=url.pathname==='/api/me'
      check(read?req.method==='GET':req.method==='POST' && req.headers.get('Origin')===url.origin &&
        req.headers.get('Content-Type')==='application/json',403)
      stage="IDENTITY"
      const account=await identify(req)
      const raw=read?'{}':await req.text()
      check(raw.length<=10000)
      let body
      try{body=JSON.parse(raw)}catch{throw 400}
      check(body && typeof body==='object')
      stage="OAUTH_REQUEST"
      const db=await salesforce(env)
      stage="RECORDS"
      return reply(await handle(url.pathname,body,account,env,db))
    }catch(e){if(e instanceof Response)return e;return Number.isInteger(e)?reply({error:true},e):reply({error:true,reason:stage},503)}
  }
}
