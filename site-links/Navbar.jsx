import React, {useState,useEffect} from 'react'
import {Link,NavLink,useLocation} from 'react-router-dom'
import {Menu,X,ArrowUpRight,UserRound,ChevronDown} from 'lucide-react'
import {Logo} from './Logo'
import {useEnquiry} from '../context/EnquiryContext'
import {PACKAGES} from '../data/packages'
export const NAV = [
  {to:'/',label:'Home'}, {to:'/destinations',label:'Destinations'},
  {to:'/packages',label:'Tour packages'}, {to:'/group-tours',label:'Group tours'},
  {to:'/adventure-trips',label:'Adventure trips'}, {to:'/about',label:'About us'},
  {to:'/contact',label:'Contact us'}
]
const portal=import.meta.env.VITE_PORTAL_URL || 'https://raahi-routes.miteshjangid18.workers.dev/'
export function Navbar(){
  const [open,set]=useState('')
  const location=useLocation()
  const {openEnquiry}=useEnquiry()
  useEffect(()=>set(''),[location])
  useEffect(()=>{
    function dismiss(e){if(e.key==='Escape'||(e.type==='pointerdown'&&!e.target.closest('.rr-head')))set('')}
    document.addEventListener('keydown',dismiss)
    document.addEventListener('pointerdown',dismiss)
    return ()=>{document.removeEventListener('keydown',dismiss);document.removeEventListener('pointerdown',dismiss)}
  },[])
  function toggle(key){set(open===key?'':key)}
  return <header className="rr-head" data-testid="main-navbar">
    <div className="rr-shell rr-bar">
      <Link to="/" aria-label="Raahi Routes home"><Logo/></Link>
      <nav className="rr-nav" aria-label="Main">
        <div className="rr-select">
          <button onClick={()=>toggle('places')} aria-expanded={open==='places'}>Destinations <ChevronDown size={15}/></button>
          {open==='places'&&<div className="rr-fly">
            {PACKAGES.map(p=><Link key={p.key} to={'/packages/'+p.slug}><img alt="" src={p.image}/>{p.destination}</Link>)}
            <Link to="/destinations">All destinations <ArrowUpRight size={16}/></Link>
          </div>}
        </div>
        {NAV.slice(2,5).map(n=><NavLink key={n.to} to={n.to}>{n.label}</NavLink>)}
      </nav>
      <div className="rr-actions">
        <button className="rr-talk" data-testid="nav-enquire-button" onClick={()=>openEnquiry()}>Plan my trip <ArrowUpRight size={16}/></button>
        <a className="rr-login" href={portal+'#login'}><UserRound size={17}/> Log in</a>
        <button aria-label="Toggle menu" className="rr-mobile" aria-expanded={open==='nav'} onClick={()=>toggle('nav')}>{open==='nav'?<X/>:<Menu/>}</button>
      </div>
      {open==='nav'&&<div className="rr-fly rr-drawer">{NAV.slice(1).map(n=><NavLink key={n.to} to={n.to}>{n.label}</NavLink>)}<a href={portal+'#bookings'}>My bookings</a><button onClick={()=>{set('');openEnquiry()}}>Plan my trip ↗</button></div>}
    </div>
  </header>
}
