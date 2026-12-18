// Maakt de agenda-abonnementen bij publicatie: agenda.ics (alles) en per categorie.
// Gebruik: node scripts/make_feeds.js <doelmap>
const fs = require('fs');
const path = require('path');
const ICS = require('../ics.js');

const out = process.argv[2] || '_site';
const items = JSON.parse(fs.readFileSync('activities.json', 'utf8'));
const feeds = { 'agenda.ics': ['Clubagenda TC eleveN', () => true] };
for (const c of ['Tennis', 'Padel', 'Events', 'Jeugd']) feeds[`agenda-${c.toLowerCase()}.ics`] = [`TC eleveN · ${c}`, a => (a.categories || []).includes(c)];
for (const [file, [name, keep]] of Object.entries(feeds)) {
  const list = items.filter(keep);
  fs.writeFileSync(path.join(out, file), ICS.calendar(list, name, true));
  console.log(`${file}: ${list.filter(a => !a.hidden).length} activiteiten`);
}
