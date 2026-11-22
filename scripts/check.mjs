// Enforces the operating rules on data/. Runs in CI on every pull request.
// node scripts/check.mjs
import { readFileSync } from 'node:fs';
import { FILES, computeFlags } from '../lib.js';

const D = Object.fromEntries(FILES.map((f) => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))]));
const people = new Set(D.org.people.map((p) => p.id));
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const need = (obj, keys, where) => keys.forEach((k) => (obj[k] == null || obj[k] === '') && err(where, `missing ${k}`));
const isPerson = (id, where, field) => !people.has(id) && err(where, `${field} "${id}" is not in org.people`);

// Bets: one named owner, a kill metric that exists, a model watch entry.
for (const b of D.bets) {
  const w = `bet ${b.id}`;
  need(b, ['name', 'owner', 'status', 'thesis', 'killMetric', 'killRule', 'nextModel'], w);
  if (Array.isArray(b.owner)) err(w, 'owner must be one person, not a list');
  isPerson(b.owner, w, 'owner');
  if (b.actingOwner) isPerson(b.actingOwner, w, 'actingOwner');
  if (!D.metrics.some((m) => m.id === b.killMetric)) err(w, `killMetric "${b.killMetric}" not in metrics`);
  if (!D.models.watch.some((m) => m.id === b.nextModel)) err(w, `nextModel "${b.nextModel}" not in models.watch`);
  if (!D.metrics.some((m) => m.scope === b.id) && !D.metrics.some((m) => m.id === b.killMetric)) err(w, 'no metrics');
}

// Metrics: definition, target, and one person who acts.
const scopes = new Set(['company', ...D.bets.map((b) => b.id), ...D.org.lines.map((l) => l.id)]);
for (const m of D.metrics) {
  const w = `metric ${m.id}`;
  need(m, ['name', 'definition', 'target', 'actor', 'whenMoves', 'source', 'status'], w);
  isPerson(m.actor, w, 'actor');
  if (!scopes.has(m.scope)) err(w, `scope "${m.scope}" is not a bet, line or company`);
}

// Every product line has an owner and at least one metric.
for (const l of D.org.lines) {
  isPerson(l.owner, `line ${l.id}`, 'owner');
  if (l.stance !== 'Stop' && !D.metrics.some((m) => m.scope === l.id) && !D.bets.some((b) => b.lines.includes(l.id)))
    err(`line ${l.id}`, 'no metric and no bet covers it');
}

// Decisions: one owner; decided ones have a date and a decision; open ones have a due date.
const ids = new Set();
for (const d of D.decisions) {
  const w = `decision ${d.id}`;
  if (ids.has(d.id)) err(w, 'duplicate id');
  ids.add(d.id);
  isPerson(d.owner, w, 'owner');
  if (d.status === 'Decided') need(d, ['date', 'decision', 'why'], w);
  else if (d.status === 'Open') need(d, ['due', 'why'], w);
  else err(w, `status must be Decided or Open, got ${d.status}`);
  if (d.tell?.length && !d.forYou) err(w, 'names who to tell but not what changes for them');
}

// Roadmap: dated items have a date, open-ended items name a gate or say why not.
const qs = new Set(D.roadmap.quarters);
for (const i of D.roadmap.items) {
  const w = `roadmap ${i.id}`;
  isPerson(i.owner, w, 'owner');
  if (!D.bets.some((b) => b.id === i.bet)) err(w, `bet "${i.bet}" unknown`);
  if (i.kind === 'dated' && !i.date) err(w, 'dated item needs a date');
  if (!qs.has(i.start) || !qs.has(i.end)) err(w, 'start and end must be roadmap quarters');
  if (i.gate && !D.roadmap.gates.some((g) => g.id === i.gate)) err(w, `gate "${i.gate}" unknown`);
}

// Now / Next / Later: every item lands in exactly one horizon.
for (const i of D.roadmap.items) {
  const n = D.roadmap.horizons.filter((h) => h.quarters.includes(i.start)).length;
  if (n !== 1) err(`roadmap ${i.id}`, `start ${i.start} is in ${n} horizons, expected 1`);
}

// Cadence: every meeting writes something back.
for (const m of D.cadence.meetings) if (!m.writesBack) err(`meeting ${m.id}`, 'must say what is written back');

// Updates: every shipped, coming or cut item has a sell-it status.
const sell = new Set(['Sell it', 'Pilot only', "Don't sell yet", 'Not happening']);
for (const u of D.updates) if (!sell.has(u.sell)) err(`update ${u.title}`, `sell must be one of ${[...sell].join(', ')}`);

// Engineer allocation adds up.
for (const k of ['h1-2027', 'h2-2027', '2028']) {
  const t = D.org.areas.reduce((s, a) => s + a[k], 0);
  if (t !== 13 && k !== '2028') err('org.areas', `${k} totals ${t}, expected 13`);
}

const flags = computeFlags(D);
if (errors.length) {
  console.error(`✗ ${errors.length} rule${errors.length > 1 ? 's' : ''} broken:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${D.bets.length} bets, ${D.metrics.length} metrics, ${D.decisions.length} decisions, ${D.roadmap.items.length} roadmap items. All rules hold.`);
console.log(`  ${flags.length} health flags today (shown on the Team page).`);
