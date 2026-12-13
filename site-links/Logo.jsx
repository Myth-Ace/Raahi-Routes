import React from 'react'
export const LogoMark = ({className=''}) => (
  <svg className={className} width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <circle cx="22" cy="22" r="20" fill="#cbfa70"/>
    <path d="M9 30 19 11l5 9 4-6 8 16H9Z" fill="#0a1110"/>
    <path d="M15 32c3-6 14-5 6-10 14 4 2 7 1 10" fill="#cbfa70"/>
    <circle cx="27" cy="10.5" r="2.1" fill="#0a1110"/>
  </svg>
)
export const Logo = () => <span className="rr-logo" data-testid="brand-logo"><LogoMark/><span>Raahi<span>Routes</span></span></span>
