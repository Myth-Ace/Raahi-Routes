import React from 'react';
const base = import.meta.env.VITE_PORTAL_URL ?? 'https://raahi-routes.miteshjangid18.workers.dev';
export function AccountLink({trip,label}) {
  if (!base || !/^https:\/\/[a-z0-9.-]+\/?$/i.test(base)) return null;
  const url = new URL(base);
  if (!trip) url.hash = 'login';
  if (trip) url.searchParams.set('trip',trip);
  return <a href={url.href} className={trip?'btn-sun mt-5 w-full':'rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white'}>
    {trip?(label||'Book this trip'):<>Log in<span className="hidden sm:inline"> · My bookings</span></>}
  </a>;
}
