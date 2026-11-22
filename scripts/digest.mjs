// Friday digest for #product-updates. Reads the week's decisions and updates.
// node scripts/digest.mjs [--since 2026-11-16] [--url https://...]
// Prints Slack-ready markdown. Pipe it to a webhook in CI, or paste it.
import { readFileSync } from 'node:fs';
import { FILES, personName, iso, DAY } from '../lib.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const D = Object.fromEntries(FILES.map((f) => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))]));
const since = arg('--since') ?? iso(Date.now() - 7 * DAY);
const url = arg('--url') ?? 'https://siena-product-os.vercel.app';
const who = (id) => personName(D.org, id);
const line = (id) => D.org.lines.find((l) => l.id === id)?.name ?? id;

const ups = D.updates.filter((u) => u.date >= since && u.type !== 'Coming');
const coming = D.updates.filter((u) => u.type === 'Coming').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
const decided = D.decisions.filter((d) => d.status === 'Decided' && d.date >= since);
const open = D.decisions.filter((d) => d.status === 'Open').sort((a, b) => a.due.localeCompare(b.due));
const atRisk = D.bets.filter((b) => b.status === 'At risk' || b.status === 'Off track');

const out = [];
out.push(`*Product this week* (since ${since})`);
const sect = (title, rows) => { if (rows.length) out.push('', `*${title}*`, ...rows); };
sect('Shipped', ups.filter((u) => u.type === 'Shipped').map((u) => `• ${u.title}: _${u.sell}_. ${u.forYou}`));
sect('Cut', ups.filter((u) => u.type === 'Cut').map((u) => `• ${u.title}. ${u.forYou}`));
sect('Decided', decided.map((d) => `• ${d.title} (${who(d.owner)}).${d.forYou ? ` For ${d.tell.join(', ')}: ${d.forYou}` : ''}`));
sect('Coming', coming.map((u) => `• ${u.date}: ${u.title}: _${u.sell}_`));
sect('Bets at risk', atRisk.map((b) => `• ${b.name} (${who(b.owner)}): ${b.statusNote}`));
sect('Open decisions', open.slice(0, 5).map((d) => `• ${d.title}, due ${d.due} (${who(d.owner)})`));
out.push('', `Everything, with sell-it status: ${url}/#/updates`);
console.log(out.join('\n'));
