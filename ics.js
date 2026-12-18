// Agenda-bestanden (iCalendar, .ics) en Google Agenda-links voor de clubagenda.
// Gedeeld door de website (index.html) en de publicatie (scripts/make_feeds.js).
(function (root) {
  'use strict';
  const HOST = 'agenda.tceleven.be';
  const TZ = 'Europe/Brussels';
  const DEFAULT_HOURS = 2; // geen einduur gekend: standaard 2 uur

  const pad = n => String(n).padStart(2, '0');
  const ymd = s => s.replace(/-/g, '');
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
  const local = (date, time, plusHours = 0) => { // "20270129T180000", eventueel uren later (over middernacht heen)
    const [h, mi] = time.split(':').map(Number); const tot = h + plusHours;
    return `${ymd(addDays(date, Math.floor(tot / 24)))}T${pad(tot % 24)}${pad(mi)}00`;
  };
  const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(line) { // regels max. 75 tekens (op tekens, veilig genoeg voor deze inhoud)
    const out = []; let s = line;
    while (s.length > 73) { out.push(s.slice(0, 73)); s = ' ' + s.slice(73); }
    out.push(s); return out.join('\r\n');
  }
  const multiDay = a => a.endDate && a.endDate !== a.date;
  const details = a => [a.description, a.time && multiDay(a) ? `Start om ${a.time} u` : '', a.audience && `Voor: ${a.audience}`, a.contact && `Contact: ${a.contact}`, a.link, `Clubagenda TC eleveN: https://${HOST}`].filter(Boolean).join('\n');

  const VTIMEZONE = ['BEGIN:VTIMEZONE', `TZID:${TZ}`,
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'];

  function vevent(a, stamp) {
    const L = ['BEGIN:VEVENT', `UID:${a.id}@${HOST}`, `DTSTAMP:${stamp}`];
    if (a.time && !multiDay(a)) L.push(`DTSTART;TZID=${TZ}:${local(a.date, a.time)}`, `DTEND;TZID=${TZ}:${local(a.date, a.time, DEFAULT_HOURS)}`);
    else L.push(`DTSTART;VALUE=DATE:${ymd(a.date)}`, `DTEND;VALUE=DATE:${ymd(addDays(a.endDate || a.date, 1))}`);
    L.push(fold(`SUMMARY:${esc(a.name)}`));
    const d = details(a); if (d) L.push(fold(`DESCRIPTION:${esc(d)}`));
    if (a.location) L.push(fold(`LOCATION:${esc(a.location)}`));
    const c = (a.categories || []).filter(Boolean); if (c.length) L.push(`CATEGORIES:${c.map(esc).join(',')}`);
    if (a.link && /^https:\/\//i.test(a.link)) L.push(fold(`URL:${a.link}`));
    L.push('END:VEVENT');
    return L;
  }

  function calendar(list, name = 'Clubagenda TC eleveN', feed = false) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TC eleveN//Clubagenda//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    if (feed) L.push(fold(`X-WR-CALNAME:${esc(name)}`), `X-WR-TIMEZONE:${TZ}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H');
    L.push(...VTIMEZONE);
    for (const a of list) if (a && a.id && a.name && a.date && !a.hidden) L.push(...vevent(a, stamp));
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  function googleUrl(a) {
    const dates = a.time && !multiDay(a)
      ? `${local(a.date, a.time)}/${local(a.date, a.time, DEFAULT_HOURS)}`
      : `${ymd(a.date)}/${ymd(addDays(a.endDate || a.date, 1))}`;
    const p = new URLSearchParams({ action: 'TEMPLATE', text: a.name, dates, ctz: TZ, details: details(a), location: a.location || '' });
    return 'https://calendar.google.com/calendar/render?' + p.toString();
  }

  const ICS = { calendar, googleUrl, HOST };
  if (typeof module !== 'undefined' && module.exports) module.exports = ICS; else root.ICS = ICS;
})(typeof window !== 'undefined' ? window : globalThis);
