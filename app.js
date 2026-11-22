import { FILES, computeFlags, personName, statusTone, iso, daysBetween } from './lib.js';

const $app = document.getElementById('app');
let D = null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pill = (s, extra = '') => `<span class="pill ${statusTone(s)} ${extra}">${esc(s)}</span>`;
const who = (id) => esc(personName(D.org, id));
const fmtDate = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const betName = (id) => D.bets.find((b) => b.id === id)?.name ?? id;
const lineName = (id) => D.org.lines.find((l) => l.id === id)?.name ?? id;
const scopeName = (s) => (s === 'company' ? 'Company' : D.bets.find((b) => b.id === s)?.name ?? lineName(s));
const today = iso(Date.now());

const ROUTES = [
  ['', 'Overview', overview],
  ['roadmap', 'Roadmap', roadmap],
  ['bets', 'Bets', bets],
  ['lines', 'Product lines', lines],
  ['metrics', 'Metrics', metrics],
  ['decisions', 'Decisions', decisions],
  ['team', 'Team', team],
  ['cadence', 'Cadence', cadence],
  ['updates', 'Updates', updates],
  ['models', 'Model watch', models],
  ['plan', 'Plan and people', plan]
];

async function load() {
  const parts = await Promise.all(FILES.map((f) => fetch(`data/${f}.json`, { cache: 'no-cache' }).then((r) => r.json())));
  D = Object.fromEntries(FILES.map((f, i) => [f, parts[i]]));
  D.flags = computeFlags(D, today);
  document.getElementById('asof').textContent = `Data as of ${fmtDate(D.org.asOf)}`;
  route();
}

function route() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const [base, id] = path.split('/');
  const params = new URLSearchParams(query || '');
  const r = ROUTES.find((x) => x[0] === base) ?? ROUTES[0];
  document.getElementById('nav').innerHTML = ROUTES.map(([p, label]) => `<a href="#/${p}" class="${p === r[0] ? 'on' : ''}">${label}</a>`).join('');
  $app.innerHTML = r[2](id, params);
  document.title = r[0] ? `${r[1]} · Siena Product OS` : 'Siena Product OS';
  window.scrollTo(0, 0);
  bindFilters();
}

/* ---------- Overview ---------- */
function overview() {
  const c = D.org.company;
  const arrPct = (c.arrNow / 50) * 100;
  const openDecisions = D.decisions.filter((d) => d.status === 'Open').sort((a, b) => a.due.localeCompare(b.due));
  const recent = D.decisions.filter((d) => d.status === 'Decided').slice(0, 4);
  const nextGate = D.roadmap.gates.find((g) => g.date >= today);
  return `
  <h1>How Siena's product org runs</h1>
  <p class="lead">Five bets, one owner each, every number with a target and a person who acts when it moves. Open this page on Monday and you know where things stand.</p>

  <div class="grid g3">
    <div class="card">
      <div class="stat-label">ARR, estimated</div>
      <div class="stat">$${c.arrNow}M</div>
      <div class="progress"><span style="width:${arrPct}%"></span></div>
      <div class="ticks"><span>Now</span><span>$25M Dec 2027</span><span>$50M Dec 2028</span></div>
    </div>
    <div class="card">
      <div class="stat-label">Next gate</div>
      <div class="stat">${nextGate ? fmtDate(nextGate.date) : 'None'}</div>
      <p class="small muted" style="margin-top:8px">${nextGate ? `${esc(nextGate.name)}. ${daysBetween(today, nextGate.date)} days away.` : ''} <a href="#/roadmap">Criteria</a></p>
    </div>
    <div class="card">
      <div class="stat-label">Needs attention</div>
      <div class="stat">${D.flags.length} flags</div>
      <p class="small muted" style="margin-top:8px">${openDecisions.length} open decisions. Flags come from the data, not from status reports. <a href="#/team">See by PM</a></p>
    </div>
  </div>

  <h2>Bets</h2>
  <div class="table-wrap"><table>
    <thead><tr><th>Bet</th><th>Owner</th><th>Status</th><th>Kill metric</th><th>Target</th><th>Now</th><th>Engineers</th></tr></thead>
    <tbody>${D.bets.map((b) => {
      const k = D.metrics.find((m) => m.id === b.killMetric);
      return `<tr>
        <td><a href="#/bets/${b.id}"><b>${esc(b.name)}</b></a><div class="tag">${esc(b.kind)}</div></td>
        <td>${who(b.owner)}${b.actingOwner ? `<div class="tag">Acting: ${who(b.actingOwner)}</div>` : ''}</td>
        <td>${pill(b.status)}</td>
        <td>${esc(k?.name)}</td>
        <td class="small">${esc(k?.target)}</td>
        <td class="small">${k?.current ? esc(k.current) : '<span class="faint">No baseline</span>'}</td>
        <td class="small">${esc(b.engineers)}</td></tr>`;
    }).join('')}</tbody></table></div>

  <div class="two" style="margin-top:12px">
    <div class="card">
      <h3>Open decisions</h3>
      ${openDecisions.map((d) => `<div class="flag"><span class="dot ${d.due < today ? 'bad' : ''}"></span><div><b>${esc(d.title)}</b><div class="tag">${who(d.owner)} · due ${fmtDate(d.due)}</div></div></div>`).join('')}
      <p class="small" style="margin:8px 0 0"><a href="#/decisions">All decisions</a></p>
    </div>
    <div class="card">
      <h3>Recently decided</h3>
      ${recent.map((d) => `<div class="flag"><span class="dot good"></span><div><b>${esc(d.title)}</b><div class="tag">${fmtDate(d.date)} · ${who(d.owner)}</div></div></div>`).join('')}
      <p class="small" style="margin:8px 0 0"><a href="#/updates">What changes for sales, deployment and CS</a></p>
    </div>
  </div>

  <h2>This week</h2>
  <div class="grid g3">
    ${D.cadence.meetings.filter((m) => m.rhythm === 'Weekly').map((m) => `
      <div class="card"><div class="card-head"><h3>${esc(m.name)}</h3></div>
      <p class="small muted">${esc(m.when)}</p>
      <p class="small"><b>Decides:</b> ${esc(m.decides)}</p>
      <p class="small" style="margin:0"><b>Writes back:</b> ${esc(m.writesBack)}</p></div>`).join('')}
  </div>`;
}

/* ---------- Roadmap ---------- */
function roadmap() {
  const R = D.roadmap;
  const qs = R.quarters;
  const col = (q) => qs.indexOf(q) + 2;
  const gateQ = { '2027-04-15': 'Q2 2027', '2027-09-15': 'Q3 2027' };
  const rows = D.bets.map((b) => {
    const items = R.items.filter((i) => i.bet === b.id);
    return `<div class="tl-bet"><a href="#/bets/${b.id}">${esc(b.name)}</a> <span class="tag">${who(b.owner)}</span></div>` +
      items.map((i) => {
        const cls = [i.kind === 'open' ? 'open' : '', i.status === 'Shipped' ? 'shipped' : '', i.status === 'Blocked' ? 'blocked' : ''].join(' ');
        const label = i.kind === 'dated' ? `${fmtDate(i.date).replace(/, \d{4}$/, '')}` : (i.gate ? `held to ${R.gates.find((g) => g.id === i.gate)?.name.split(':')[0]}` : 'no date, reviewed monthly');
        return `<div class="tl-label"><span class="tl-title">${esc(i.title)}</span><span class="tag">${esc(i.status)} · ${who(i.owner)}${i.statusNote ? ` · ${esc(i.statusNote)}` : ''}</span></div>
          <div class="tl-bar ${cls}" style="grid-column:${col(i.start)} / ${col(i.end) + 1}" title="${esc(i.title)}">${esc(label)}</div>`;
      }).join('');
  }).join('');

  return `
  <h1>Roadmap</h1>
  <p class="lead">${esc(R.rule)}</p>
  <div class="legend">
    <span><span class="sw"></span>Dated: known destination, slip is news</span>
    <span><span class="sw open"></span>Open-ended: no honest date, held to a gate</span>
    <span><span class="sw shipped"></span>Shipped</span>
  </div>
  <div class="tl-scroll"><div class="tl" style="--cols:${qs.length}">
    <div class="tl-h">Work</div>${qs.map((q) => `<div class="tl-h">${q}${Object.entries(gateQ).filter(([, v]) => v === q).map(([d]) => `<div class="tl-gate">Gate ${d === '2027-04-15' ? 1 : 2} · ${fmtDate(d).replace(/, \d{4}$/, '')}</div>`).join('')}</div>`).join('')}
    ${rows}
  </div></div>

  <h2>Gates</h2>
  <p class="section-note">Open-ended work keeps going only if its gate passes. Each gate says what happens if it fails, written before we know the answer.</p>
  <div class="grid g2">${R.gates.map((g) => `
    <div class="card gate-card">
      <div class="card-head"><h3>${esc(g.name)}</h3><span class="pill accent">${fmtDate(g.date)}</span></div>
      <p class="tag">Owner: ${who(g.owner)}</p>
      <ul class="list small">${g.criteria.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="small"><b>Pass:</b> ${esc(g.pass)}</p>
      <p class="small" style="margin:0"><b>Fail:</b> ${esc(g.fail)}</p>
    </div>`).join('')}</div>

  <h2>What we refuse to build</h2>
  <div class="table-wrap"><table>
    <thead><tr><th>Not building</th><th>Why</th><th>What would change our mind</th></tr></thead>
    <tbody>${R.refused.map((r) => `<tr><td><b>${esc(r.what)}</b></td><td>${esc(r.why)}</td><td class="small muted">${esc(r.revisit)}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

/* ---------- Bets ---------- */
function bets(id) {
  if (id) return betDetail(id);
  return `
  <h1>Bets</h1>
  <p class="lead">Five bets. Three get engineers now, one is a dated delivery bet, one waits for a gate. Each has one owner and one number that would kill it.</p>
  <div class="grid g2">${D.bets.map((b) => {
    const k = D.metrics.find((m) => m.id === b.killMetric);
    return `<a class="card" href="#/bets/${b.id}">
      <div class="card-head"><h3>${esc(b.name)}</h3>${pill(b.status)}</div>
      <p class="tag">${who(b.owner)}${b.actingOwner ? ` (acting: ${who(b.actingOwner)})` : ''} · ${esc(b.kind)} · ${esc(b.engineers)} engineers</p>
      <p class="small">${esc(b.thesis)}</p>
      <p class="small muted" style="margin:0"><b>Kill metric:</b> ${esc(k?.name)}. ${esc(b.killRule)}</p>
    </a>`;
  }).join('')}</div>`;
}

function betDetail(id) {
  const b = D.bets.find((x) => x.id === id);
  if (!b) return `<p>Unknown bet. <a href="#/bets">All bets</a></p>`;
  const ms = D.metrics.filter((m) => m.scope === b.id);
  const mw = D.models.watch.find((w) => w.id === b.nextModel);
  const ds = D.decisions.filter((d) => d.bet === b.id);
  const items = D.roadmap.items.filter((i) => i.bet === b.id);
  const flags = D.flags.filter((f) => f.href === `#/bets/${b.id}` || f.href === `#/metrics?scope=${b.id}`);
  return `
  <a class="back" href="#/bets">← All bets</a>
  <div class="card-head"><h1>${esc(b.name)}</h1>${pill(b.status)}</div>
  <p class="lead">${esc(b.thesis)}</p>

  <div class="two">
    <div class="card"><dl class="kv">
      <dt>Owner</dt><dd>${who(b.owner)}${b.actingOwner ? ` (acting: ${who(b.actingOwner)})` : ''}</dd>
      <dt>Kind</dt><dd>${esc(b.kind)}</dd>
      <dt>Engineers</dt><dd>${esc(b.engineers)}</dd>
      <dt>Product lines</dt><dd>${b.lines.map(lineName).map(esc).join(', ')}</dd>
      <dt>ARR</dt><dd>${esc(b.arr)}</dd>
      <dt>Last demo</dt><dd>${b.lastDemo ? fmtDate(b.lastDemo) : '<span class="faint">None logged</span>'}</dd>
      <dt>Status note</dt><dd>${esc(b.statusNote)}</dd>
      ${b.build ? `<dt>Build</dt><dd>${esc(b.build.label)}</dd>` : ''}
    </dl></div>
    <div class="card"><dl class="kv">
      <dt>Customer gets</dt><dd>${esc(b.customerGets)}</dd>
      <dt>Siena gets</dt><dd>${esc(b.sienaGets)}</dd>
      <dt>For whom</dt><dd>${esc(b.forWhom)}</dd>
      <dt>Why it holds</dt><dd>${esc(b.moat)}</dd>
      <dt>Kill rule</dt><dd><b>${esc(b.killRule)}</b></dd>
    </dl></div>
  </div>

  ${flags.length ? `<div class="card" style="margin-top:12px"><h3>Flags</h3>${flags.map((f) => `<div class="flag"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div>${esc(f.text)}</div></div>`).join('')}</div>` : ''}

  <h2>Metrics</h2>
  ${metricTable(ms)}

  <h2>Roadmap</h2>
  <div class="table-wrap"><table><thead><tr><th>Item</th><th>Kind</th><th>When</th><th>Owner</th><th>Status</th></tr></thead><tbody>
  ${items.map((i) => `<tr><td>${esc(i.title)}${i.statusNote ? `<div class="tag">${esc(i.statusNote)}</div>` : ''}</td><td>${i.kind === 'dated' ? 'Dated' : 'Open-ended'}</td><td class="small">${i.kind === 'dated' ? fmtDate(i.date) : `${esc(i.start)} to ${esc(i.end)}${i.gate ? `, after ${esc(D.roadmap.gates.find((g) => g.id === i.gate)?.name.split(':')[0])}` : ''}`}</td><td class="small">${who(i.owner)}</td><td>${pill(i.status)}</td></tr>`).join('')}
  </tbody></table></div>

  ${mw ? `<h2>If the next model ships</h2>
  <div class="card"><dl class="kv">
    <dt>What would hurt it</dt><dd>${esc(mw.kills)}</dd>
    <dt>Early signal</dt><dd>${esc(mw.signal)}</dd>
    <dt>Our response</dt><dd>${esc(mw.response)}</dd>
    <dt>How models help</dt><dd>${esc(mw.helps)}</dd>
    <dt>Confidence it holds</dt><dd>${pill(mw.confidence)}</dd>
  </dl></div>` : ''}

  <h2>Decisions</h2>
  ${ds.length ? decisionList(ds) : '<p class="empty">None yet.</p>'}`;
}

/* ---------- Product lines ---------- */
function lines() {
  const L = D.org.lines;
  return `
  <h1>Product lines</h1>
  <p class="lead">Six lines today. One gets real investment, one is defended, one waits for a gate, and three get less: Intelligence folds into the record, Social publishing is frozen, and the revenue bets with no customers stop.</p>
  <div class="table-wrap"><table>
    <thead><tr><th>Line</th><th>Stance</th><th>Owner</th><th class="num">H1 2027</th><th class="num">H2 2027</th><th class="num">2028</th><th>Kept number</th></tr></thead>
    <tbody>${L.map((l) => {
      const ms = D.metrics.filter((m) => m.scope === l.id);
      return `<tr><td><b>${esc(l.name)}</b></td><td>${pill(l.stance)}</td><td>${who(l.owner)}</td>
        <td class="num">${l.engineers['h1-2027']}</td><td class="num">${l.engineers['h2-2027']}</td><td class="num">${l.engineers['2028']}</td>
        <td class="small">${ms.map((m) => esc(m.name)).join(', ') || '<span class="faint">None</span>'}</td></tr>`;
    }).join('')}</tbody>
  </table></div>
  <p class="small muted" style="margin-top:6px">Engineers by line. The customer record and deployment tooling are platform work, so they carry 4 of the 13 engineers outside these lines. See <a href="#/plan">Plan and people</a>.</p>

  <div class="grid g2" style="margin-top:16px">${L.map((l) => `
    <div class="card">
      <div class="card-head"><h3>${esc(l.name)}</h3>${pill(l.stance)}</div>
      <p class="small">${esc(l.why)}</p>
      <p class="small"><b>Gets less attention:</b> ${esc(l.lessAttention)}</p>
      <p class="small" style="margin:0"><b>What would change our mind:</b> ${esc(l.changeMind)}</p>
    </div>`).join('')}</div>`;
}

/* ---------- Metrics ---------- */
function metricTable(ms) {
  if (!ms.length) return '<p class="empty">No metrics.</p>';
  return `<div class="table-wrap"><table>
    <thead><tr><th>Metric</th><th>Definition</th><th>Target</th><th>Now</th><th>Who acts</th><th>When it moves</th></tr></thead>
    <tbody>${ms.map((m) => `<tr>
      <td><b>${esc(m.name)}</b>${m.kill ? ' <span class="pill bad">kill</span>' : ''}<div class="tag">${esc(scopeName(m.scope))}</div></td>
      <td class="small">${esc(m.definition)}<div class="tag">Source: ${esc(m.source)}</div></td>
      <td class="small">${esc(m.target)}</td>
      <td class="small">${m.current ? esc(m.current) : ''} ${pill(m.status)}${m.currentNote ? `<div class="tag">${esc(m.currentNote)}</div>` : ''}</td>
      <td class="small">${who(m.actor)}</td>
      <td class="small">${esc(m.whenMoves)}</td></tr>`).join('')}</tbody></table></div>`;
}

function metrics(_, params) {
  const scope = params.get('scope') || 'all';
  const groups = [['all', 'All'], ['company', 'Company'], ...D.bets.map((b) => [b.id, b.name.split(' ').slice(0, 2).join(' ')]), ...D.org.lines.filter((l) => D.metrics.some((m) => m.scope === l.id)).map((l) => [l.id, l.name.split(' (')[0]])];
  const ms = scope === 'all' ? D.metrics : D.metrics.filter((m) => m.scope === scope);
  const nb = D.metrics.filter((m) => m.status === 'No baseline').length;
  return `
  <h1>Metrics</h1>
  <p class="lead">Every number we track, how it's defined, the target, and the one person who acts when it moves. ${nb} of ${D.metrics.length} have no baseline yet; filling them is December's work. Shopping numbers come from build and eval traffic until pilots start.</p>
  <div class="filters">${groups.map(([k, label]) => `<button data-href="#/metrics${k === 'all' ? '' : '?scope=' + k}" class="${k === scope ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>
  ${metricTable(ms)}`;
}

/* ---------- Decisions ---------- */
function decisionList(ds) {
  return `<div class="grid">${ds.map((d) => `
    <div class="card">
      <div class="card-head"><h3>${esc(d.title)}</h3>${pill(d.status)}</div>
      <p class="tag">${d.date ? fmtDate(d.date) : `Due ${fmtDate(d.due)}`} · ${who(d.owner)}${d.bet ? ` · <a href="#/bets/${d.bet}">${esc(betName(d.bet))}</a>` : ''}</p>
      ${d.decision ? `<p class="small"><b>Decision:</b> ${esc(d.decision)}</p>` : ''}
      <p class="small"><b>Why:</b> ${esc(d.why)}</p>
      ${d.rejected ? `<p class="small"><b>Rejected:</b> ${esc(d.rejected)}</p>` : ''}
      ${d.options ? `<p class="small"><b>Options:</b> ${d.options.map(esc).join(' · ')}</p>` : ''}
      ${d.revisit ? `<p class="small muted"><b>Revisit if:</b> ${esc(d.revisit)}</p>` : ''}
      ${d.forYou ? `<p class="small" style="margin:0"><b>For ${d.tell.map(esc).join(', ') || 'everyone'}:</b> ${esc(d.forYou)}</p>` : ''}
    </div>`).join('')}</div>`;
}

function decisions(_, params) {
  const f = params.get('status') || 'all';
  const ds = D.decisions.filter((d) => f === 'all' || d.status === f);
  return `
  <h1>Decisions</h1>
  <p class="lead">Every call, with one owner, what we rejected, and what would make us revisit it. Open decisions have a due date; past due shows up as a flag on the owner.</p>
  <div class="filters">${['all', 'Open', 'Decided'].map((k) => `<button data-href="#/decisions${k === 'all' ? '' : '?status=' + k}" class="${k === f ? 'on' : ''}">${k === 'all' ? 'All' : k}</button>`).join('')}</div>
  ${decisionList(ds)}`;
}

/* ---------- Team ---------- */
function team() {
  const pms = D.org.people.filter((p) => p.id.startsWith('pm-') || p.id.startsWith('dep-') || p.id === 'head-product');
  const S = D.cadence.signals;
  return `
  <h1>Team</h1>
  <p class="lead">What each PM owns, the numbers they act on, and the flags Product OS raises from the data. A flag is a prompt for a conversation that week, not a grade.</p>
  <div class="grid g2">${pms.map((p) => {
    const ownBets = D.bets.filter((b) => b.owner === p.id || b.actingOwner === p.id);
    const ownLines = D.org.lines.filter((l) => l.owner === p.id);
    const ms = D.metrics.filter((m) => m.actor === p.id);
    const fl = D.flags.filter((f) => f.owner === p.id);
    return `<div class="card">
      <div class="card-head"><h3>${esc(p.name)}</h3>${fl.length ? `<span class="pill ${fl.some((f) => f.severity === 'bad') ? 'bad' : 'warn'}">${fl.length} flag${fl.length > 1 ? 's' : ''}</span>` : '<span class="pill good">No flags</span>'}</div>
      <p class="tag">${esc(p.role)}</p>
      <p class="small">${esc(p.owns)}</p>
      ${ownBets.length ? `<p class="small"><b>Bets:</b> ${ownBets.map((b) => `<a href="#/bets/${b.id}">${esc(b.name)}</a>${b.actingOwner === p.id ? ' (acting)' : ''}`).join(', ')}</p>` : ''}
      ${ownLines.length ? `<p class="small"><b>Lines:</b> ${ownLines.map((l) => esc(l.name)).join(', ')}</p>` : ''}
      ${ms.length ? `<p class="small"><b>Acts on:</b> ${ms.map((m) => esc(m.name)).join(', ')}</p>` : ''}
      ${fl.map((f) => `<div class="flag"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div>${esc(f.text)}</div></div>`).join('')}
    </div>`;
  }).join('')}</div>

  <h2>${esc(D.cadence.review.title)}</h2>
  <div class="card"><ul class="list">${D.cadence.review.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>

  <h2>${esc(S.title)}</h2>
  <p class="section-note">${esc(S.intro)}</p>
  <div class="table-wrap"><table><thead><tr><th>Flag</th><th>Why it matters</th></tr></thead>
  <tbody>${S.list.map((x) => `<tr><td><b>${esc(x.flag)}</b></td><td>${esc(x.why)}</td></tr>`).join('')}</tbody></table></div>
  <p class="small" style="margin-top:10px"><b>What happens next:</b> ${esc(S.action)}</p>

  <h2>${esc(D.cadence.deployment.title)}</h2>
  <div class="card"><ul class="list">${D.cadence.deployment.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

/* ---------- Cadence ---------- */
function cadence() {
  const C = D.cadence;
  const groups = ['Weekly', 'Monthly', 'Quarterly', 'On every major model release'];
  return `
  <h1>Cadence</h1>
  <p class="lead">${esc(C.principle)}</p>
  ${groups.map((g) => {
    const ms = C.meetings.filter((m) => m.rhythm === g);
    return `<h2>${esc(g)}</h2><div class="table-wrap"><table>
      <thead><tr><th>Meeting</th><th>Who</th><th>Comes in</th><th>Decides</th><th>Written back to Product OS</th></tr></thead>
      <tbody>${ms.map((m) => `<tr>
        <td><b>${esc(m.name)}</b><div class="tag">${esc(m.when)}</div></td>
        <td class="small">${m.who.map((w) => (D.org.people.some((p) => p.id === w) ? who(w) : esc(w))).join(', ')}</td>
        <td class="small">${esc(m.input)}</td>
        <td class="small">${esc(m.decides)}</td>
        <td class="small">${esc(m.writesBack)}</td></tr>`).join('')}</tbody></table></div>`;
  }).join('')}`;
}

/* ---------- Updates ---------- */
function updates(_, params) {
  const f = params.get('type') || 'all';
  const us = [...D.updates].filter((u) => f === 'all' || u.type === f).sort((a, b) => (a.type === 'Coming' && b.type === 'Coming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  const C = D.cadence.comms;
  return `
  <h1>Updates</h1>
  <p class="lead">For sales, deployment and CS: what shipped, what's coming and what got cut, with whether you can sell it. Posted to #product-updates every Friday.</p>
  <div class="filters">${['all', 'Shipped', 'Coming', 'Cut'].map((k) => `<button data-href="#/updates${k === 'all' ? '' : '?type=' + k}" class="${k === f ? 'on' : ''}">${k === 'all' ? 'All' : k}</button>`).join('')}</div>
  <div class="table-wrap"><table>
    <thead><tr><th>Date</th><th>What</th><th>Line</th><th>Can I sell it?</th><th>What changes for you</th></tr></thead>
    <tbody>${us.map((u) => `<tr><td class="small" style="white-space:nowrap">${pill(u.type)}<div class="tag">${fmtDate(u.date)}</div></td><td><b>${esc(u.title)}</b></td><td class="small">${esc(lineName(u.line))}</td><td>${pill(u.sell)}</td><td class="small">${esc(u.forYou)}</td></tr>`).join('')}</tbody>
  </table></div>
  <h2>${esc(C.title)}</h2>
  <div class="card"><ul class="list">${C.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

/* ---------- Model watch ---------- */
function models() {
  const M = D.models;
  return `
  <h1>Model watch</h1>
  <p class="lead">${esc(M.rule)}</p>
  <div class="table-wrap"><table>
    <thead><tr><th>Bet</th><th>What the next model would have to do</th><th>Early signal</th><th>Our response</th><th>Holds?</th></tr></thead>
    <tbody>${M.watch.map((w) => `<tr><td><a href="#/bets/${w.bet}"><b>${esc(betName(w.bet))}</b></a></td><td class="small">${esc(w.kills)}</td><td class="small">${esc(w.signal)}</td><td class="small">${esc(w.response)}</td><td>${pill(w.confidence)}</td></tr>`).join('')}</tbody>
  </table></div>
  <p class="small muted" style="margin-top:6px">Holds? is our confidence the bet keeps its value through the next two releases. Support is Low on purpose: simple tickets are already going free.</p>
  <h2>Release log</h2>
  <div class="table-wrap"><table><thead><tr><th>Date</th><th>Release</th><th>Result</th><th>Action</th></tr></thead>
  <tbody>${M.releases.map((r) => `<tr><td class="small">${fmtDate(r.date)}</td><td><b>${esc(r.model)}</b></td><td class="small">${esc(r.result)}</td><td class="small">${esc(r.action)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- Plan and people ---------- */
function plan() {
  const O = D.org;
  const tot = (k) => O.areas.reduce((s, a) => s + a[k], 0);
  return `
  <h1>Plan and people</h1>
  <p class="lead">How the bets add up to $25M and then $50M, where the 13 engineers go, and the numbers we assumed. ${esc(O.company.fiscalYearNote)}</p>

  <h2>ARR bridge ($M)</h2>
  <div class="table-wrap"><table><thead><tr><th>Period</th><th>Source</th><th class="num">Added</th><th class="num">Running</th><th>Assumption</th></tr></thead>
  <tbody>${O.plan.map((p) => `<tr><td>${esc(p.period)}</td><td>${esc(p.source)}</td><td class="num">${p.added == null ? '' : '+' + p.added.toFixed(2)}</td><td class="num"><b>${p.running.toFixed(1)}</b></td><td class="small muted">${esc(p.assumption)}</td></tr>`).join('')}</tbody></table></div>
  <p class="section-note" style="margin-top:8px">${esc(O.planNote)}</p>

  <h2>Engineers by area</h2>
  <div class="table-wrap"><table><thead><tr><th>Area</th><th class="num">H1 2027</th><th class="num">H2 2027</th><th class="num">2028</th></tr></thead>
  <tbody>${O.areas.map((a) => `<tr><td>${esc(a.name)}</td><td class="num">${a['h1-2027']}</td><td class="num">${a['h2-2027']}</td><td class="num">${a['2028']}</td></tr>`).join('')}
  <tr><td><b>Total</b></td><td class="num"><b>${tot('h1-2027')}</b></td><td class="num"><b>${tot('h2-2027')}</b></td><td class="num"><b>${tot('2028')}</b></td></tr></tbody></table></div>
  <p class="section-note" style="margin-top:8px">${esc(O.areaNote)} Four platform PMs, three deployment PMs and a lead.</p>

  <h2>Assumptions</h2>
  <p class="section-note">We don't have Siena's numbers. These are ours. The ones marked first are what we'd ask for in week one, because each one sets a target on this site.</p>
  <div class="table-wrap"><table><thead><tr><th>Assumption</th><th>Value used</th><th>Ask first</th></tr></thead>
  <tbody>${O.assumptions.map((a) => `<tr><td>${esc(a.item)}</td><td class="small">${esc(a.value)}</td><td>${a.askFirst ? '<span class="pill warn">Ask first</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

function bindFilters() {
  $app.querySelectorAll('.filters button').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.href; }));
}

window.addEventListener('hashchange', route);
load().catch((e) => { $app.innerHTML = `<p>Couldn't load data: ${esc(e.message)}</p>`; });
