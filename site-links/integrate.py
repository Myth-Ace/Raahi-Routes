"""Apply the traveller interface to the freshly unpacked Vite sources."""
from pathlib import Path
from shutil import copyfile
import re

here = Path(__file__).resolve().parent

def replace(file, old, new):
    path = Path(file)
    source = path.read_text()
    if source.count(old) != 1:
        raise RuntimeError(f'Check integration point in {path}: {old}')
    path.write_text(source.replace(old, new))

replace('src/pages/PackageDetails.jsx', "import React,", "import { AccountLink } from '../components/AccountLink';\nimport React,")
replace('src/pages/PackageDetails.jsx', 'per person, twin sharing</p>', 'per person, twin sharing</p>\n            <AccountLink trip={pkg.name} />')
details=Path('src/pages/PackageDetails.jsx')
source=details.read_text()
start=source.index('<div className="grid gap-3 md:grid-cols-[2fr_1fr]">')
end=source.index('</section>',start)
details.write_text(source[:start]+'<Gallery pkg={pkg} key={pkg.slug} />\n      '+source[end:])
replace(details,"import React, { useState } from 'react';", "import React from 'react';\nimport {Gallery} from '../components/Gallery';")
replace(details,'  const [active, setActive] = useState(0);','')
replace(details,'btn-sun mt-6 w-full','btn-outline mt-3 w-full')
replace(details,'className="btn-outline mt-3 w-full">Jump to enquiry form','className="rr-jump">View enquiry form')
replace('src/pages/Listing.jsx', "q.toLowerCase()", "q.toLowerCase().replace(/beaches/g, 'beach')")
replace('src/components/SearchBar.jsx', 'placeholder="Search Meghalaya, Ladakh, Bali, beaches…"', 'placeholder="Search destinations"')
replace('src/components/Footer.jsx', '<li><Link to="/privacy-policy"', '<li><a href="https://raahi-routes.miteshjangid18.workers.dev/#bookings">My bookings</a></li><li><Link to="/privacy-policy"')
for path in [Path('src/pages/Contact.jsx'),Path('src/components/Footer.jsx')]:
    text = path.read_text()
    text = re.sub(r'^.*\[(Phone number|Office address|Business hours)\].*$', '', text, flags=re.M)
    text = re.sub(r'<div className="mt-5 flex gap-3">.*?</div>', '', text, flags=re.S)
    path.write_text(text)

# Keep the Web-to-Lead field names and routing unchanged.
for path in Path('src').rglob('*.jsx'):
    text = path.read_text()
    for old,new in [('text-navy','text-white'),('border-navy','border-white'),('divide-navy','divide-white'),('bg-navy/5','bg-white/5'),('bg-white/95','bg-surface/95'),('bg-white ', 'bg-surface '),('bg-white"', 'bg-surface"'),('text-forest','text-accent'),('text-sun-light','text-accent'),('text-sun','text-accent'),('text-red-600','text-red-300')]:
        text=text.replace(old,new)
    path.write_text(text)
replace('tailwind.config.js', 'colors: {', "colors: { surface: '#15191b', accent: '#cbfa70',")
for old,new in [('#1E4D2B','#324524'),('#143620','#435d31'),('#E7F0E8','#233023'),('#FDF0E4','#233023'),('#0B1B2E','#0a0d0e'),('#FAF7F1','#0a0d0e'),('#CF5410','#cbfa70'),('#F59E4B','#cbfa70')]:
    replace('tailwind.config.js',old,new)
replace('tailwind.config.js',"'Fraunces', 'Georgia', 'serif'", "'Plus Jakarta Sans', 'system-ui', 'sans-serif'")
replace('tailwind.config.js',"'Manrope'", "'Plus Jakarta Sans'")
html=Path('index.html')
html.write_text(re.sub('https://fonts.googleapis.com/css2[^"]+', 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@1&amp;family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;display=swap', html.read_text()).replace('#1E4D2B','#0a0d0e'))
for name in ['Logo','Navbar','Home','Gallery']:
    copyfile(here/(name+'.jsx'),Path('src/pages' if name=='Home' else 'src/components')/(name+'.jsx'))
with Path('src/index.css').open('a') as css:
    for filename in ['night.css','details.css']:
        css.write('\n'+(here/filename).read_text())

# The signed-in portal reads open group dates from Salesforce.
replace(details, 'trip={pkg.name}', 'trip={pkg.slug}')
source=details.read_text()
start=source.index('<Block title="Departure dates"')
end=source.index('</Block>',start)+len('</Block>')
details.write_text(source[:start]+'''{pkg.group && <Block title="Group departure dates" id="package-departures">
            <p>Sign in to check open dates and remaining seats for this group tour.</p>
            <AccountLink trip={pkg.slug} label="View group departures" />
          </Block>}'''+source[end:])
replace(details,'Sample cancellation policy','Cancellation policy')
cards=Path('src/components/ui.jsx')
cards.write_text("import { AccountLink } from './AccountLink';\n"+cards.read_text())
replace(cards,'Enquire Now</button>\n          </div>', 'Enquire Now</button>\n          </div>\n          <AccountLink trip={pkg.slug} label="Book now" />')
for path in [details,cards]:
    replace(path,'<span className="badge-sample">Sample price</span>','')
replace('src/pages/Listing.jsx',' · prices and dates shown are samples','')
replace('src/components/Footer.jsx','Prices and dates shown on this website are samples and subject to availability.', 'Starting prices are indicative and subject to availability.')
catalog=Path('src/data/packages.js')
source=re.sub(r"departures: \[[^\]]*\], ?", "", catalog.read_text())
catalog.write_text(source.replace('All prices and departure dates are SAMPLE values for illustration only.', 'Group dates come from the booking portal.').replace('Policy shown is a sample — final terms', 'Final terms').replace('sample starting prices','indicative starting prices').replace('Departure dates shown are samples and do not reflect real-time availability.', 'Check open group departures in the booking portal. For other trips, choose a preferred travel date.'))
