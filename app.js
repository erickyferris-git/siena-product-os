import { FILES, computeFlags, personName, statusTone, iso, betLabel, isMeasured } from './lib.js';

const $app = document.getElementById('app');
let D = null;
const today = iso(Date.now());

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (s) => `<span class="chip ${statusTone(s)}">${esc(s)}</span>`;
const fmt = (d, year = true) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', year ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }) : '');
const bet = (id) => D.bets.find((b) => b.id === id);
// A product line, or a work area that isn't a product line (deployment tooling).
const line = (id) => D.org.lines.find((l) => l.id === id) ?? D.org.areas.find((a) => a.id === id);
const betTag = (id) => { const b = bet(id); return b ? `<a class="tag c-${b.color}" href="#/bets/${b.id}">${esc(b.short)}</a>` : ''; };
const initials = (name) => { const w = name.replace(/\(.*\)/, '').trim().split(/\s+/); return (/^(PM|lead|of|Engineering)$/.test(w[1] || '') || w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase(); };
const who = (id) => { const n = personName(D.org, id); return `<span class="who"><span class="avatar">${esc(initials(n))}</span>${esc(n)}</span>`; };
const scopeLabel = (s) => (s === 'company' ? 'Company' : bet(s)?.short ?? line(s)?.name.split(' (')[0] ?? s);
const scopeTag = (s) => (bet(s) ? betTag(s) : `<span class="tag c-${s === 'company' ? 'violet' : 'peach'}" style="opacity:.85">${esc(scopeLabel(s))}</span>`);
// Roadmap items, decisions and model risks belong to a bet, or to a product line that isn't a bet (support).
const itemTag = (o) => (o.bet ? betTag(o.bet) : o.line ? scopeTag(o.line) : '');
const italic = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
// Roadmap timing at quarter level. Dated work shows its quarter; open-ended work shows the gate it waits on.
const whenQ = (i) => (i.kind === 'dated' ? (i.start === i.end ? i.start : `${i.start} to ${i.end}`) : i.gate ? `After Gate ${i.gate.slice(-1)}` : 'Open-ended');
const mainMetric = (b) => { const m = D.metrics.find((x) => x.id === b.killMetric); return m ? `${m.name}. Target ${m.target}` : ''; };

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

/* ---------- Overview: a slide deck, one point per slide ---------- */
// Bet slide built from the short `slide` copy in bets.json: problem, a picture, edge, who gets what, metric bar.
function betVisualSlide(b) {
  const s = b.slide, c = b.color;
  const visual = s.chat
    ? `<div class="bs-chat">${s.chat.map(([who, t]) => `<p class="bub ${who === 'agent' ? `agent c-${c}-fill` : 'shopper'}">${esc(t)}</p>`).join('')}
        ${s.chatNote ? `<span class="bs-note">${esc(s.chatNote)}</span>` : ''}</div>`
    : s.hub
      ? `<div class="bs-hub">
          <div class="hub-col">${s.hub.in.map(([k, v]) => `<div class="hub-node"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>
          <div class="hub-arrow" aria-hidden="true"></div>
          <div class="hub-core c-${c}-fill"><b>${esc(s.headline)}</b></div>
          <div class="hub-arrow" aria-hidden="true"></div>
          <div class="hub-col">${s.hub.out.map(([k, v]) => `<div class="hub-node out"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>
        </div>`
      : '';
  const m = D.metrics.find((x) => x.id === b.killMetric);
  let bar = '';
  if (m) {
    const target = parseFloat(m.target);
    const km = m.target.match(/Under ([\d.]+)%(.*?)(?:\s+is the kill line)?\./);
    const kill = km ? parseFloat(km[1]) : null;
    const max = target * 1.5, pct = (v) => `${(v / max) * 100}%`;
    bar = `<div class="bs-metric">
      <div class="bs-metric-h"><span class="lbl">Main metric</span><b>${esc(m.name)}</b></div>
      <div class="bs-bar">
        ${kill != null ? `<div class="kill-zone" style="width:${pct(kill)}"></div><span class="mark kill" style="left:${pct(kill)}">Kill line ${kill}%${esc(km[2])}</span>` : ''}
        <span class="mark target c-${c}-line" style="left:${pct(target)}">Target ${esc(m.target.split('.')[0])}</span>
      </div>
      <p class="bs-fails"><b>If it fails:</b> ${esc(s.fails)}</p>
    </div>`;
  }
  const g = s.gets;
  return `
    <div class="slide-kicker"><span class="tag c-${c}">${esc(betLabel(D.bets, b))}</span><span>${esc(personName(D.org, b.owner))}</span>${chip(b.status)}</div>
    <h2 class="slide-h"><a href="#/bets/${b.id}">${esc(s.headline)}</a></h2>
    <p class="slide-dek">${esc(s.dek)}</p>
    <div class="bs-problem"><span class="lbl">Problem</span>${s.stat ? `<b class="bs-stat c-${c}-line">${esc(s.stat)}</b>` : ''}<p>${esc(s.problem)}</p></div>
    <div class="bs-row">
      <div class="bs-visual">${visual}</div>
      <div class="edge">
        <div class="edge-common"><span class="lbl">Everyone has this</span><p>${esc(s.common)}</p></div>
        <div class="edge-only c-${c}-line"><span class="lbl">Only Siena</span><p>${esc(s.only)}</p></div>
      </div>
    </div>
    <div class="bs-gets">${[['Shopper', g.shopper], ['Brand', g.brand], ['Siena', g.siena]].map(([k, v]) => `<div><span class="lbl">${k} gets</span><b>${esc(v)}</b></div>`).join('')}</div>
    ${bar}`;
}

// ARR by year as stacked bars: carried over, today's customers buying more, new brands. Built from org.plan.
function revenueBars(plan) {
  const money = (v) => `$${Math.round(v * 10) / 10}M`;
  const rows = [{ label: 'Today', total: plan[0].running, segs: [['base', plan[0].running]] }];
  for (const y of [...new Set(plan.filter((p) => p.added != null).map((p) => p.period))]) {
    const ps = plan.filter((p) => p.period === y);
    const total = ps[ps.length - 1].running, prev = rows[rows.length - 1].total;
    const isNew = (p) => /^new brands/i.test(p.source);
    const newB = ps.filter(isNew).reduce((a, p) => a + p.added, 0);
    rows.push({ label: y, total, segs: [['base', prev], ['more', total - prev - newB], ['new', newB]] });
  }
  const max = Math.max(...rows.map((r) => r.total));
  return `<div class="rev-bars">
    ${rows.map((r) => `<div class="rev-row"><span class="rev-y">${esc(r.label)}</span>
      <div class="rev-track">${r.segs.map(([k, v]) => `<i class="seg ${k}" style="width:${(v / max) * 100}%">${k !== 'base' && v / max > 0.07 ? `+${money(v)}` : ''}</i>`).join('')}
      <b class="rev-total">${money(r.total)}</b></div></div>`).join('')}
    <div class="rev-legend"><span><i class="seg base"></i>Carried over</span><span><i class="seg more"></i>Today's customers buy more</span><span><i class="seg new"></i>New brands</span></div>
  </div>`;
}

function overviewSlides() {
  const O = D.overview, org = D.org;
  const kicker = (n, t) => `<div class="slide-kicker"><span class="n">${String(n).padStart(2, '0')}</span>${esc(t)}</div>`;
  const betSlideAt = (b) => D.bets.indexOf(b) + (O.problem ? 4 : 3);
  let n = 0; // section number on each slide's kicker
  const slides = [];

  slides.push({ label: 'Plan', html: `
    <div class="ed-kicker">${esc(O.kicker)}</div>
    <h1 class="slide-title">${italic(O.title)}</h1>
    <p class="slide-dek">${esc(O.dek)}</p>
    <div class="figures">
      <div><b>$${org.company.arrNow}M</b><span>Today, est.</span></div>
      <div><b>$25M</b><span>Dec 2027</span></div>
      <div><b>$50M</b><span>Dec 2028</span></div>
    </div>
    <div class="ed-byline"><span>${esc(O.author)}</span><span>${fmt(org.asOf)}</span></div>` });

  if (O.problem) slides.push({ label: 'The problem', html: `
    ${kicker(++n, 'The problem')}
    <h2 class="slide-h">${esc(O.problem.title)}</h2>
    <ul class="slide-list">${O.problem.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <p class="pull">${esc(O.problem.goal)}</p>` });

  slides.push({ label: 'The bets', html: `
    ${kicker(++n, 'The bets')}
    <p class="slide-dek">${esc(O.argument[0])}</p>
    <p class="pull">${esc(O.framing)}</p>
    ${O.disagree ? `<p class="risk">${esc(O.disagree)}</p>` : ''}
    <ol class="bet-index">${D.bets.map((b) => `<li><a href="#/?s=${betSlideAt(b)}">
      <span class="tag c-${b.color}">${esc(betLabel(D.bets, b))}</span>
      <b>${esc(b.name)}</b><span>${esc(b.thesis)}</span></a></li>`).join('')}</ol>` });

  for (const b of D.bets) {
    if (b.slide) { slides.push({ label: betLabel(D.bets, b), html: betVisualSlide(b) }); continue; }
    const gets = b.shopperGets ? ['Shopper gets', b.shopperGets] : ['Customer gets', b.customerGets];
    const fields = [
      ['Problem', b.why], gets, ['Brand gets', b.brandGets], ['Siena gets', b.sienaGets],
      ['Main metric', mainMetric(b)], ['If it fails', b.killRule]
    ].filter(([, v]) => v);
    slides.push({ label: betLabel(D.bets, b), html: `
      <div class="slide-kicker"><span class="tag c-${b.color}">${esc(betLabel(D.bets, b))}</span><span>${esc(personName(org, b.owner))}</span>${chip(b.status)}</div>
      <h2 class="slide-h"><a href="#/bets/${b.id}">${esc(b.name)}</a></h2>
      <p class="slide-dek">${esc(b.thesis)}</p>
      <div class="bet-slide">
        <div class="edge">
          <div class="edge-common"><span class="lbl">Everyone has this</span><p>${esc(b.edge.common)}</p></div>
          <div class="edge-only c-${b.color}-line"><span class="lbl">Only Siena</span><p>${esc(b.edge.only)}</p></div>
        </div>
        <dl class="kv card-kv">${fields.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      </div>` });
  }

  if (O.keepOne) slides.push({ label: 'Keep one', html: `
    ${kicker(++n, 'If we could keep only one')}
    <p class="pull">${esc(O.keepOne.text)}</p>
    <p><a href="#/bets/${O.keepOne.bet}">See the bet</a></p>` });

  slides.push({ label: 'Revenue', html: `
    ${kicker(++n, 'Revenue')}
    <p class="slide-dek">${esc(O.moneyIntro)}</p>
    ${revenueBars(org.plan)}
    <div class="rev-notes">
      ${O.setup ? `<div class="setup-note">
        <span class="lbl">Crucial to the plan</span>
        <b>${esc(O.setup.title)}</b>
        <div class="weeks">
          <div><span>Today</span><i style="width:100%">${O.setup.fromWeeks} weeks</i></div>
          <div><span>${esc(O.setup.by)}</span><i class="goal" style="width:${(O.setup.toWeeks / O.setup.fromWeeks) * 100}%">${O.setup.toWeeks} weeks</i></div>
        </div>
        <p>${esc(O.setup.text)} ${esc(O.setup.how)}</p>
      </div>` : ''}
      <div class="risk-note"><span class="lbl">Biggest risk</span><p>${esc(O.moneyRisk.replace(/^Biggest risk:\s*(.)/, (_, c) => c.toUpperCase()))}</p></div>
    </div>
    ${O.pricing ? `<details class="row-more rev-pricing"><summary>Pricing</summary>
      <p>${esc(O.pricingIntro)}</p>
      <dl class="kv card-kv">${O.pricing.map((p) => `<dt>${esc(p.line)}</dt><dd>${esc(p.price)}</dd>`).join('')}</dl>
      <p class="sub">${esc(O.pricingExample)}</p></details>` : ''}` });

  slides.push({ label: 'Not building', html: `
    ${kicker(++n, 'Not building')}
    <ul class="slide-list">${D.roadmap.refused.map((r) => `<li><b>${esc(r.what)}.</b> ${esc(r.why)}</li>`).join('')}</ul>` });

  slides.push({ label: 'New AI models', html: `
    ${kicker(++n, 'New AI models')}
    <p class="slide-dek">${esc(O.modelsIntro)}</p>
    <ul class="slide-list">${D.models.watch.map((w) => `<li><b>${esc(scopeLabel(w.bet ?? w.line))}:</b> ${esc(w.risk)}</li>`).join('')}</ul>` });

  slides.push({ label: 'How we work', html: `
    ${kicker(++n, 'How we work')}
    <p class="slide-dek">${esc(O.runIntro)} Details on <a href="#/team">Team</a>.</p>
    <ul class="slide-list">${D.cadence.meetings.filter((m) => ['Every two weeks', 'Monthly'].includes(m.rhythm)).map((m) => `<li><b>${esc(m.name)}</b> · ${esc(m.rhythm.toLowerCase())}</li>`).join('')}<li>Everything else is async or booked when it's needed.</li></ul>` });

  slides.push({ label: 'Assumptions', html: `
    ${kicker(++n, 'Assumptions')}
    <p class="slide-dek">${esc(O.assumedIntro)}</p>
    <ul class="slide-list">${org.assumptions.filter((a) => a.askFirst).map((a) => `<li>${esc(a.item)}: ${esc(a.value)}</li>`).join('')}</ul>` });

  if (O.questions) slides.push({ label: "Brief's questions", html: `
    ${kicker(++n, "The brief's questions")}
    <p>${esc(O.questionsIntro)}</p>
    ${[...new Set(O.questions.map((q) => q.topic))].map((t) => `<details class="row-more"><summary><b>${esc(t)}</b></summary><ul>${O.questions.filter((q) => q.topic === t).map((q) => `<li>${esc(q.q)} <a href="${esc(q.href)}">${esc(q.where)}</a></li>`).join('')}</ul></details>`).join('')}` });

  return slides;
}

function overview(_, params) {
  const slides = overviewSlides();
  if (params.get('view') === 'all') {
    return `<div class="deck all">
      <div class="deck-top"><span class="mono">All ${slides.length} slides</span><a class="deck-mode" href="#/">Slides</a></div>
      ${slides.map((s, n) => `<section class="slide" id="slide-${n + 1}">${s.html}</section>`).join('')}
    </div>`;
  }
  const i = Math.min(Math.max(parseInt(params.get('s'), 10) || 1, 1), slides.length);
  const go = (n) => `#/?s=${n}`;
  return `<div class="deck" data-slide="${i}" data-count="${slides.length}">
    <div class="deck-top">
      <span class="mono">${esc(slides[i - 1].label)}</span>
      <span class="deck-right"><span class="mono">${i} / ${slides.length}</span><a class="deck-mode" href="#/?view=all">One page</a></span>
    </div>
    <section class="slide in" aria-live="polite">${slides[i - 1].html}</section>
    <nav class="deck-nav" aria-label="Slides">
      <button data-href="${go(i - 1)}" ${i === 1 ? 'disabled' : ''} aria-label="Previous slide">← Prev</button>
      <div class="dots">${slides.map((s, n) => `<a href="${go(n + 1)}" class="${n + 1 === i ? 'on' : ''}" title="${esc(s.label)}" aria-label="Slide ${n + 1}: ${esc(s.label)}"></a>`).join('')}</div>
      <button data-href="${go(i + 1)}" ${i === slides.length ? 'disabled' : ''} aria-label="Next slide">Next →</button>
    </nav>
    <p class="deck-hint">Arrow keys or swipe to move</p>
  </div>`;
}

// Keyboard and swipe for the deck. Only active while a single-slide deck is on screen.
function deckStep(d) {
  const el = document.querySelector('.deck[data-slide]');
  if (!el) return false;
  const n = Math.min(Math.max(+el.dataset.slide + d, 1), +el.dataset.count);
  if (n !== +el.dataset.slide) location.hash = `#/?s=${n}`;
  return true;
}
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key] ?? (e.key === ' ' ? (e.shiftKey ? -1 : 1) : 0);
  if (d && deckStep(d)) e.preventDefault();
});
let touchX = null;
document.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX == null) return;
  const dx = e.changedTouches[0].clientX - touchX; touchX = null;
  if (Math.abs(dx) > 60) deckStep(dx < 0 ? 1 : -1);
});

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
    <div class="card-top">${itemTag(i)}${chip(i.status)}</div>
    <div class="card-t">${esc(i.title)}</div>
    ${i.statusNote ? `<div class="card-note">${esc(i.statusNote)}</div>` : ''}
    ${i.resources ? `<details class="card-res"><summary>Resources · ${i.resources.filter((x) => x.ready).length} of ${i.resources.length} ready</summary><ul>${i.resources.map((x) => `<li class="${x.ready ? 'ready' : ''}">${x.ready ? '✓' : '○'} ${esc(x.name)} <span class="faint">${esc(x.audience)}</span></li>`).join('')}</ul></details>` : ''}
    <div class="card-f">${who(i.owner)}<span class="when ${i.kind === 'open' ? 'open' : ''}">${esc(whenQ(i))}</span></div>
  </div>`;
  return `${pageHead('Roadmap', esc(R.rule))}
    ${R.narrative ? `<div class="panel" style="margin-bottom:14px"><div class="panel-b"><p style="margin:0"><b>The story.</b> ${esc(R.narrative)}</p><p class="sub" style="margin:6px 0 0">Each release lists the resources Sales, CS and customers get, and whether they're ready before launch.</p></div></div>` : ''}
    ${toolbar([['all', 'All bets'], ...D.bets.map((b) => [b.id, b.short])], f, '#/roadmap', 'bet')}
    <div class="board">${R.horizons.map(lane).join('')}</div>
    <h2 class="sec">Gates</h2>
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
  return `${pageHead('Bets', 'One owner and one main metric per bet.')}
  <div class="panel tbl"><table>
    <thead><tr><th>Bet</th><th>Owner</th><th>Status</th><th>Main metric</th><th>Target</th><th>Now</th><th>Next up</th><th class="num">Eng</th></tr></thead>
    <tbody>${D.bets.map((b) => { const k = D.metrics.find((m) => m.id === b.killMetric); const n = next(b); return `<tr>
      <td class="title-cell">${betTag(b.id)} <a href="#/bets/${b.id}">${esc(b.name)}</a><div class="sub">${esc(betLabel(D.bets, b))} · ${esc(b.kind)}</div></td>
      <td>${who(b.owner)}</td><td>${chip(b.status)}</td>
      <td>${esc(k?.name)}</td><td class="sub" style="color:var(--ink-2)">${esc(k?.target)}</td>
      <td>${isMeasured(k) ? esc(k.current) : '<span class="faint">No data yet</span>'}${k?.currentNote ? `<div class="sub">${esc(k.currentNote)}</div>` : ''}</td>
      <td class="sub" style="color:var(--ink-2)">${n ? `${esc(n.title)}<div class="sub">${n.date ? fmt(n.date) : 'Open-ended'}</div>` : ''}</td>
      <td class="num">${esc(String(b.engineers).split(' ')[0])}</td></tr>`; }).join('')}</tbody></table></div>

  <h2 class="sec">Product lines</h2>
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
      <dt>Main metric</dt><dd>${esc(mainMetric(b))}</dd>
      <dt>If it fails</dt><dd><b>${esc(b.killRule)}</b></dd>
    </dl></div></div>
    <div class="panel"><div class="panel-b"><dl class="kv">
      <dt>Problem</dt><dd>${esc(b.why)}</dd>
      ${b.shopperGets ? `<dt>Shopper gets</dt><dd>${esc(b.shopperGets)}</dd>` : b.customerGets ? `<dt>Customer gets</dt><dd>${esc(b.customerGets)}</dd>` : ''}
      ${b.brandGets ? `<dt>Brand gets</dt><dd>${esc(b.brandGets)}</dd>` : ''}
      <dt>Siena gets</dt><dd>${esc(b.sienaGets)}</dd>
      <dt>For whom</dt><dd>${esc(b.forWhom)}</dd>
      ${b.passedOn ? `<dt>What we passed on</dt><dd>${esc(b.passedOn)}</dd>` : ''}
    </dl></div></div>
  </div>
  <div class="edge" style="margin-top:14px">
    <div class="edge-common"><span class="lbl">Everyone has this</span><p>${esc(b.edge.common)}</p></div>
    <div class="edge-only c-${b.color}-line"><span class="lbl">Only Siena</span><p>${esc(b.edge.only)}</p></div>
  </div>
  ${flags.length ? `<h2 class="sec">Flags</h2><div class="panel"><div class="panel-b">${flags.map((f) => `<div class="item"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div>${esc(f.text)}</div></div>`).join('')}</div></div>` : ''}
  <h2 class="sec">Metrics</h2>${metricTable(ms)}
  <h2 class="sec">Roadmap</h2>
  <div class="panel tbl"><table><thead><tr><th>Item</th><th>Horizon</th><th>When</th><th>Owner</th><th>Status</th></tr></thead><tbody>
  ${items.map((i) => `<tr><td class="title-cell">${esc(i.title)}${i.statusNote ? `<div class="sub">${esc(i.statusNote)}</div>` : ''}</td><td>${esc(D.roadmap.horizons.find((h) => h.quarters.includes(i.start))?.label)}</td><td class="when">${esc(whenQ(i))}</td><td>${who(i.owner)}</td><td>${chip(i.status)}</td></tr>`).join('')}
  </tbody></table></div>
  ${mw ? `<h2 class="sec">New AI models <span class="mono">risk: ${esc({High:'low',Medium:'medium',Low:'high'}[mw.confidence])}</span></h2>
  <div class="panel"><div class="panel-b"><dl class="kv">
    <dt>Risk</dt><dd>${esc(mw.kills)}</dd>
    <dt>Early sign</dt><dd>${esc(mw.signal)}</dd>
    <dt>Our response</dt><dd>${esc(mw.response)}</dd>
    <dt>How models help</dt><dd>${esc(mw.helps)}</dd>
  </dl></div></div>` : ''}
  ${b.install ? `<h2 class="sec">Install</h2>
  <div class="panel"><div class="panel-b"><dl class="kv">
    <dt>How</dt><dd>${esc(b.install.how)}</dd>
    <dt>What breaks first on a real theme</dt><dd><ul>${b.install.breaks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></dd>
  </dl></div></div>` : ''}
  ${b.nextBrief ? `<h2 class="sec">Next brief for the PM</h2>
  <div class="panel"><div class="panel-b"><dl class="kv">
    <dt>Build</dt><dd><b>${esc(b.nextBrief.title)}</b></dd>
    <dt>Why this</dt><dd>${esc(b.nextBrief.why)}</dd>
    <dt>Done means</dt><dd>${esc(b.nextBrief.done)}</dd>
    <dt>Limits</dt><dd>${esc(b.nextBrief.limits)}</dd>
    <dt>How it's reviewed</dt><dd>${esc(b.nextBrief.review)}</dd>
    <dt>First demo</dt><dd>${esc(b.nextBrief.first)}</dd>
  </dl></div></div>` : ''}
  <h2 class="sec">Decisions</h2>${ds.length ? decisionTable(ds) : '<p class="empty">None yet.</p>'}`;
}

/* ---------- Metrics ---------- */
function metricTable(ms) {
  if (!ms.length) return '<p class="empty">No metrics.</p>';
  return `<div class="panel tbl"><table>
    <thead><tr><th>Metric</th><th>Target</th><th>Now</th><th>Status</th><th>Who acts</th></tr></thead>
    <tbody>${ms.map((m) => `<tr>
      <td class="title-cell">${scopeTag(m.scope)} ${esc(m.name)}${m.kill ? ' <span class="chip plain">main</span>' : ''}
        <details class="row-more"><summary>Definition and action</summary><div>${esc(m.definition)}<br><b>When it moves:</b> ${esc(m.whenMoves)}<br><span class="sub">Source: ${esc(m.source)}</span></div></details></td>
      <td style="max-width:260px">${esc(m.target)}</td>
      <td style="max-width:220px">${m.current ? esc(m.current) : '<span class="faint">No data yet</span>'}${m.currentNote ? `<div class="sub">${esc(m.currentNote)}</div>` : ''}</td>
      <td>${chip(m.status)}</td><td>${who(m.actor)}</td></tr>`).join('')}</tbody></table></div>`;
}

function metrics(_, params) {
  const s = params.get('scope') || 'all';
  const ms = s === 'all' ? D.metrics : D.metrics.filter((m) => m.scope === s || (s === 'lines' && !bet(m.scope) && m.scope !== 'company'));
  const nb = D.metrics.filter((m) => m.status === 'No baseline').length;
  return `${pageHead('Metrics', `Each metric has a target and one owner. ${nb} of ${D.metrics.length} need a baseline.`)}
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
      <td>${d.bet || d.line ? itemTag(d) : '<span class="faint">All</span>'}</td>
      <td>${who(d.owner)}</td>
      <td class="when">${d.date ? fmt(d.date) : `<span style="color:${d.due < today ? 'var(--bad)' : 'inherit'}">Due ${fmt(d.due)}</span>`}</td>
      <td>${chip(d.status)}</td></tr>`).join('')}</tbody></table></div>`;
}

function decisions(_, params) {
  const f = params.get('status') || 'all';
  const ds = D.decisions.filter((d) => f === 'all' || d.status === f).sort((a, b) => (a.status === 'Open' ? 0 : 1) - (b.status === 'Open' ? 0 : 1) || (a.due || '').localeCompare(b.due || '') || (b.date || '').localeCompare(a.date || ''));
  return `${pageHead('Decisions', 'Each decision has one owner. Open ones have a due date.')}
    ${toolbar([['all', 'All'], ['Open', 'Open'], ['Decided', 'Decided']], f, '#/decisions', 'status')}
    ${decisionTable(ds)}`;
}

/* ---------- Team ---------- */
function team() {
  const C = D.cadence;
  const byId = (id) => D.org.people.find((p) => p.id === id);
  const pms = D.org.people.filter((p) => p.id.startsWith('pm-'));
  const areas = D.org.areas || [];
  const engCount = areas.reduce((n, a) => n + (a['h1-2027'] || 0), 0);
  const engSplit = areas.filter((a) => a['h1-2027']).map((a) => `${a.name} ${a['h1-2027']}`).join(', ');
  const sections = [
    ['Leadership', ['head-product', 'dir-eng'].map(byId)],
    [`Platform PMs · ${pms.length}`, pms],
    ['Deployment · under product', [byId('dep-pms')]],
    [`Engineering · ${engCount}`, [byId('eng')]],
  ];
  const groups = [['The three regular meetings', ['Every two weeks', 'Monthly']], ['Async', ['Async']], ['As needed or quarterly', ['As needed', 'Quarterly']]];
  return `${pageHead('Team', `Who owns what, and the meeting schedule. Today's team, no new hires: ${pms.length} platform PMs, the deployment PMs, ${engCount} engineers and a director of engineering.`)}
  <div class="panel tbl"><table>
    <thead><tr><th>Person</th><th>Owns</th><th>Bets</th><th>Acts on</th><th>Flags</th></tr></thead>
    <tbody>${sections.map(([label, ppl]) => `<tr><td colspan="5" class="mono" style="padding-top:16px;color:var(--muted);font-size:11px;letter-spacing:0.05em;text-transform:uppercase">${esc(label)}</td></tr>${ppl.filter(Boolean).map((p) => {
      const bs = D.bets.filter((b) => b.owner === p.id || b.actingOwner === p.id);
      const ms = D.metrics.filter((m) => m.actor === p.id);
      const fl = D.flags.filter((f) => f.owner === p.id);
      const owns = p.id === 'eng' ? `${p.owns} In H1 2027: ${engSplit}.` : p.owns;
      return `<tr><td>${who(p.id)}<div class="sub" style="margin-left:28px">${esc(p.role)}</div></td>
        <td style="max-width:340px" class="sub">${esc(owns)}</td>
        <td>${bs.map((b) => betTag(b.id)).join(' ') || '<span class="faint">None</span>'}</td>
        <td style="max-width:220px">${ms.length ? ms.map((m) => `<div class="sub" style="color:var(--ink-2);margin-bottom:4px"><a href="#/metrics?scope=${bet(m.scope) ? m.scope : m.scope === 'company' ? 'company' : 'lines'}">${esc(m.name)}</a></div>`).join('') : '<span class="faint">None</span>'}</td>
        <td style="max-width:280px">${fl.length ? fl.map((f) => `<div class="item"><span class="dot ${f.severity === 'bad' ? 'bad' : ''}"></span><div class="sub" style="color:var(--ink-2)">${esc(f.text)}</div></div>`).join('') : '<span class="chip good">Clear</span>'}</td></tr>`;
    }).join('')}`).join('')}</tbody></table></div>

  <h2 class="sec">Meetings <span class="mono">numbers update automatically; meetings record the calls</span></h2>
  <div class="rhythm">${groups.map(([label, rhythms]) => `<div class="panel"><div class="panel-h"><h2>${label}</h2></div><div class="panel-b">
    ${C.meetings.filter((m) => rhythms.includes(m.rhythm)).map((m) => `<div class="meet"><b>${esc(m.name)}</b><span class="mono">${esc(m.when)}</span>
      <p class="sub"><b>Who:</b> ${m.who.map((w) => esc(personName(D.org, w))).join(', ')}</p>
      <p><b>Decides:</b> ${esc(m.decides)}</p><p class="sub"><b>Result:</b> ${esc(m.writesBack)}</p></div>`).join('')}
  </div></div>`).join('')}</div>

  <div class="cols-2" style="margin-top:14px">
    <div class="panel"><div class="panel-h"><h2>${esc(C.review.title)}</h2></div><div class="panel-b">${C.review.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>
    <div class="panel"><div class="panel-h"><h2>${esc(C.signals.title)}</h2></div><div class="panel-b">
      ${C.signals.intro ? `<p class="sub" style="margin:0 0 10px">${esc(C.signals.intro)}</p>` : ''}
      ${C.signals.list.map((x) => `<div class="item"><span class="dot"></span><div><b>${esc(x.flag)}</b></div></div>`).join('')}
      <p class="sub" style="margin-top:10px">${esc(C.signals.action)}</p></div></div>
  </div>
  ${C.gtm ? `<div class="panel" style="margin-top:14px"><div class="panel-h"><h2>${esc(C.gtm.title)}</h2></div><div class="panel-b">${C.gtm.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>` : ''}
  ${C.feedback ? `<div class="panel" style="margin-top:14px"><div class="panel-h"><h2>${esc(C.feedback.title)}</h2></div><div class="panel-b">${C.feedback.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>` : ''}
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h2>${esc(C.deployment.title)}</h2></div><div class="panel-b">${C.deployment.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>`;
}

/* ---------- Updates ---------- */
function updates(_, params) {
  const f = params.get('type') || 'all';
  const us = D.updates.filter((u) => f === 'all' || u.type === f).sort((a, b) => (a.type === 'Coming') - (b.type === 'Coming') || (a.type === 'Coming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  return `${pageHead('Updates', 'What shipped, what is coming, what was cut, and whether you can sell it.')}
    ${toolbar([['all', 'All'], ['Shipped', 'Shipped'], ['Coming', 'Coming'], ['Cut', 'Cut']], f, '#/updates', 'type')}
    <div class="panel tbl"><table>
      <thead><tr><th>Update</th><th>Type</th><th>Date</th><th>Can I sell it?</th><th>What changes for you</th></tr></thead>
      <tbody>${us.map((u) => `<tr><td class="title-cell">${esc(u.title)}<div class="sub">${esc(line(u.line)?.name ?? u.line)}</div></td><td>${chip(u.type)}</td><td class="when">${fmt(u.date)}</td><td>${chip(u.sell)}</td><td class="sub" style="color:var(--ink-2);max-width:380px">${esc(u.forYou)}</td></tr>`).join('')}</tbody>
    </table></div>
    <h2 class="sec">How people stay informed</h2>
    <div class="panel"><div class="panel-b">${D.cadence.comms.points.map((x) => `<div class="item"><span class="dot good"></span><div>${esc(x)}</div></div>`).join('')}</div></div>`;
}

window.addEventListener('hashchange', route);
load().catch((e) => { $app.innerHTML = `<p>Couldn't load data: ${esc(e.message)}</p>`; });
