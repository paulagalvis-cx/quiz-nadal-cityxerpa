{
const P = new URLSearchParams(location.search);
const BROKERS = P.get('bu') ? [P.get('bu')] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const ROOM_P = P.get('r');
const IS_HOST = !ROOM_P;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const SHAPES = [
  '<svg class="shape" viewBox="0 0 24 24"><path d="M12 3 22 20H2z" fill="#fff"/></svg>',
  '<svg class="shape" viewBox="0 0 24 24"><path d="M12 2 22 12 12 22 2 12z" fill="#fff"/></svg>',
  '<svg class="shape" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff"/></svg>',
  '<svg class="shape" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#fff"/></svg>',
];
const BRAND = ['#F15657', '#FFFFFF', '#DFA55A', '#229E87', '#435C87'];
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const setConn = (s) => { $('#conn').className = s; };

function connect(url, onMsg, onUp) {
  const c = mqtt.connect(url, { clientId: 'cxq_' + rid(10), clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 20 });
  c.on('connect', () => { setConn('ok'); onUp && onUp(c); });
  c.on('reconnect', () => setConn(''));
  c.on('offline', () => setConn('bad'));
  c.on('error', () => setConn('bad'));
  c.on('message', (t, m) => { let d; try { d = JSON.parse(m.toString()); } catch (e) { return; } onMsg(t, d); });
  return c;
}
const ord = (n) => ({ 1: '1r', 2: '2n', 3: '3r', 4: '4t' }[n] || n + 'è');
const ordP = (n) => ({ 1: '1rs', 2: '2ns', 3: '3rs', 4: '4ts' }[n] || n + 'ns');

/* =====================================================================
   PANTALLA
   ===================================================================== */
if (IS_HOST) {
  $('#host').classList.remove('hidden');
  const QS = window.QUESTIONS, SECS = window.QUESTION_SECONDS || 20;
  let S = ls.get('cxq-host');

  function newGame(bi = 0) {
    const qs = QS.map((q) => {
      const opts = q.a.map((t, i) => ({ t, ok: i === q.c }));
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      return { q: q.q, opts };
    });
    S = { room: rid(6), bi, phase: 'lobby', qi: -1, qs, teams: {}, answers: {}, qStart: 0, dur: SECS * 1000, counts: [0, 0, 0, 0] };
    save();
  }
  if (!S || !S.room || !S.qs || S.qs.length !== QS.length) newGame();
  function save() { ls.set('cxq-host', S); }

  const base = (r) => `cityxerpa-quiz/${r}/`;
  let client = null, bTimer = null;
  function start(bi) {
    if (client) { try { client.end(true); } catch (e) {} }
    S.bi = bi; save();
    let up = false;
    client = connect(BROKERS[bi], onMsg, (c) => {
      up = true;
      c.subscribe([base(S.room) + 'join', base(S.room) + 'ans'], { qos: 1 });
      pub(); render();
    });
    clearTimeout(bTimer);
    // si el primer servidor no respon, prova el segon (només abans de començar)
    bTimer = setTimeout(() => { if (!up && S.phase === 'lobby') { start((bi + 1) % BROKERS.length); render(); } }, 7000);
  }
  const joinUrl = () => `${location.origin}${location.pathname}?r=${S.room}&b=${S.bi}` + (P.get('bu') ? '&bu=' + encodeURIComponent(P.get('bu')) : '');
  // en cas d'empat a punts: més encerts i, després, menys temps total de resposta
  const teamList = () => Object.entries(S.teams).map(([pid, t]) => ({ pid, ...t })).sort((a, b) => b.score - a.score || (b.hits || 0) - (a.hits || 0) || (a.tms || 0) - (b.tms || 0) || a.name.localeCompare(b.name));
  const remain = () => Math.max(0, S.qStart + S.dur - Date.now());

  function pub() {
    if (!client || !client.connected) return;
    const list = teamList();
    const ranks = {}; list.forEach((t, i) => { ranks[t.pid] = i + 1; });
    const q = S.qs[S.qi];
    const st = {
      v: 1, phase: S.phase, qi: S.qi, total: S.qs.length, nTeams: list.length,
      teams: list.map((t) => ({ pid: t.pid, name: t.name, score: t.score, rank: ranks[t.pid], last: t.last || null })),
    };
    if (S.phase === 'question' && q) { st.q = q.q; st.opts = q.opts.map((o) => o.t); st.remain = remain(); st.dur = S.dur; st.answered = Object.keys(S.answers); }
    if (S.phase === 'reveal' && q) { st.q = q.q; st.opts = q.opts.map((o) => o.t); st.correct = q.opts.findIndex((o) => o.ok); }
    client.publish(base(S.room) + 'state', JSON.stringify(st), { qos: 1, retain: true });
  }
  setInterval(pub, 3000);

  function onMsg(topic, d) {
    if (!d || typeof d.pid !== 'string') return;
    const pid = d.pid.slice(0, 40);
    if (topic.endsWith('/join')) {
      const name = String(d.name || '').trim().slice(0, 28);
      if (!name) return;
      if (!S.teams[pid]) S.teams[pid] = { name, score: 0, last: null };
      else S.teams[pid].name = name;
      save(); pub(); if (S.phase === 'lobby' || S.phase === 'board') render();
    } else if (topic.endsWith('/ans')) {
      if (S.phase !== 'question' || d.q !== S.qi || !S.teams[pid] || S.answers[pid]) return;
      const a = Number(d.a); if (!(a >= 0 && a < 4)) return;
      S.answers[pid] = { a, ms: Date.now() - S.qStart };
      save(); pub(); renderCount();
      if (Object.keys(S.answers).length >= Object.keys(S.teams).length) reveal();
    }
  }

  function startQ(i) {
    S.phase = 'question'; S.qi = i; S.answers = {}; S.qStart = Date.now(); S.dur = SECS * 1000;
    save(); pub(); render();
  }
  function reveal() {
    if (S.phase !== 'question') return;
    const q = S.qs[S.qi]; const counts = [0, 0, 0, 0];
    for (const [pid, t] of Object.entries(S.teams)) {
      const an = S.answers[pid];
      if (an) counts[an.a]++;
      const ok = !!an && q.opts[an.a].ok;
      const pts = ok ? Math.round(1000 * (1 - Math.min(an.ms, S.dur) / S.dur / 2)) : 0;
      t.score += pts; t.last = { q: S.qi, ok, pts, answered: !!an };
      t.hits = (t.hits || 0) + (ok ? 1 : 0); t.tms = (t.tms || 0) + (an ? Math.min(an.ms, S.dur) : S.dur);
    }
    S.counts = counts; S.phase = 'reveal'; save(); pub(); render();
  }
  function next() {
    if (S.phase === 'lobby') { if (Object.keys(S.teams).length) startQ(0); return; }
    if (S.phase === 'question') { reveal(); return; }
    // després de l'última pregunta no es mostra el rànquing: es va directe al resultat final
    if (S.phase === 'reveal') { S.phase = S.qi + 1 >= S.qs.length ? 'final' : 'board'; save(); pub(); render(); return; }
    if (S.phase === 'board') {
      if (S.qi + 1 < S.qs.length) startQ(S.qi + 1);
      else { S.phase = 'final'; save(); pub(); render(); }
    }
  }
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next(); }
  });
  $('#bNew').addEventListener('click', () => {
    if (!confirm('Vols començar una partida nova? Es perdran els equips i els punts.')) return;
    newGame(S.bi); start(S.bi); render();
  });

  const H = $('#hmain');
  function render() {
    document.body.dataset.ph = S.phase;
    if (S.phase === 'lobby') return renderLobby();
    if (S.phase === 'question' || S.phase === 'reveal') return renderQ();
    if (S.phase === 'board') return renderBoard();
    if (S.phase === 'final') return renderFinal();
  }
  function renderLobby() {
    const list = teamList();
    H.innerHTML = `<div class="lobby">
      <div class="hero">
        <h1>Quant saps de CityXerpa?</h1>
        <img class="sleigh" src="assets/trineu.png?v=3" alt="">
        <p class="lead">Un mòbil per equip: escanegeu el QR, poseu el nom de l'equip i espereu que comenci el joc.</p>
        <p class="rule">🏆 Guanya qui més encerta i més ràpid respon!</p>
      </div>
      <div class="join">
        <div class="qrcard"><b>Escaneja i juga</b><div id="qr"></div></div>
        ${list.length ? `<div class="count"><b>${list.length}</b>${list.length === 1 ? 'equip connectat' : 'equips connectats'}</div>` : '<div class="count wait">Esperant equips…</div>'}
        <div class="teams">${list.map((t) => `<span class="chip" data-pid="${esc(t.pid)}" title="Clica per treure'l">${esc(t.name)}</span>`).join('')}</div>
        <button class="btn" id="bStart" ${list.length ? '' : 'disabled style="opacity:.5"'}>Comencem!</button>
      </div>
    </div>`;
    const qr = qrcode(0, 'M'); qr.addData(joinUrl()); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    $('#bStart').addEventListener('click', next);
    H.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
      if (!confirm(`Treure l'equip "${c.textContent}"?`)) return;
      delete S.teams[c.dataset.pid]; save(); pub(); render();
    }));
  }
  let tick = null;
  function renderQ() {
    const q = S.qs[S.qi]; const rev = S.phase === 'reveal';
    const R = 54, C = 2 * Math.PI * R;
    H.innerHTML = `<div class="qwrap">
      <div class="qhead">
        <div class="qcard">${esc(q.q)}</div>
        <div class="timer"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" stroke="rgba(255,255,255,.3)" stroke-width="10" fill="none"/><circle id="arc" cx="60" cy="60" r="${R}" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>${rev ? '<div class="ok"><img src="assets/ma-yeti.png" alt=""></div>' : `<span id="tnum">${Math.ceil(remain() / 1000)}</span>`}</div>
      </div>
      <div class="answers">${q.opts.map((o, i) => `<div class="ans c${i} ${rev ? (o.ok ? 'win' : 'dim') : ''}">${SHAPES[i]}<span>${esc(o.t)}</span>${rev ? `<span class="n">${S.counts[i]}</span>` : ''}</div>`).join('')}</div>
      <div class="qfoot"><span>Pregunta ${S.qi + 1} de ${S.qs.length}</span><span id="acount"></span><button class="btn" id="bNext">${rev ? (S.qi + 1 >= S.qs.length ? 'Resultat final!' : 'Veure el rànquing') : 'Mostrar resposta'}</button></div>
    </div>`;
    $('#bNext').addEventListener('click', next);
    renderCount();
    clearInterval(tick);
    if (!rev) {
      tick = setInterval(() => {
        const r = remain();
        const a = $('#arc'); if (a) a.setAttribute('stroke-dashoffset', String(C * (1 - r / S.dur)));
        const n = $('#tnum'); if (n) n.textContent = Math.ceil(r / 1000);
        if (r <= 0) { clearInterval(tick); reveal(); }
      }, 150);
    } else {
      const a = $('#arc'); if (a) a.setAttribute('stroke-dashoffset', '0');
    }
  }
  function renderCount() {
    const el = $('#acount'); if (!el) return;
    const n = Object.keys(S.answers).length, t = Object.keys(S.teams).length;
    el.textContent = S.phase === 'question' ? `${n} de ${t} equips han respost` : '';
  }
  function renderBoard() {
    const list = teamList();
    const last = S.qi + 1 >= S.qs.length;
    H.innerHTML = `<div class="board">
      <h2>Rànquing</h2>
      ${list.slice(0, 6).map((t, i) => `<div class="row" style="animation-delay:${i * 90}ms"><span class="pos">${ord(i + 1)}</span><span>${esc(t.name)}</span><span><span class="gain">${t.last && t.last.pts ? '+' + t.last.pts : ''}</span><span class="sc">${t.score}</span></span></div>`).join('')}
      <div style="margin-top:2vh;display:flex;justify-content:flex-end"><button class="btn" id="bNext">${last ? 'Resultat final!' : 'Següent pregunta'}</button></div>
    </div>`;
    $('#bNext').addEventListener('click', next);
  }
  function renderFinal() {
    const list = teamList();
    const top = [list[1], list[0], list[2]];
    const hts = ['36vh', '48vh', '26vh'], lbl = ['2', '1', '3'];
    H.innerHTML = `<div class="final">
      <h2 id="ftitle">I l'equip que més sap de CityXerpa és…</h2>
      <div class="winner" id="win">${esc(list[0] ? list[0].name : '')}</div>
      <div class="podium">${top.map((t, i) => t ? `<div class="step" data-i="${i}"><div class="nm">${esc(t.name)}</div><div class="pt">${t.score} punts</div><div class="blk" data-h="${hts[i]}">${lbl[i]}</div></div>` : '<div class="step"></div>').join('')}</div>
      <div class="rest">${list.slice(3).map((t, i) => `<span>${ord(i + 4)} ${esc(t.name)} · ${t.score}</span>`).join('')}</div>
    </div>`;
    const step = (i) => { const s = H.querySelector(`.step[data-i="${i}"]`); if (!s) return; s.classList.add('on'); const b = s.querySelector('.blk'); b.style.height = b.dataset.h; };
    setTimeout(() => step(2), 600);
    setTimeout(() => step(0), 2600);
    setTimeout(() => {
      step(1); $('#win').classList.add('on');
      const fire = (o) => confetti(Object.assign({ colors: BRAND, disableForReducedMotion: true }, o));
      fire({ particleCount: 180, spread: 100, origin: { y: .6 } });
      const end = Date.now() + 4500;
      (function loop() { fire({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: .7 } }); fire({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: .7 } }); if (Date.now() < end) requestAnimationFrame(loop); })();
    }, 5200);
  }

  start(S.bi || 0);
  render();
}

/* =====================================================================
   MÒBIL
   ===================================================================== */
else {
  $('#player').classList.remove('hidden');
  const ROOM = ROOM_P.replace(/[^a-z0-9]/gi, '').slice(0, 12);
  const BI = Math.min(Math.max(parseInt(P.get('b') || '0', 10) || 0, 0), BROKERS.length - 1);
  const KEY = 'cxq-p-' + ROOM;
  let me = ls.get(KEY) || { pid: rid(12), name: '' };
  let st = null, endLocal = 0, sentQ = {}, joinTimer = null, ptick = null, celebrated = false, finalAt = 0;
  const base = `cityxerpa-quiz/${ROOM}/`;
  const M = $('#pmain');

  const client = connect(BROKERS[BI], (t, d) => {
    if (t !== base + 'state') return;
    st = d; if (typeof d.remain === 'number') endLocal = Date.now() + d.remain;
    renderP();
  }, (c) => { c.subscribe(base + 'state', { qos: 1 }); if (me.name) sendJoin(); });

  function sendJoin() {
    client.publish(base + 'join', JSON.stringify({ pid: me.pid, name: me.name }), { qos: 1 });
    clearTimeout(joinTimer);
    joinTimer = setTimeout(() => { if (!mine()) sendJoin(); }, 4000);
  }
  const mine = () => st && st.teams && st.teams.find((t) => t.pid === me.pid);

  let lastHtml = '';
  // només repinta si el contingut canvia (si no, esborraria el que s'està escrivint)
  function setM(html) { if (html === lastHtml) return false; lastHtml = html; M.innerHTML = html; return true; }
  function renderJoin() {
    $('#pteam').textContent = ''; $('#pinfo').textContent = '';
    if ($('#joinf')) return;
    lastHtml = '';
    M.innerHTML = `<img class="pin" src="assets/logo-mark-white.png" alt="">
      <div class="pbig">Quant saps de CityXerpa?</div>
      <form id="joinf"><input id="tn" maxlength="28" placeholder="Nom de l'equip" autocomplete="off" required><button class="btn" type="submit">Entrar</button></form>`;
    $('#joinf').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = $('#tn').value.trim(); if (!n) return;
      me.name = n.slice(0, 28); ls.set(KEY, me); sendJoin(); renderP();
    });
    setTimeout(() => { const i = $('#tn'); i && i.focus(); }, 50);
  }

  function renderP() {
    if (!me.name) return renderJoin();
    $('#pteam').textContent = me.name;
    const t = mine();
    $('#pinfo').textContent = t ? `${t.score} punts` : '';
    if (!st) { setM(`<img class="pin" src="assets/logo-mark-white.png" alt=""><div class="pmid">Connectant…</div>`); return; }
    if (!t) { setM(`<img class="pin" src="assets/logo-mark-white.png" alt=""><div class="pmid">Entrant a la partida…</div>`); return; }
    const ph = st.phase;
    if (ph === 'lobby') {
      setM(`<div class="badge">🎄</div><div class="pbig">Ja hi sou!</div><div class="pmid">El joc comença d'aquí a una estona.<br>${st.nTeams} equips connectats</div>`);
    } else if (ph === 'question') {
      const done = sentQ[st.qi] !== undefined || (st.answered || []).includes(me.pid);
      if (done) {
        setM(`<div class="badge">⏳</div><div class="pbig">Resposta enviada!</div><div class="pmid">Esperem la resta d'equips…</div>`);
      } else if (setM(`<div class="pans" data-q="${st.qi}"><div class="pq">${esc(st.q)}</div><div class="pbar"><i><b id="pb"></b></i><span id="pt"></span></div>${(st.opts || []).map((o, i) => `<button class="c${i}" data-a="${i}">${SHAPES[i]}<span>${esc(o)}</span></button>`).join('')}</div>`)) {
        M.querySelectorAll('button[data-a]').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.a)));
        clearInterval(ptick);
        const dur = st.dur || 20000;
        const upd = () => { const r = Math.max(0, endLocal - Date.now()); const el = $('#pt'); if (el) el.textContent = `${Math.ceil(r / 1000)} s`; const b = $('#pb'); if (b) b.style.width = `${(r / dur) * 100}%`; };
        upd(); ptick = setInterval(upd, 250);
      }
    } else if (ph === 'reveal' || ph === 'board') {
      const L = t.last && t.last.q === st.qi ? t.last : null;
      const head = !L || !L.answered ? ['⌛', 'No heu respost a temps'] : L.ok ? ['✅', `Correcte! +${L.pts}`] : ['❌', 'Ui, no era aquesta'];
      setM(`<div class="badge">${head[0]}</div><div class="pbig">${esc(head[1])}</div>
        ${ph === 'reveal' && st.opts ? `<div class="pmid">Resposta: ${esc(st.opts[st.correct])}</div>` : ''}`);
    } else if (ph === 'final') {
      // el resultat es mostra al mòbil quan la pantalla ja ha revelat el podi (si no, faria spoiler)
      if (!finalAt) { finalAt = Date.now(); setTimeout(renderP, 6000); }
      if (Date.now() - finalAt < 5900) { setM(`<div class="badge">🥁</div><div class="pbig">I el guanyador és…</div><div class="pmid">Mireu la pantalla!</div>`); return; }
      const win = t.rank === 1;
      setM(`<div class="badge">${win ? '🏆' : t.rank <= 3 ? '🎉' : '🎄'}</div><div class="pbig">${win ? 'Heu guanyat!' : `Heu quedat ${ordP(t.rank)}`}</div><div class="pscore">${t.score} punts</div>`);
      if (win && !celebrated) { celebrated = true; confetti({ particleCount: 160, spread: 90, colors: BRAND, origin: { y: .6 } }); }
    }
  }

  function answer(a) {
    if (!st || st.phase !== 'question') return;
    const qi = st.qi; sentQ[qi] = a;
    const msg = JSON.stringify({ pid: me.pid, q: qi, a });
    client.publish(base + 'ans', msg, { qos: 1 });
    // si el missatge es perd, es torna a enviar (la pantalla només compta la primera resposta)
    setTimeout(() => { if (st && st.phase === 'question' && st.qi === qi && !(st.answered || []).includes(me.pid)) client.publish(base + 'ans', msg, { qos: 1 }); }, 1500);
    renderP();
  }

  renderP();
}
}
