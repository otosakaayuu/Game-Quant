// Mode Train: pelatih yang mengomentari setiap langkahmu dan langkah komputer saat main.
(() => {
const game = document.currentScript.dataset.game;
let on = false;
const el = (tag, text, css) => { const e = document.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; return e; };
const box = el('aside', '', 'position:fixed;right:8px;bottom:8px;width:min(390px,calc(100vw - 16px));z-index:40;color:var(--chalk)');
const list = el('div', '', 'display:none;max-height:42vh;overflow:auto;padding:12px;font-size:.88rem;line-height:1.5;margin-bottom:6px');
list.className = 'panel';
list.setAttribute('aria-live', 'polite');
const btn = el('button', '🎓 Train: mati');
btn.className = 'btn';
btn.style.cssText = 'background:var(--felt);float:right';
box.append(list, btn);
document.body.append(box);
// panel disembunyikan selama belum ada penjelasan, biar tidak muncul kotak kosong
const clear = () => { list.replaceChildren(); list.style.display = 'none'; };
btn.onclick = () => {
  on = !on;
  btn.textContent = on ? '🎓 Train: aktif' : '🎓 Train: mati';
  document.body.style.paddingBottom = on ? '48vh' : '';
  clear();
};
function say(title, lines) {
  const item = el('div', '', 'border-bottom:1px solid #8886;padding:6px 0');
  item.append(el('strong', title), ...lines.filter(Boolean).map((t) => (typeof t === 'string' ? el('div', t) : t)));
  list.prepend(item);
  list.style.display = on ? 'block' : 'none';
  list.scrollTop = 0;
  // terbaru + 2 kejadian sebelumnya
  while (list.children.length > 3) list.lastChild.remove();
  return item;
}
const reset = (id) => document.getElementById(id)?.addEventListener('click', () => { if (on) clear(); });

// ---------- Animasi ----------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = (e) => { const b = e.getBoundingClientRect(); return { x: b.left + scrollX + b.width / 2, y: b.top + scrollY + b.height / 2, w: b.width }; };
function fly(text, from, to, size = 28, done) {
  if (!from || !to || still) return done?.();
  const a = at(from), b = at(to);
  const g = el('div', text, `position:absolute;left:0;top:0;z-index:30;pointer-events:none;font-size:${size}px;line-height:1;color:#fff;text-shadow:0 0 6px #000,0 0 14px #e8c468`);
  document.body.append(g);
  const pos = (p, k) => `translate(${p.x}px,${p.y}px) translate(-50%,-50%) scale(${k})`;
  g.animate([{ transform: pos(a, 1) }, { transform: pos({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 1.35) }, { transform: pos(b, 1) }], { duration: 700, easing: 'ease-in-out' })
    .onfinish = () => { g.remove(); done?.(); };
}
function bar(label, value, color) {
  const wrap = el('div', `${label}: ${Math.round(value * 100)}%`);
  const track = el('div', '', 'height:8px;background:#0006;border-radius:4px;overflow:hidden');
  const fill = el('div', '', `height:100%;width:${value * 100}%;background:${color}`);
  if (!still) fill.animate([{ width: '0%' }, { width: `${value * 100}%` }], { duration: 800, easing: 'ease-out' });
  track.append(fill); wrap.append(track);
  return wrap;
}

// ---------- Catur & Shogi ----------
function board(cfg) {
  const { E } = cfg;
  const legal = (s, side) => cfg.legal({ ...s, turn: side, ep: s.turn === side ? s.ep : null }, side);
  const type = (p) => E.ptype(p);
  // hasil bersih terbaik bagi `side` kalau saling makan di satu petak diteruskan sampai habis
  function exchange(s, side, to) {
    let best = 0;
    for (const m of legal(s, side)) {
      if (!m.captured || type(m.captured) === 'K' || m.to.r !== to.r || m.to.c !== to.c) continue;
      const next = E.applyMove({ ...s, turn: side }, m);
      best = Math.max(best, cfg.value[type(m.captured)] - exchange(next, E.opponent(side), to));
    }
    return best;
  }
  // semua bidak yang terancam dimakan `side`, satu entri per petak, paling rugi di atas
  function threats(s, side) {
    const found = new Map();
    for (const m of legal(s, side)) {
      if (!m.captured || type(m.captured) === 'K') continue;
      const next = E.applyMove({ ...s, turn: side }, m);
      const net = cfg.value[type(m.captured)] - exchange(next, E.opponent(side), m.to);
      const key = `${m.to.r},${m.to.c}`;
      if (net >= 0 && (!found.has(key) || net > found.get(key).net)) found.set(key, { m, net });
    }
    return [...found.values()].sort((a, b) => b.net - a.net);
  }
  const mates = (s, side) => legal(s, side).find((m) => {
    const n = E.applyMove({ ...s, turn: side }, m), foe = E.opponent(side);
    return E.isInCheck(n, foe) && !legal(n, foe).length;
  });
  const describe = (t) => `${cfg.name(t.m.piece)} bisa makan ${cfg.name(t.m.captured)} di ${cfg.square(t.m.to)}`;

  const sq = (p) => document.querySelector(`#board [data-r="${p.r}"][data-c="${p.c}"]`);
  let layer;
  const wipe = () => { layer?.remove(); layer = null; };
  function arrows(items) {
    wipe();
    const host = document.getElementById('board');
    const b = host.getBoundingClientRect(), NS = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
    layer = make('svg', { width: b.width, height: b.height });
    layer.style.cssText = `position:absolute;left:${b.left + scrollX}px;top:${b.top + scrollY}px;z-index:20;pointer-events:none`;
    for (const { m, color } of items) {
      const to = at(sq(m.to)), from = m.from ? at(sq(m.from)) : { x: to.x, y: to.y - to.w };
      const x1 = from.x - b.left - scrollX, y1 = from.y - b.top - scrollY, x2 = to.x - b.left - scrollX, y2 = to.y - b.top - scrollY;
      const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, ex = x2 - ux * 14, ey = y2 - uy * 14;
      const line = make('line', { x1, y1, x2: ex, y2: ey, stroke: color, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: .85, 'stroke-dasharray': len });
      const head = make('polygon', { points: `${x2},${y2} ${ex - uy * 11},${ey + ux * 11} ${ex + uy * 11},${ey - ux * 11}`, fill: color });
      const ring = make('circle', { cx: x2, cy: y2, r: to.w * .42, fill: 'none', stroke: color, 'stroke-width': 4 });
      if (!still) {
        line.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 600, fill: 'both' });
        ring.animate([{ opacity: 1 }, { opacity: .15 }, { opacity: 1 }], { duration: 900, iterations: 4 });
      }
      layer.append(ring, line, head);
    }
    document.body.append(layer);
  }
  function play_(m, glyph, marks) {
    wipe();
    const target = sq(m.to), piece = target?.querySelector('span:not(.coord)');
    const from = m.from ? sq(m.from) : document.getElementById('board');
    if (piece) piece.style.visibility = 'hidden';
    fly(piece?.textContent || glyph, from, target, at(target).w * .7, () => {
      const now = sq(m.to)?.querySelector('span:not(.coord)');
      if (now) now.style.visibility = '';
      if (piece) piece.style.visibility = '';
      arrows(marks);
    });
  }
  addEventListener('resize', wipe);
  btn.addEventListener('click', wipe);

  function report(before, after, m, mine) {
    const me = before.turn, foe = E.opponent(me);
    const danger = threats(after, foe), attack = threats(after, me), mate = mates(after, foe);
    const got = m.captured ? cfg.value[type(m.captured)] : 0;
    const lines = [
      got ? `Dapet ${cfg.name(m.captured)} (nilai ${got}).${game === 'shogi' ? ' Bisa di-drop.' : ''}`.replace(mine ? '' : 'Dapet', mine ? '' : 'Komputer makan') : '',
      E.isInCheck(after, foe) ? 'Skak!' : '',
      ...cfg.ideas(before, m),
    ];
    const marks = [];
    let alt;
    const mark = (move, color) => marks.push({ m: move, color });
    // tampilkan sampai 3 ancaman ke bidakmu: merah = rugi, kuning = tukar senilai
    const warn = (list_) => {
      for (const t of list_.slice(0, 3)) {
        lines.push(t.net > 0 ? `🔴 Awas, ${describe(t)}.` : `🟡 Bisa tukar: ${describe(t)}.`);
        mark(t.m, t.net > 0 ? '#e5534b' : '#e8c468');
      }
      if (list_.length > 3) lines.push(`+${list_.length - 3} ancaman lain.`);
    };
    if (mine) {
      if (mate) { lines.push(`🔴 Terancam skakmat!`); mark(mate, '#e5534b'); }
      warn(danger);
      if (!mate && !danger.length) lines.push('✅ Aman.');
      if (attack.length && attack[0].net > 0) { lines.push(`🟢 Ancamanmu: ${describe(attack[0])}.`); mark(attack[0].m, '#4cc38a'); }
      if (mate || (danger.length && danger[0].net > got)) {
        alt = E.chooseAIMove(before, cfg.depth);
        if (alt) lines.push(`💡 Saran: ${cfg.notation(alt, before)}.`);
      }
    } else {
      // di sini giliranmu: peringatkan SEBELUM kamu jalan
      warn(attack);
      if (!attack.length) lines.push('✅ Belum ada ancaman.');
      if (danger.length && danger[0].net > 0) { lines.push(`🟢 Kesempatan! ${describe(danger[0])}.`); mark(danger[0].m, '#4cc38a'); }
      if (mate) lines.push('🟢 Ada skakmat!');
      else if (attack.length && attack[0].net > 0) {
        alt = E.chooseAIMove(after, cfg.depth);
        if (alt) lines.push(`💡 Saran: ${cfg.notation(alt, after)}.`);
      }
    }
    const glyph = cfg.name(m.piece || m.piece_color_type);
    const item = say(`${mine ? 'Kamu' : 'Komputer'}: ${cfg.notation(m, before)}`, lines);
    list.querySelectorAll('button').forEach((x) => x.remove());
    const current = () => state === after;
    const button = (text, fn) => { const x = el('button', text, 'margin:4px 6px 0 0;padding:4px 10px;font-size:.8rem'); x.className = 'btn secondary'; x.onclick = () => { if (current()) fn(); else x.textContent = 'Posisinya udah berubah'; }; item.append(x); };
    button('▶ Lihat lagi', () => play_(m, glyph, marks));
    if (alt) button('💡 Liat sarannya', () => arrows([{ m: alt, color: '#58a6ff' }]));
    if (current()) play_(m, glyph, marks);
  }
  const later = (...a) => { if (on) setTimeout(() => report(...a), 0); };
  const play = playMove, ai = aiTurn;
  playMove = (m) => { const before = state; play(m); later(before, state, m, true); };
  const run = () => { const before = state; ai(); if (state !== before) later(before, state, lastMove, false); };
  // saat Train aktif, komputer nunggu sebentar supaya animasi & panahmu kelihatan
  aiTurn = () => { const s = state; if (on) setTimeout(() => { if (state === s && aiThinking) run(); }, 2200); else run(); };
  reset('newGameBtn'); reset('colorSeg');
}

if (game === 'chess') {
  const names = { P: 'pion', N: 'kuda', B: 'gajah', R: 'benteng', Q: 'menteri', K: 'raja' };
  board({
    E: ChessEngine, depth: 3, legal: (s, c) => ChessEngine.legalMoves(s, c),
    value: { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 },
    name: (p) => names[p[1]], square: (q) => ChessEngine.sq(q.r, q.c), notation: (m, s) => toSAN(m, s),
    ideas: (s, m) => {
      const t = m.piece[1], opening = history.length <= 16;
      if (String(m.flag).startsWith('castle')) return ['Rokade, raja aman.'];
      if (opening && t === 'Q') return ['Menteri kecepetan keluar.'];
      if (opening && (t === 'N' || t === 'B')) return ['Bagus, perwira keluar.'];
      if (opening && t === 'P' && [3, 4].includes(m.to.c)) return ['Bagus, kuasai tengah.'];
      if (t === 'K') return ['Raja bisa terbuka.'];
      return [];
    },
  });
}
if (game === 'shogi') {
  const names = { P: '歩', L: '香', N: '桂', S: '銀', G: '金', B: '角', R: '飛', K: '王', '+P': 'と', '+L': '杏', '+N': '圭', '+S': '全', '+B': '馬', '+R': '龍' };
  board({
    E: ShogiEngine, depth: 2, legal: (s, c) => ShogiEngine.legalMovesAll(s, c),
    value: { P: 1, L: 3, N: 4, S: 5, G: 6, B: 8, R: 10, K: 0, '+P': 7, '+L': 6, '+N': 6, '+S': 6, '+B': 11, '+R': 12 },
    name: (p) => names[ShogiEngine.ptype(p)], square: (q) => squareLabel(q.r, q.c), notation: (m) => moveToNotation(m),
    ideas: (s, m) => m.promote ? ['Promosi! Geraknya berubah.']
      : m.piece && ['K', 'G'].includes(ShogiEngine.ptype(m.piece)) ? ['金銀 jaga dekat raja.'] : [],
  });
}

// ---------- Poker ----------
if (game === 'poker') {
  const pct = (x) => `${Math.round(x * 100)}%`;
  const apply = applyAction;
  applyAction = (seat, a) => {
    const p = players[seat], me = players[0];
    const call = Math.max(0, currentBet - p.roundBet), pot = totalPot(), stack = p.stack, street = phase;
    apply(seat, a);
    if (!on || !me.hole.length) return;
    const foes = activeNonFolded().filter((x) => x.seat !== 0).length;
    const odds = () => { const e = PokerEngine.estimateEquity(me.hole, community, Math.max(1, foes), 1500); return e.win + e.tie / 2; };
    const lines = [];
    const chip = () => fly('🪙', document.getElementById(`seat-${seat}`), document.getElementById('potLabel'));
    if (['call', 'bet', 'raise'].includes(a.type)) chip();
    else if (a.type === 'fold') fly('🂠', document.getElementById(`seat-${seat}`), document.getElementById('communityCards'));
    if (seat === 0) {
      const eq = odds(), need = call / (pot + call || 1), ev = Math.round(eq * (pot + call) - call);
      lines.push(bar('Peluang menangmu', eq, '#4cc38a'));
      if (call) lines.push(bar('Minimal biar call worth it', need, '#e8c468'));
      if (a.type === 'fold') lines.push(!call ? '⚠️ Harusnya check, gratis.' : eq > need + 0.08 ? `⚠️ Call masih untung (±${ev}).` : '✅ Fold oke, kemahalan.');
      else if (a.type === 'call') lines.push(`Call ${Math.min(call, stack)}. ${eq >= need ? '✅ Oke.' : '⚠️ Rugi kalau sering.'}`);
      else if (a.type === 'check') lines.push(eq > 0.6 ? '💡 Kartu kuat, coba bet.' : '✅ Check oke.');
      else { const risk = p.roundBet; lines.push(`Pasang ${risk}, bisa di-raise.`, eq > 1 / (foes + 1) + 0.1 ? '✅ Kartu bagus.' : '⚠️ Gertak, untung kalau lawan fold.'); }
    } else {
      lines.push({ fold: 'Saingan berkurang.', check: 'Biasa aja, atau jebakan.', call: 'Mungkin nunggu kartu.', bet: 'Kuat, atau gertak.', raise: 'Awas, biasanya kuat.' }[a.type]);
      const due = currentBet - me.roundBet;
      if (!me.folded && !me.allIn && due > 0 && (a.type === 'bet' || a.type === 'raise')) lines.push(`Call ${due}: butuh ${pct(due / (totalPot() + due))}, kamu ${pct(odds())}.`);
    }
    say(`${seat === 0 ? 'Kamu' : p.name} (${street}): ${p.lastAction}`, lines);
  };
  reset('startBtn');
}

// ---------- Figgie ----------
if (game === 'figgie') {
  const sym = FiggieEngine.SUIT_SYMBOL;
  const info = (s) => { const p = FiggieEngine.goalProbs(players[0].hand)[s]; return { p, pc: `${Math.round(p * 100)}%`, val: Math.round(2 + p * 28) }; };
  const report = (who, verb, suit, price) => {
    const { p, pc, val } = info(suit), mine = who === 0;
    const lines = [bar(`Peluang ${sym[suit]} jadi goal`, p, '#4cc38a'), `Harga wajar ±${val}.`];
    if (mine) {
      const buying = verb === 'membeli' || verb === 'pasang bid';
      const good = buying ? price <= val : price >= val;
      lines.push(good ? '✅ Harga oke.' : '⚠️ Harga jelek.',
        buying ? `Risiko zonk ${Math.round((1 - p) * 100)}%, bisa hilang ${price}.` : `Risiko lepas kartu goal ${pc}.`);
    } else {
      lines.push({ membeli: 'Dia ngumpulin ini.', menjual: 'Mungkin bukan goal.', 'pasang bid': price > val ? '💡 Bid mahal, jual.' : 'Bid murah, tahan.', 'pasang ask': price < val ? '💡 Ask murah, beli.' : 'Ask kemahalan.' }[verb]);
    }
    const chip = (i) => document.querySelectorAll('#playersRow .player-chip')[i];
    const card = document.querySelector(`[data-card="${suit}"]`);
    const out = verb === 'menjual' || verb === 'pasang ask';
    setTimeout(() => fly(sym[suit], out ? chip(who) : card, out ? card : chip(who), 34), 0);
    say(`${mine ? 'Kamu' : players[who].name} ${verb} ${sym[suit]} @ ${price}`, lines);
  };
  const wrap = (fn, verb, priceOf) => (who, suit, x) => {
    const price = priceOf(suit, x), ok = fn(who, suit, x);
    if (ok && on) report(who, verb, suit, price);
    return ok;
  };
  buyAtAsk = wrap(buyAtAsk, 'membeli', (s) => market[s].ask?.price);
  sellAtBid = wrap(sellAtBid, 'menjual', (s) => market[s].bid?.price);
  postBid = wrap(postBid, 'pasang bid', (s, x) => x);
  postAsk = wrap(postAsk, 'pasang ask', (s, x) => x);
  // saat Train aktif: bot 4x lebih jarang bergerak dan jam berjalan setengah kecepatan
  const tick = botsTick; let n = 0, sec = 0;
  botsTick = () => { if (!on || ++n % 4 === 0) tick(); };
  setInterval(() => { if (on && roundActive && ++sec % 2) timeLeft++; }, 1000);
  reset('startBtn');
}
})();
