import React, {useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ArrowLeft,ArrowRight,ArrowUpRight,MapPin,Search,Clock,Compass,Mountain,Waves,Landmark,Globe2,Users} from 'lucide-react'
import {PACKAGES,img,PACKAGE_FAQS} from '../data/packages'
import {EnquiryForm} from '../components/EnquiryForm'
import {FaqList,inr,usePageTitle} from '../components/ui'
import {useEnquiry} from '../context/EnquiryContext'

const byKey = Object.fromEntries(PACKAGES.map(p=>[p.key,p]))
const slides = ['bali','manali','kerala','rajasthan']
const featured = ['meghalaya','dubai','kashmir','bali','ladakh','kerala','rajasthan','goa','rishikesh','manali']
const styles = [
 ['Adventure',Mountain,['ladakh','manali','rishikesh']],
 ['Beach escapes',Waves,['goa','bali']],
 ['Group tours',Users,['meghalaya','ladakh']],
 ['International',Globe2,['dubai','bali']],
 ['Culture',Landmark,['rajasthan','kerala','kashmir']]
]
function Hero(){
 const [index,setIndex]=useState(0)
 const [q,setQ]=useState('')
 const navigate=useNavigate()
 const current=byKey[slides[index]]
 const move=d=>setIndex(i=>(i+d+slides.length)%slides.length)
 const matches=PACKAGES.filter(p=>[p.name,p.category,p.region,p.tagline].join(' ').toLowerCase().includes(q.trim().toLowerCase().replace(/beaches/g,'beach'))).slice(0,4)
 return <section className="rr-hero" data-testid="home-hero" aria-label="Featured destinations">
  <img className="rr-scene" key={current.key} src={current.gallery[1]} alt="" fetchPriority="high"/>
  <div className="rr-shell rr-stage">
   <div className="rr-copy">
    <div className="rr-kicker"><Compass size={17}/> Tailor-made holidays</div>
    <h1 data-testid="hero-headline">The world is<br/><em>yours to explore.</em></h1>
    <p>Small-group adventures and personalised escapes across India and beyond.</p>
    <form className="rr-search" onSubmit={e=>{e.preventDefault();navigate('/packages?q='+encodeURIComponent(q.trim()))}}>
      <MapPin size={21}/>
      <input type="search" aria-label="Search destinations" placeholder="Where do you want to go?" autoComplete="off" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQ('')}}/>
      <button aria-label="Search"><Search size={18}/><span>Search</span></button>
      {q.trim()&&matches.length>0&&<div className="rr-suggest">{matches.map(p=><Link key={p.key} to={'/packages/'+p.slug}><img src={p.image} alt=""/>{p.destination}<span>{p.days} days</span><ArrowUpRight size={16}/></Link>)}</div>}
    </form>
    <div className="rr-quick">Popular{['Bali','Ladakh','Meghalaya'].map(x=><Link key={x} to={'/packages/'+byKey[x.toLowerCase()].slug}>{x}</Link>)}</div>
   </div>
   <div className="rr-controls">
    <Link aria-live="polite" to={'/packages/'+current.slug}><MapPin size={16}/>{current.destination}, {index===0?'Indonesia':'India'}</Link>
    <div className="rr-meter"><span>0{index+1}</span><i>{slides.map((k,i)=><b className={index===i?'lit':''} key={k}/>)}</i>04</div>
    <button aria-label="Previous featured destination" onClick={()=>move(-1)}><ArrowLeft/></button>
    <button aria-label="Next featured destination" onClick={()=>move(1)}><ArrowRight/></button>
   </div>
  </div>
 </section>
}
function Destinations(){
 const rail=useRef(null)
 function slide(dir){
   const el=rail.current
   const max=el.scrollWidth-el.clientWidth
   const step=el.children[1].offsetLeft-el.children[0].offsetLeft
   el.scrollTo({left:dir===1&&el.scrollLeft>=max-2?0:dir===-1&&el.scrollLeft<=1?max:el.scrollLeft+dir*step,behavior:'smooth'})
 }
 return <section className="rr-shell rr-popular">
   <div className="rr-title"><h2>Popular <em>destinations</em></h2>
    <div className="rr-controls"><button aria-label="Previous destinations" onClick={()=>slide(-1)}><ArrowLeft/></button><button aria-label="Next destinations" onClick={()=>slide(1)}><ArrowRight/></button></div>
   </div>
   <div className="rr-rail" ref={rail}>{featured.map(key=>{
    const p=byKey[key]
    return <Link className="rr-post" key={key} to={'/packages/'+p.slug}>
      <img src={key==='meghalaya'?p.gallery[1]:p.image} alt="" loading="lazy"/>
      <small><Clock size={14}/> {p.days} days</small>
      <div><h3>{p.destination}</h3><p>{p.category}</p></div><ArrowUpRight/>
    </Link>
   })}</div>
 </section>
}
function Journeys(){
 const [type,setType]=useState(0)
 return <section className="rr-shell rr-journeys">
   <div className="rr-title"><h2>What's your <em>travel style?</em></h2><Link to="/packages">All trips <ArrowUpRight size={18}/></Link></div>
   <div className="rr-types">{styles.map(([name,I],i)=><button key={name} onClick={()=>setType(i)} aria-pressed={type===i}><I size={18}/>{name}</button>)}</div>
   <div className="rr-grid">{styles[type][2].map(key=>{
    const p=byKey[key]
    return <Link to={'/packages/'+p.slug} key={key}>
     <img loading="lazy" src={key==='ladakh'?p.image:p.gallery[1]} alt=""/>
     <div><small>{p.duration}</small><h3>{p.name.split(/ [–—] /)[0]}</h3><p>{p.tagline}</p>
     <strong>{inr(p.price)} <span>/ person</span><ArrowUpRight/></strong></div>
    </Link>
   })}</div>
   <p className="rr-caption">Starting prices per person. Final fares depend on availability and travel dates.</p>
 </section>
}
export default function Home(){
 usePageTitle('')
 const {openEnquiry}=useEnquiry()
 return <>
   <Hero/><Destinations/><Journeys/>
   <section className="rr-shell rr-call">
    <img loading="lazy" src={img('rishikesh-2.jpg')} alt=""/>
    <div><div className="rr-kicker">Private itineraries</div><h2>Make it <em>your own.</em></h2>
     <p>Pick your dates, your pace and your travel companions. We’ll take care of the route.</p>
     <button className="btn-sun" onClick={()=>openEnquiry()}>Plan my trip <ArrowUpRight size={18}/></button></div>
   </section>
   <section className="rr-shell rr-faq"><h2>Before you <em>go</em></h2>
    <FaqList items={[{q:'How do I book a trip?',a:'Open your itinerary and choose Book this trip. Sign in, choose a group departure or preferred travel date and request a booking. Your seats are held once the team confirms it.'},...PACKAGE_FAQS.slice(0,3)]}/>
   </section>
   <section id="enquire" className="rr-shell rr-enquire"><div><div className="rr-kicker">Travel desk</div><h2>Talk to a <em>trip planner.</em></h2><p>Tell us what you have in mind and we’ll get back to you with a personalised quote.</p></div>
   <EnquiryForm idPrefix="home"/></section>
 </>
}
