// Shared by the site (app.js) and the scripts (check, digest). No DOM here.

export const FILES = ['org', 'bets', 'metrics', 'roadmap', 'decisions', 'cadence', 'updates', 'models', 'overview'];

export const DAY = 86400000;
export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / DAY);
export const iso = (d) => new Date(d).toISOString().slice(0, 10);

export function personName(org, id) {
  const p = org.people.find((x) => x.id === id);
  return p ? p.name : id;
}

// Health flags computed from the data itself. Same rules as the Team page text.
export function computeFlags(data, today = iso(Date.now())) {
  const flags = [];
  const add = (owner, severity, text, href) => flags.push({ owner, severity, text, href });

  for (const bet of data.bets) {
    if (bet.status === 'Not started') continue;
    const owner = bet.owner;
    if (!bet.lastDemo) add(owner, 'warn', `${bet.name}: no demo logged yet`, `#/bets/${bet.id}`);
    else if (daysBetween(bet.lastDemo, today) > 14) add(owner, 'warn', `${bet.name}: no demo in ${daysBetween(bet.lastDemo, today)} days`, `#/bets/${bet.id}`);

    const hist = [...(bet.statusHistory || []).map((h) => h.status), bet.status];
    const lastTwo = hist.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((s) => s === 'At risk')) add(owner, 'bad', `${bet.name}: at risk two weeks running`, `#/bets/${bet.id}`);
    if (bet.status === 'Off track') add(owner, 'bad', `${bet.name}: off track`, `#/bets/${bet.id}`);

    const ms = data.metrics.filter((m) => m.scope === bet.id);
    if (ms.length && ms.every((m) => m.status === 'No baseline')) add(owner, 'warn', `${bet.name}: no metric has a baseline yet`, `#/metrics?scope=${bet.id}`);
  }

  for (const m of data.metrics) {
    if (m.status !== 'No baseline' && m.updated && daysBetween(m.updated, today) > 14)
      add(m.actor, 'warn', `${m.name}: not updated in ${daysBetween(m.updated, today)} days`, `#/metrics`);
    if (m.status === 'Below target') add(m.actor, 'warn', `${m.name} below target (${m.current} against ${m.target})`, `#/metrics`);
  }

  for (const d of data.decisions) {
    if (d.status === 'Open' && d.due && d.due < today)
      add(d.owner, 'bad', `Decision past due: ${d.title} (due ${d.due})`, `#/decisions`);
  }
  return flags;
}

// Bet types, in the order the overview shows them. Only 'Bet' is numbered (Bet 1, Bet 2).
export const BET_TYPES = ['Bet', 'Protect', 'Makes it possible', 'Option'];
export const BET_STATUSES = ['No data yet', 'Not started', 'On track', 'At risk', 'Off track'];
export const betLabel = (bets, b) => (b.type === 'Bet' ? `Bet ${bets.filter((x) => x.type === 'Bet').indexOf(b) + 1}` : b.type);

// A metric has a measured number only if it has a value, a baseline, and isn't an estimate.
export const isMeasured = (m) => !!m && m.current != null && m.current !== '' && m.status !== 'No baseline' && !m.estimate;

export function statusTone(s) {
  return {
    'On track': 'good', 'Shipped': 'good', 'Decided': 'good', 'Sell it': 'good', 'Invest': 'good',
    'At risk': 'warn', 'Below target': 'warn', 'Open': 'warn', 'Pilot only': 'accent', 'Exploring': 'accent', 'In progress': 'accent', 'Defend': 'accent', 'Gated': 'accent', 'Hold': 'warn', 'Fold in': 'warn',
    'Off track': 'bad', 'Blocked': 'bad', 'Not happening': 'bad', 'Stop': 'bad', 'Cut': 'bad',
    "Don't sell yet": '', 'Not started': '', 'No data yet': '', 'No baseline': '', 'Planned': '', 'Coming': 'accent'
  }[s] ?? '';
}
