#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if test -e src/components/Navbar.jsx; then
  echo "Existing site source detected. Merge portal/site changes into src manually to preserve any newer edits."
  exit 1
fi
test ! -e portal-build
unzip -q Raahi-Routes-Complete-Source-Code.zip -d portal-build
root=portal-build/Raahi-Routes
cp portal/site/AccountLink.jsx portal/site/Navbar.jsx "$root/src/components/"
cp portal/site/PackageDetails.jsx "$root/src/pages/"
echo "Site prepared in $root"
