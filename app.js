import { FILES, computeFlags, personName, statusTone, iso } from './lib.js';

const $app = document.getElementById('app');
let D = null;
const today = iso(Date.now());

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (s) => `<span class="chip ${statusTone(s)}">${esc(s)}</span>`;
const fmt = (d, year = true) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', year ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }) : '');
const bet = (id) => D.bets.find((b) => b.id === id);
const line = (id) => D.org.lines.find((l) => l.id === id);
const betTag = (id) => { const b = bet(id); return b ? `<a class="tag c-${b.color}" href="#/bets/${b.id}">${esc(b.short)}</a>` : ''; };
const initials = (name) => { const w = name.replace(/\(.*\)/, '').trim().split(/\s+/); return (/^(PM|lead|of|Engineering)$/.test(w[1] || '') || w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase(); };
const who = (id) => { const n = personName(D.org, id); return `<span class="who"><span class="avatar">${esc(initials(n))}</span>${esc(n)}</span>`; };
const scopeLabel = (s) => (s === 'company' ? 'Company' : bet(s)?.short ?? line(s)?.name.split(' (')[0] ?? s);
const scopeTag = (s) => (bet(s) ? betTag(s) : `<span class="tag c-${s === 'company' ? 'violet' : 'peach'}" style="opacity:.85">${esc(scopeLabel(s))}</span>`);
const italic = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

const ROUTES = [
  ['', 'Overview', overview],
  ['roadmap', 'Roadmap', roadmap],
  ['bets', 'Bets', bets],
  ['metrics', 'Metrics', metrics],
  ['decisions', 'Decisions', decisions],
  ['team', 'Team', team],
  ['updates', 'Updates', updates]
];

async function load() {
  const parts = await Promise.all(FILES.map((f) => fetch(`data/${f}.json`, { cache: 'no-cache' }).then((r) => r.json())));
  D = Object.fromEntries(FILES.map((f, i) => [f, parts[i]]));
  D.flags = computeFlags(D, today);
  document.getElementById('asof').textContent = `Updated ${fmt(D.org.asOf)}`;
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
  $app.querySelectorAll('[data-href]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.href; }));
}

const pageHead = (title, sub, right = '') => `<div class="page-head"><div><h1>${esc(title)}</h1><p>${sub}</p></div>${right}</div>`;
const toolbar = (opts, current, base, key) => `<div class="toolbar">${opts.map(([k, label]) => k === '|' ? '<span class="sep"></span>' : `<button data-href="${base}${k === 'all' ? '' : `?${key}=${k}`}" class="${k === current ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;

/* ---------- Overview (editorial) ---------- */
function overview() {
  const O = D.overview, org = D.org;
  const plan = org.plan.filter((p) => p.added);
  const fy = (y) => plan.filter((p) => p.period === y).map((p) => `<li><b>+$${p.added.toFixed(1)}M</b> from ${esc(p.source.toLowerCase())}. <span class="note">${esc(p.assumption)}.</span></li>`).join('');
  const h1 = org.areas.map((a) => `${a['h1-2027']} on ${a.name.replace(' (DM capture)', '')}`).filter((s) => !s.startsWith('0 ')).join(', ');
  return `<article class="ed">
    <div class="ed-kicker">${esc(O.kicker)}</div>
    <h1>${italic(O.title)}</h1>
    <p class="ed-dek">${esc(O.dek)}</p>
    <div class="ed-byline"><span>${esc(O.author)}</span><span>${fmt(org.asOf)}</span><span>${esc(O.readTime)}</span></div>

    <p class="first">${esc(O.argument[0])}</p>
    <p>${esc(O.argument[1])}</p>
    <div class="figures">
      <div><b>$${org.company.arrNow}M</b><span>ARR today, est.</span></div>
      <div><b>$25M</b><span>Dec 2027</span></div>
      <div><b>$50M</b><span>Dec 2028</span></div>
    </div>
    <div class="pull">${esc(O.pull)}</div>

    <h2><span class="n">01</span>Five bets</h2>
    <p>${esc(O.betsIntro)}</p>
    ${D.bets.map((b, i) => `<div class="bet-essay">
      <div class="idx">${i + 1}</div>
      <div>
        <h3><a href="#/bets/${b.id}">${esc(b.name)}</a></h3>
        <div class="meta">${esc(personName(org, b.owner))} · ${esc(b.status)} · ${esc(b.engineers)} engineers</div>
        <p>${esc(b.thesis)}</p>
        <p><i>Stops if:</i> ${esc(b.killRule)}</p>
      </div></div>`).join('')}

    <h2><span class="n">02</span>Where the money comes from</h2>
    <p>${esc(O.moneyIntro)}</p>
    <p><b>FY27, $8M to about $25M</b></p><ul>${fy('FY27')}</ul>
    <p><b>FY28, $25M to about $50M</b></p><ul>${fy('FY28')}</ul>
    <p>${esc(O.moneyRisk)}</p>
    <p>We hold engineering at today's 13 through 2027: ${esc(h1)} in the first half. Four platform PMs, three deployment PMs and a lead.</p>

    <h2><span class="n">03</span>What we won't build</h2>
    <p>${esc(O.refuseIntro)}</p>
    <ul>${D.roadmap.refused.map((r) => `<li><b>${esc(r.what)}.</b> ${esc(r.why)}</li>`).join('')}</ul>

    <h2><span class="n">04</span>If the next model ships</h2>
    <p>${esc(O.modelsIntro)}</p>
    <ul>${D.models.watch.map((w) => `<li><b>${esc(bet(w.bet).short)}, holds: ${esc(w.confidence.toLowerCase())}.</b> ${esc(w.kills.split('. ')[0])}. We'd respond: ${esc(w.response.split('. ')[0].toLowerCase())}.</li>`).join('')}</ul>

    <h2><span class="n">05</span>How we run</h2>
    <p>${esc(O.runIntro)}</p>
    <ul>${D.cadence.meetings.filter((m) => !m.name.includes('PM quarter')).map((m) => `<li><b>${esc(m.name)}</b> (${esc(m.when.split(',')[0].toLowerCase())}). ${esc(m.decides)}</li>`).join('')}</ul>
    <p class="note">Owners, numbers and the week-to-week view live in <a href="#/roadmap">Roadmap</a>, <a href="#/metrics">Metrics</a> and <a href="#/team">Team</a>.</p>

    <h2><span class="n">06</span>What we assumed</h2>
    <p>${esc(O.assumedIntro)}</p>
    <ul>${org.assumptions.filter((a) => a.askFirst).map((a) => `<li><b>${esc(a.item)}:</b> ${esc(a.value)}.</li>`).join('')}</ul>
    <div class="ed-end">§</div>
  </article>`;
}

/* ---------- Roadmap: Now / Next / Later ---------- */
function roadmap(_, params) {
  const R = D.roadmap;
  const f = params.get('bet') || 'all';
  const items = R.items.filter((i) => f === 'all' || i.bet === f);
  const lane = (h) => {
    const its = items.filter((i) => h.quarters.includes(i.start)).sort((a, b) => (a.status === 'Shipped') - (b.status === 'Shipped') || (a.date || a.start).localeCompare(b.date || b.start));
    const g = h.gate && R.gates.find((x) => x.id === h.gate);
    return `<section class="lane">
      <div class="lane-h"><div class="t"><h2>${esc(h.label)}</h2><span class="count">${its.length} items</span></div><p>${esc(h.note)}</p></div>
      ${g ? `<div class="gate-strip"><b>${esc(g.name)}</b> · ${fmt(g.date)}<br>${esc(g.criteria.slice(0, 2).join('; '))}…</div>` : ''}
      ${its.map(card).join('') || '<p class="empty">Nothing here for this filter.</p>'}
    </section>`;
  };
  const card = (i) => `<div class="card ${i.status === 'Shipped' ? 'done' : ''}">
    <div class="card-top">${betTag(i.bet)}${chip(i.status)}</div>
    <div class="card-t">${esc(i.title)}</div>
    ${i.statusNote ? `<div class="card-note">${esc(i.statusNote)}</div>` : ''}
    <div class="card-f">${who(i.owner)}<span class="when ${i.kind === 'open' ? 'open' : ''}">${i.kind === 'dated' ? fmt(i.date) : i.gate ? `Gate ${i.gate.slice(-1)}` : 'Open-ended'}</span></div>
  </div>`;
  return `${pageHead('Roadmap', esc(R.rule))}
    ${toolbar([['all', 'All bets'], ...D.bets.map((b) => [b.id, b.short])], f, '#/roadmap', 'bet')}
    <div class="board">${R.horizons.map(lane).join('')}</div>
    <h2 class="sec">Gates <span class="mono">pass and fail written before we know the answer</span></h2>
    <div class="cols-2">${R.gates.map((g) => `<div class="panel">
      <div class="panel-h"><h2>${esc(g.name)}</h2><span class="when">${fmt(g.date)}</span></div>
      <div class="panel-b"><dl class="kv">
        <dt>Criteria</dt><dd>${g.criteria.map(esc).join('<br>')}</dd>
        <dt>If it passes</dt><dd>${esc(g.pass)}</dd>
        <dt>If it fails</dt><dd>${esc(g.fail)}</dd>
        <dt>Owner</dt><dd>${who(g.owner)}</dd>
      </dl></div></div>`).join('')}</div>`;
}

/* ---------- Bets ---------- */
function bets(id) {
  if (id) return betDetail(id);
  const next = (b) => D.roadmap.items.filter((i) => i.bet === b.id && i.status !== 'Shipped').sort((a, c) => (a.date || '9').localeCompare(c.date || '9'))[0];
  return `${pageHead('Bets', 'Five bets, one owner each. The kill metric is the number that would stop the bet.')}
  <div class="panel tbl"><table>
    <thead><tr><th>Bet</th><th>Owner</th><th>Status</th><th>Kill metric</th><th>Target</th><th>Now</th><th>Next up</th><th class="num">Eng</th></tr></thead>
    <tbody>${D.bets.map((b) => { const k = D.metrics.find((m) => m.id === b.killMetric); const n = next(b); return `<tr>
      <td class="title-cell">${betTag(b.id)} <a href="#/bets/${b.id}">${esc(b.name)}</a><div class="sub">${esc(b.kind)}</div></td>
      <td>${who(b.owner)}</td><td>${chip(b.status)}</td>
      <td>${esc(k?.name)}</td><td class="sub" style="color:var(--ink-2)">${esc(k?.target)}</td>
      <td>${k?.current ? esc(k.current) : '<span class="faint">No baseline</span>'}</td>
      <td class="sub" style="color:var(--ink-2)">${n ? `${esc(n.title)}<div class="sub">${n.date ? fmt(n.date) : 'Open-ended'}</div>` : ''}</td>
      <td class="num">${esc(String(b.engineers).split(' ')[0])}</td></tr>`; }).join('')}</tbody></table></div>

  <h2 class="sec">Product lines <span class="mono">where the engineers go and what gets less</span></h2>
  <div class="panel tbl"><table>
    <thead><tr><th>Line</th><th>Stance</th><th>Owner</th><th class="num">H1 27</th><th class="num">H2 27</th><th class="num">2028</th><th>Why, and what would change our mind</th></tr></thead>
    <tbody>${D.org.lines.map((l) => `<tr>
      <td class="title-cell">${esc(l.name)}</td><td>${chip(l.stance)}</td><td>${who(l.owner)}</td>
      <td class="num">${l.engineers['h1-2027']}</td><td class="num">${l.engineers['h2-2027']}</td><td class="num">${l.engineers['2028']}</td>
      <td><details class="row-more"><summary>${esc(l.why.split('. ')[0])}.</summary><div>${esc(l.why)}<br><b>Less attention:</b> ${esc(l.lessAttention)}<br><b>Changes our mind:</b> ${esc(l.changeMind)}</div></details></td></tr>`).join('')}</tbody></table></div>
  <p class="sub" style="margin-top:8px">The customer record (3) and deployment tooling (1) are platform work outside these lines. Total: 13 engineers.</p>`;
}

function betDetail(id) {
  const b = bet(id);
  if (!b) return `<p>Unknown bet. <a href="#/bets">All bets</a></p>`;
  const ms = D.metrics.filter((m) => m.scope === b.id);
  const mw = D.models.watch.find((w) => w.id === b.nextModel);
  const ds = D.decisions.filter((d) => d.bet === b.id);
  const items = D.roadmap.items.filter((i) => i.bet === b.id);
  const flags = D.flags.filter((f) => f.href.includes(b.id));
  return `<a class="back" href="#/bets">← Bets</a>
  ${pageHead(b.name, esc(b.thesis), `<div>${chip(b.status)}</div>`)}
  <div class="cols-2">
    <div class="panel"><div class="panel-b"><dl class="kv">
      <dt>Owner</dt><dd>${who(b.owner)}${b.actingOwner ? ` <span class="sub">acting: ${esc(personName(D.org, b.actingOwner))}</span>` : ''}</dd>
      <dt>Engineers</dt><dd>${esc(b.engineers)}</dd>
      <dt>ARR</dt><dd>${esc(b.arr)}</dd>
      <dt>Last demo</dt><dd>${b.lastDemo ? fmt(b.lastDemo) : '<span class="faint">None logged</span>'}</dd>
      <dt>Status</dt><dd>${esc(b.statusNote)}</dd>
      <dt>Kill rule</dt><dd><b>${esc(b.killRule)}</b></dd>
    </dl></div></div>
    <div class="panel"><div class="panel-b"><dl class="kv">
      <dt>Customer gets</dt><dd>${esc(b.customerGets)}</dd>
      <dt>Siena gets</dt><dd>${esc(b.sienaGets)}</dd>
      <dt>For whom</dt><dd>${esc(b.forWhom)}</dd>
      <dt>Why it holds</dt><dd>${esc(b.moat)}</dd>
    </dl></div></div>
  </div>
  ${flags.length ? `<h2 class="sec">Flags</h2><div class="panel"><div class="panel-b">${flags.map((f) => `<div class="item"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div>${esc(f.text)}</div></div>`).join('')}</div></div>` : ''}
  <h2 class="sec">Metrics</h2>${metricTable(ms)}
  <h2 class="sec">Roadmap</h2>
  <div class="panel tbl"><table><thead><tr><th>Item</th><th>Horizon</th><th>When</th><th>Owner</th><th>Status</th></tr></thead><tbody>
  ${items.map((i) => `<tr><td class="title-cell">${esc(i.title)}${i.statusNote ? `<div class="sub">${esc(i.statusNote)}</div>` : ''}</td><td>${esc(D.roadmap.horizons.find((h) => h.quarters.includes(i.start))?.label)}</td><td class="when">${i.kind === 'dated' ? fmt(i.date) : i.gate ? `Gate ${i.gate.slice(-1)}` : 'Open-ended'}</td><td>${who(i.owner)}</td><td>${chip(i.status)}</td></tr>`).join('')}
  </tbody></table></div>
  ${mw ? `<h2 class="sec">If the next model ships <span class="mono">holds: ${esc(mw.confidence)}</span></h2>
  <div class="panel"><div class="panel-b"><dl class="kv">
    <dt>What would hurt it</dt><dd>${esc(mw.kills)}</dd>
    <dt>Early signal</dt><dd>${esc(mw.signal)}</dd>
    <dt>Our response</dt><dd>${esc(mw.response)}</dd>
    <dt>How models help</dt><dd>${esc(mw.helps)}</dd>
  </dl></div></div>` : ''}
  <h2 class="sec">Decisions</h2>${ds.length ? decisionTable(ds) : '<p class="empty">None yet.</p>'}`;
}

/* ---------- Metrics ---------- */
function metricTable(ms) {
  if (!ms.length) return '<p class="empty">No metrics.</p>';
  return `<div class="panel tbl"><table>
    <thead><tr><th>Metric</th><th>Target</th><th>Now</th><th>Status</th><th>Who acts</th></tr></thead>
    <tbody>${ms.map((m) => `<tr>
      <td class="title-cell">${scopeTag(m.scope)} ${esc(m.name)}${m.kill ? ' <span class="chip bad plain">kill</span>' : ''}
        <details class="row-more"><summary>Definition and action</summary><div>${esc(m.definition)}<br><b>When it moves:</b> ${esc(m.whenMoves)}<br><span class="sub">Source: ${esc(m.source)}</span></div></details></td>
      <td style="max-width:260px">${esc(m.target)}</td>
      <td style="max-width:220px">${m.current ? esc(m.current) : '<span class="faint">None yet</span>'}${m.currentNote ? `<div class="sub">${esc(m.currentNote)}</div>` : ''}</td>
      <td>${chip(m.status)}</td><td>${who(m.actor)}</td></tr>`).join('')}</tbody></table></div>`;
}

function metrics(_, params) {
  const s = params.get('scope') || 'all';
  const ms = s === 'all' ? D.metrics : D.metrics.filter((m) => m.scope === s || (s === 'lines' && !bet(m.scope) && m.scope !== 'company'));
  const nb = D.metrics.filter((m) => m.status === 'No baseline').length;
  return `${pageHead('Metrics', `Every number has a definition, a target and one person who acts when it moves. ${nb} of ${D.metrics.length} have no baseline yet; December fills them. Shopping numbers come from build and eval traffic until pilots start.`)}
    ${toolbar([['all', 'All'], ['company', 'Company'], ['|'], ...D.bets.map((b) => [b.id, b.short]), ['|'], ['lines', 'Product lines']], s, '#/metrics', 'scope')}
    ${metricTable(ms)}`;
}

/* ---------- Decisions ---------- */
function decisionTable(ds) {
  return `<div class="panel tbl"><table>
    <thead><tr><th>Decision</th><th>Bet</th><th>Owner</th><th>Date</th><th>Status</th></tr></thead>
    <tbody>${ds.map((d) => `<tr>
      <td class="title-cell">${esc(d.title)}
        <details class="row-more"><summary>${d.status === 'Open' ? 'Options and context' : 'What, why, what we rejected'}</summary><div>
          ${d.decision ? `<b>Decision:</b> ${esc(d.decision)}<br>` : ''}<b>Why:</b> ${esc(d.why)}<br>
          ${d.rejected ? `<b>Rejected:</b> ${esc(d.rejected)}<br>` : ''}${d.options ? `<b>Options:</b> ${d.options.map(esc).join(' · ')}<br>` : ''}
          ${d.revisit ? `<b>Revisit if:</b> ${esc(d.revisit)}<br>` : ''}${d.forYou ? `<b>For ${esc(d.tell.join(', '))}:</b> ${esc(d.forYou)}` : ''}
        </div></details></td>
      <td>${d.bet ? betTag(d.bet) : '<span class="faint">All</span>'}</td>
      <td>${who(d.owner)}</td>
      <td class="when">${d.date ? fmt(d.date) : `<span style="color:${d.due < today ? 'var(--bad)' : 'inherit'}">Due ${fmt(d.due)}</span>`}</td>
      <td>${chip(d.status)}</td></tr>`).join('')}</tbody></table></div>`;
}

function decisions(_, params) {
  const f = params.get('status') || 'all';
  const ds = D.decisions.filter((d) => f === 'all' || d.status === f).sort((a, b) => (a.status === 'Open' ? 0 : 1) - (b.status === 'Open' ? 0 : 1) || (a.due || '').localeCompare(b.due || '') || (b.date || '').localeCompare(a.date || ''));
  return `${pageHead('Decisions', 'Every call with one owner, what we rejected, and what would make us revisit it. Open decisions carry a due date; past due flags the owner.')}
    ${toolbar([['all', 'All'], ['Open', 'Open'], ['Decided', 'Decided']], f, '#/decisions', 'status')}
    ${decisionTable(ds)}`;
}

/* ---------- Team ---------- */
function team() {
  const C = D.cadence;
  const ppl = D.org.people.filter((p) => p.id.startsWith('pm-') || p.id.startsWith('dep-') || p.id === 'head-product');
  const groups = [['Weekly', ['Weekly']], ['Monthly', ['Monthly', 'On every major model release']], ['Quarterly', ['Quarterly']]];
  return `${pageHead('Team', 'Who owns what, the flags Product OS raises from the data, and the rhythm the team runs on.')}
  <div class="panel tbl"><table>
    <thead><tr><th>Person</th><th>Owns</th><th>Bets</th><th>Acts on</th><th>Flags</th></tr></thead>
    <tbody>${ppl.map((p) => {
      const bs = D.bets.filter((b) => b.owner === p.id || b.actingOwner === p.id);
      const ms = D.metrics.filter((m) => m.actor === p.id);
      const fl = D.flags.filter((f) => f.owner === p.id);
      return `<tr><td>${who(p.id)}<div class="sub" style="margin-left:28px">${esc(p.role)}</div></td>
        <td style="max-width:340px" class="sub">${esc(p.owns)}</td>
        <td>${bs.map((b) => betTag(b.id)).join(' ') || '<span class="faint">None</span>'}</td>
        <td class="num">${ms.length} metric${ms.length === 1 ? '' : 's'}</td>
        <td style="max-width:280px">${fl.length ? fl.map((f) => `<div class="item"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div class="sub" style="color:var(--ink-2)">${esc(f.text)}</div></div>`).join('') : '<span class="chip good">Clear</span>'}</td></tr>`;
    }).join('')}</tbody></table></div>

  <h2 class="sec">How we run <span class="mono">every meeting writes back to this site</span></h2>
  <div class="rhythm">${groups.map(([label, rhythms]) => `<div class="panel"><div class="panel-h"><h2>${label}</h2></div><div class="panel-b">
    ${C.meetings.filter((m) => rhythms.includes(m.rhythm)).map((m) => `<div class="meet"><b>${esc(m.name)}</b><span class="mono">${esc(m.when)}</span>
      <p><b>Decides:</b> ${esc(m.decides)}</p><p class="sub"><b>Writes back:</b> ${esc(m.writesBack)}</p></div>`).join('')}
  </div></div>`).join('')}</div>

  <div class="cols-2" style="margin-top:14px">
    <div class="panel"><div class="panel-h"><h2>${esc(C.review.title)}</h2></div><div class="panel-b">${C.review.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>
    <div class="panel"><div class="panel-h"><h2>${esc(C.signals.title)}</h2></div><div class="panel-b">
      ${C.signals.list.map((x) => `<div class="item"><span class="dot"></span><div><b>${esc(x.flag)}.</b> <span class="muted">${esc(x.why)}</span></div></div>`).join('')}
      <p class="sub" style="margin-top:10px">${esc(C.signals.action)}</p></div></div>
  </div>
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h2>${esc(C.deployment.title)}</h2></div><div class="panel-b">${C.deployment.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>`;
}

/* ---------- Updates ---------- */
function updates(_, params) {
  const f = params.get('type') || 'all';
  const us = D.updates.filter((u) => f === 'all' || u.type === f).sort((a, b) => (a.type === 'Coming') - (b.type === 'Coming') || (a.type === 'Coming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  return `${pageHead('Updates', 'For sales, deployment and CS: what shipped, what is coming and what got cut, and whether you can sell it. Posted to #product-updates every Friday.')}
    ${toolbar([['all', 'All'], ['Shipped', 'Shipped'], ['Coming', 'Coming'], ['Cut', 'Cut']], f, '#/updates', 'type')}
    <div class="panel tbl"><table>
      <thead><tr><th>Update</th><th>Type</th><th>Date</th><th>Can I sell it?</th><th>What changes for you</th></tr></thead>
      <tbody>${us.map((u) => `<tr><td class="title-cell">${esc(u.title)}<div class="sub">${esc(line(u.line)?.name ?? u.line)}</div></td><td>${chip(u.type)}</td><td class="when">${fmt(u.date)}</td><td>${chip(u.sell)}</td><td class="sub" style="color:var(--ink-2);max-width:380px">${esc(u.forYou)}</td></tr>`).join('')}</tbody>
    </table></div>
    <h2 class="sec">How everyone finds out</h2>
    <div class="panel"><div class="panel-b">${D.cadence.comms.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>`;
}

window.addEventListener('hashchange', route);
load().catch((e) => { $app.innerHTML = `<p>Couldn't load data: ${esc(e.message)}</p>`; });
