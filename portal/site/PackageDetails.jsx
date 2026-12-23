import { AccountLink } from '../components/AccountLink';
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, MapPin, CalendarDays, Check, X, Star, ShieldAlert } from 'lucide-react';
import { getPackage, INCLUSIONS, EXCLUSIONS, CANCELLATION, PACKAGE_FAQS } from '../data/packages';
import { useEnquiry } from '../context/EnquiryContext';
import { EnquiryForm } from '../components/EnquiryForm';
import { FaqList, inr, usePageTitle } from '../components/ui';
import NotFound from './NotFound';

const Block = ({ title, children, id }) => (
  <section className="card p-6 sm:p-8" data-testid={id}><h2 className="text-2xl font-semibold">{title}</h2><div className="mt-5">{children}</div></section>
);

export default function PackageDetails() {
  const { slug } = useParams();
  const pkg = getPackage(slug);
  usePageTitle(pkg?.name);
  const [active, setActive] = useState(0);
  const { openEnquiry } = useEnquiry();
  if (!pkg) return <NotFound />;

  return (
    <div className="pb-20">
      <section className="container-x pt-8" data-testid="package-gallery">
        <nav className="mb-4 text-sm text-navy/60"><Link to="/" className="hover:text-forest">Home</Link> / <Link to="/packages" className="hover:text-forest">Tour Packages</Link> / <span className="text-navy">{pkg.destination}</span></nav>
        <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
          <img src={pkg.gallery[active]} alt={pkg.destination} className="aspect-[16/10] w-full rounded-3xl object-cover md:aspect-auto md:h-[460px]" data-testid="gallery-main-image" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
            {pkg.gallery.map((g, i) => (
              <button key={g + i} onClick={() => setActive(i)} className={`overflow-hidden rounded-2xl ring-offset-2 ${active === i ? 'ring-2 ring-sun' : ''}`} data-testid={`gallery-thumb-${i}`}>
                <img src={g} alt="" className="aspect-[4/3] w-full object-cover md:aspect-auto md:h-[224px]" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="container-x mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <div>
            <span className="rounded-full bg-forest-light px-3 py-1 text-xs font-bold text-forest">{pkg.category}</span>
            <h1 className="mt-3 text-4xl font-semibold sm:text-5xl" data-testid="package-title">{pkg.name}</h1>
            <div className="mt-4 flex flex-wrap gap-5 text-sm text-navy/70">
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-sun" />{pkg.duration}</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-sun" />{pkg.destination}, {pkg.region}</span>
              <span className="flex items-center gap-1.5"><Star className="h-4 w-4 text-sun" />{pkg.tagline}</span>
            </div>
          </div>
          <Block title="Overview" id="package-overview"><p className="leading-relaxed text-navy/80">{pkg.overview}</p></Block>
          <Block title="Trip highlights" id="package-highlights">
            <ul className="grid gap-3 sm:grid-cols-2">{pkg.highlights.map((h) => <li key={h} className="flex gap-2 text-navy/80"><Check className="mt-0.5 h-5 w-5 shrink-0 text-forest" />{h}</li>)}</ul>
          </Block>
          <Block title="Day-wise itinerary" id="package-itinerary">
            <ol className="relative space-y-6 border-l-2 border-dashed border-forest/30 pl-6">
              {pkg.itinerary.map((it) => (
                <li key={it.day} className="relative">
                  <span className="absolute -left-[39px] grid h-7 w-7 place-items-center rounded-full bg-forest text-xs font-bold text-white">{it.day}</span>
                  <h3 className="font-sans font-bold">Day {it.day}: {it.title}</h3><p className="mt-1 text-sm text-navy/70">{it.text}</p>
                </li>
              ))}
            </ol>
          </Block>
          <Block title="Departure dates" id="package-departures">
            <div className="flex flex-wrap gap-2">{pkg.departures.map((dt) => <span key={dt} className="flex items-center gap-1.5 rounded-full bg-forest-light px-4 py-2 text-sm font-semibold text-forest"><CalendarDays className="h-4 w-4" />{dt}</span>)}</div>
            <p className="mt-3 text-xs text-navy/60">Sample dates only — they do not reflect real-time availability. Seats are confirmed by our team after enquiry.</p>
          </Block>
          <div className="grid gap-8 md:grid-cols-2">
            <Block title="Inclusions" id="package-inclusions"><ul className="space-y-2 text-sm">{INCLUSIONS.map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-forest" />{x}</li>)}</ul></Block>
            <Block title="Exclusions" id="package-exclusions"><ul className="space-y-2 text-sm">{EXCLUSIONS.map((x) => <li key={x} className="flex gap-2"><X className="h-4 w-4 shrink-0 text-red-600" />{x}</li>)}</ul></Block>
          </div>
          <Block title="Sample cancellation policy" id="package-cancellation">
            <ul className="space-y-2 text-sm text-navy/80">{CANCELLATION.map((x) => <li key={x} className="flex gap-2"><ShieldAlert className="h-4 w-4 shrink-0 text-sun" />{x}</li>)}</ul>
          </Block>
          <div data-testid="package-faqs"><h2 className="mb-5 text-2xl font-semibold">Frequently asked questions</h2><FaqList items={PACKAGE_FAQS} /></div>
          <Block title={`Enquire about ${pkg.destination}`} id="package-enquiry-form"><EnquiryForm key={pkg.slug} defaultPackage={pkg.name} idPrefix="details" /></Block>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" data-testid="package-pricing">
          <div className="card p-7">
            <span className="badge-sample">Sample price</span>
            <p className="mt-3 text-sm text-navy/60">Starting from</p>
            <p className="text-4xl font-extrabold text-navy" data-testid="package-price">{inr(pkg.price)}</p>
            <p className="text-sm text-navy/60">per person, twin sharing</p>
            <AccountLink trip={pkg.name} />
            <button onClick={() => openEnquiry(pkg.name)} className="btn-sun mt-6 w-full" data-testid="package-enquire-button">Enquire Now</button>
            <a href="#package-enquiry-form" onClick={(e) => { e.preventDefault(); document.querySelector('[data-testid="package-enquiry-form"]')?.scrollIntoView({ behavior: 'smooth' }); }} className="btn-outline mt-3 w-full">Jump to enquiry form</a>
            <p className="mt-5 text-xs leading-relaxed text-navy/60">Final pricing depends on travel dates, group size and hotel category. No payment is collected on this website.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
