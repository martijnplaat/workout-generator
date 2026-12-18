// Rooktest voor de schemalogica in index.html.
// Draai met: node tests/smoke.mjs   (Node 18+; geen dependencies)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const core = html.split('<script id="core">')[1].split('</script>')[0];
globalThis.self = globalThis;
new Function(core)();
const G = globalThis.SG;

// 1. Strava activities.csv inlezen (Engelse kolomnamen, dubbele Distance/Elapsed Time zoals in de echte export)
const hdr = 'Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Elapsed Time,Moving Time,Distance';
const rows = [
  ['1', '"Dec 15, 2026, 8:26:27 PM"', 'Interval', 'Run', '', '3800', '12.29', '177', '185', 'false', '3800', '3703', '12297.0'],
  ['2', '"Dec 12, 2026, 10:00:00 AM"', 'Long', 'Run', '', '6500', '20.02', '', '296', 'false', '6500', '6480', '20020.0'],
  ['3', '"Nov 9, 2026, 7:00:00 PM"', '5k', 'Run', '', '1400', '5.02', '', '73', 'false', '1400', '1393', '5020.0'],
  ['4', '"Dec 3, 2026, 7:00:00 PM"', 'Skate', 'Ice Skate', '', '3600', '31.2', '', '', 'false', '3600', '3600', '31200.0'],
];
const a = G.analyze(hdr + '\n' + rows.map(r => r.join(',')).join('\n'), new Date(2026, 11, 17));
assert.equal(a.n, 3, 'alleen hardloopactiviteiten tellen');
assert.equal(a.longest, 20);
assert.ok(a.t5 > 1350 && a.t5 < 1420, '5 km-equivalent rond 23 min');

// 2. Schema voor elke afstand: juiste lengte, wedstrijd op de wedstrijddag, geen trainingen erna
for (const [dist, goal] of [['5', 1320], ['10', 2700], ['21.1', 5940], ['42.2', 12600]]) {
  for (const days of [[1, 6], [1, 3, 6], [0, 2, 4, 6], [0, 1, 2, 3, 4, 6]]) {
    const race = new Date(2027, 9, 31);
    const P = G.plan({ dist, goal, race, start: new Date(2027, 2, 1), days, longDay: 6, t5: a.t5, weeklyKm: 27, longest: 20 });
    const all = P.weeks.flatMap(w => w.s);
    const last = all[all.length - 1];
    assert.ok(last.race, `laatste training is de wedstrijd (${dist}, ${days.length} dagen)`);
    assert.equal(G.dkey(last.date), '2027-10-31');
    assert.ok(all.every(s => s.date <= race));
    assert.ok(all.every(s => s.km > 0 && s.en && s.nl));
    const peak = Math.max(...P.weeks.map(w => w.km));
    assert.ok(peak < 120, 'piekvolume blijft redelijk');
  }
}

// 3. FIT-bestand: header, CRC en workoutstappen
const P = G.plan({ dist: '42.2', goal: 12600, race: new Date(2027, 9, 31), start: new Date(2026, 11, 21), days: [1, 3, 6], longDay: 6, t5: a.t5, weeklyKm: 27, longest: 20 });
const s = P.weeks[0].s[0];
const fit = G.fitWorkout('test', s.steps, Date.UTC(2026, 11, 17));
assert.equal(fit[0], 14);
assert.equal(String.fromCharCode(...fit.slice(8, 12)), '.FIT');
const dataLen = new DataView(fit.buffer).getUint32(4, true);
assert.equal(fit.length, 14 + dataLen + 2);

// 4. Zip met een FIT-bestand per training
const zip = G.fitZip(P, Date.UTC(2026, 11, 17));
assert.equal(new DataView(zip.buffer).getUint32(0, true), 0x04034b50);

// 5. ICS en CSV
assert.match(G.toICS(P, '20261217T000000Z'), /BEGIN:VEVENT[\s\S]*DTSTART;VALUE=DATE:20271031/);
assert.equal(G.toCSV(P).split('\r\n').length, P.weeks.flatMap(w => w.s).length + 1);

console.log(`ok: ${P.N} weken, ${P.weeks.flatMap(w => w.s).length} trainingen, piek ${Math.max(...P.weeks.map(w => w.km))} km/week`);

// 6. Titels: uniek per training, kort genoeg voor een horloge
const titles = P.weeks.flatMap(w => w.s.map(s => s.title));
assert.equal(new Set(titles).size, titles.length, 'titels zijn uniek');
assert.ok(titles.every(t => /^W\d{2} (Ma|Di|Wo|Do|Vr|Za|Zo) · /.test(t) && t.length <= 32), 'titels hebben het vaste formaat');
console.log(titles.slice(0, 3).join(' | '), '…', titles.slice(-3).join(' | '));

// 7. Strava-zip direct inlezen (hier een zip zonder compressie, gemaakt met de eigen zip-writer)
const csvText = hdr + '\n' + rows.map(r => r.join(',')).join('\n');
const enc = new TextEncoder();
const zipBytes = (() => { // minimale zip (store) met export_1/activities.csv
  const name = enc.encode('export_1/activities.csv'), data = enc.encode(csvText);
  const crc = (() => { let c = ~0; for (const b of data) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1 } return ~c >>> 0 })();
  const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
  const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
  const cdOff = 30 + name.length + data.length, cdSize = 46 + name.length;
  const ed = new DataView(new ArrayBuffer(22)); ed.setUint32(0, 0x06054b50, true); ed.setUint16(8, 1, true); ed.setUint16(10, 1, true); ed.setUint32(12, cdSize, true); ed.setUint32(16, cdOff, true);
  return new Blob([lh.buffer, name, data, ch.buffer, name, ed.buffer]);
})();
const fromZip = await G.csvFromZip(zipBytes);
assert.equal(G.analyze(fromZip, new Date(2026, 11, 17)).n, 3, 'zip levert dezelfde runs');

// 8. Deellink: heen en terug, alleen letters/cijfers/streepjes, zelfde schema
const v0 = { dist: '42.2', goal: 12600, race: '2027-10-31', start: '2026-12-21', days: [1, 3, 6], longDay: 6, refDist: '5', refT: 1393, wkKm: 27, longest: 20, raceName: 'Marathon Den Haag – één' };
const code = G.shareCode(v0);
assert.match(code, /^[A-Za-z0-9-]+$/, 'deelcode is een geldige #naam');
const v1 = G.readCode('#' + code);
assert.deepEqual({ ...v1 }, { ...v0 });
const mk = v => G.plan({ dist: v.dist, goal: v.goal, race: G.pdate(v.race), start: G.pdate(v.start), days: v.days, longDay: v.longDay, t5: G.rieg(v.refT, G.DIST[v.refDist], 5), weeklyKm: v.wkKm, longest: v.longest, raceName: v.raceName });
assert.equal(G.toCSV(mk(v0)), G.toCSV(mk(v1)), 'zelfde schema uit de link');
assert.equal(G.readCode('#iets-anders'), null);
console.log('deelcode', code.length, 'tekens:', code);
