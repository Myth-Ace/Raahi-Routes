from pathlib import Path

def insert(path, marker, tag):
    file = Path(path)
    source = file.read_text()
    if source.count(marker) != 1 or 'AccountLink' in source:
        raise RuntimeError(f'Review portal link placement in {path}')
    file.write_text("import { AccountLink } from '../components/AccountLink';\n" + source.replace(marker, marker + '\n' + tag))

insert('src/components/Navbar.jsx', '        <div className="flex items-center gap-2">', '          <AccountLink />')
insert('src/pages/PackageDetails.jsx', '            <p className="text-sm text-navy/60">per person, twin sharing</p>', '            <AccountLink trip={pkg.name} />')
home = Path('src/pages/Home.jsx')
text = home.read_text().replace('Your Next Adventure Starts Here', 'Where to <em className="font-serif text-sun-light">next?</em>').replace('Discover More. Travel Beyond.', 'Raahi Routes · Travel collection')
text = text.replace('<Link to="/packages" className="btn-sun" data-testid="hero-explore-button">Explore Packages <ArrowRight className="h-4 w-4" /></Link>', '<a href="https://raahi-routes.miteshjangid18.workers.dev/" className="btn-sun" data-testid="hero-explore-button">Explore trips <ArrowRight className="h-4 w-4" /></a>')
home.write_text(text)
