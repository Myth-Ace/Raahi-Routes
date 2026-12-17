import { AccountLink } from '../components/AccountLink';
import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Phone } from 'lucide-react';
import { Logo } from './Logo';
import { useEnquiry } from '../context/EnquiryContext';

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/destinations', label: 'Destinations' },
  { to: '/packages', label: 'Tour Packages' },
  { to: '/group-tours', label: 'Group Tours' },
  { to: '/adventure-trips', label: 'Adventure Trips' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact Us' },
];

export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { openEnquiry } = useEnquiry();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const linkCls = ({ isActive }) => `rounded-full px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-forest-light text-forest' : 'text-navy/80 hover:text-forest'}`;

  return (
    <header className={`sticky top-0 z-40 bg-white/90 backdrop-blur-xl transition-shadow ${scrolled ? 'shadow-[0_8px_30px_-18px_rgba(11,27,46,0.5)]' : ''}`} data-testid="main-navbar">
      <div className="container-x flex h-[72px] items-center justify-between gap-4">
        <Link to="/" data-testid="nav-logo-link" onClick={() => setOpen(false)}><Logo /></Link>
        <nav className="hidden items-center gap-1 xl:flex">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={linkCls} data-testid={`nav-${n.label.toLowerCase().replace(/\s+/g, '-')}`}>{n.label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2">
          <AccountLink />
          <button onClick={() => openEnquiry()} className="btn-sun hidden px-5 py-2.5 sm:inline-flex xl:hidden 2xl:inline-flex" data-testid="nav-enquire-button">Enquire Now</button>
          <button onClick={() => setOpen(!open)} className="rounded-full p-2.5 text-navy hover:bg-navy/5 xl:hidden" aria-label="Toggle menu" data-testid="nav-mobile-toggle">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-navy/10 bg-white xl:hidden" data-testid="nav-mobile-menu">
          <div className="container-x grid gap-1 py-4">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setOpen(false)} className={linkCls}>{n.label}</NavLink>)}
            <button onClick={() => { setOpen(false); openEnquiry(); }} className="btn-sun mt-2" data-testid="nav-mobile-enquire-button"><Phone className="h-4 w-4" />Enquire Now</button>
          </div>
        </nav>
      )}
    </header>
  );
};
