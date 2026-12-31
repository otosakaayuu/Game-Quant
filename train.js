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
const clear = () => list.replaceChildren(el('p', 'Train aktif. Mainkan seperti biasa, penjelasan muncul di sini setiap ada langkah (yang terbaru di atas).'));
btn.onclick = () => {
  on = !on;
  btn.textContent = on ? '🎓 Train: aktif' : '🎓 Train: mati';
  list.style.display = on ? 'block' : 'none';
  document.body.style.paddingBottom = on ? '48vh' : '';
  if (on) clear();
};
function say(title, lines) {
  const item = el('div', '', 'border-bottom:1px solid #8886;padding:6px 0');
  item.append(el('strong', title), ...lines.filter(Boolean).map((t) => el('div', t)));
  list.prepend(item);
  while (list.children.length > 30) list.lastChild.remove();
}
const reset = (id) => document.getElementById(id)?.addEventListener('click', () => { if (on) clear(); });

// ---------- Catur & Shogi ----------
function board(cfg) {
  const { E } = cfg;
  const legal = (s, side) => cfg.legal({ ...s, turn: side, ep: s.turn === side ? s.ep : null }, side);
  const type = (p) => E.ptype(p);
  // pukulan yang menguntungkan bagi `side`, dengan memperhitungkan pukulan balasan
  function threats(s, side) {
    const out = [];
    for (const m of legal(s, side)) {
      if (!m.captured || type(m.captured) === 'K') continue;
      const next = E.applyMove({ ...s, turn: side }, m);
      const back = legal(next, E.opponent(side)).some((r) => r.to.r === m.to.r && r.to.c === m.to.c);
      const gain = cfg.value[type(m.captured)];
      const net = gain - (back ? cfg.value[type(m.piece)] || 99 : 0);
      if (net > 0) out.push({ m, net, back });
    }
    return out.sort((a, b) => b.net - a.net);
  }
  const mates = (s, side) => legal(s, side).find((m) => {
    const n = E.applyMove({ ...s, turn: side }, m), foe = E.opponent(side);
    return E.isInCheck(n, foe) && !legal(n, foe).length;
  });
  const describe = (t) => `${cfg.name(t.m.captured)} di ${cfg.square(t.m.to)} bisa dipukul ${cfg.name(t.m.piece)} (untung bersih ±${t.net}${t.back ? ', walau dibalas' : ', tidak ada balasan'})`;

  function report(before, after, m, mine) {
    const me = before.turn, foe = E.opponent(me);
    const danger = threats(after, foe), attack = threats(after, me), mate = mates(after, foe);
    const got = m.captured ? cfg.value[type(m.captured)] : 0;
    const lines = [
      got ? `Memukul ${cfg.name(m.captured)} (nilai ${got}).${game === 'shogi' ? ' Bidak itu masuk tangan dan bisa di-drop.' : ''}` : m.from ? `${cfg.name(m.piece)}: ${cfg.square(m.from)} → ${cfg.square(m.to)}.` : `Drop ${cfg.name(m.piece_color_type)} ke ${cfg.square(m.to)}. Tidak bisa ditarik lagi, pastikan petaknya aman.`,
      E.isInCheck(after, foe) ? 'Skak: lawan wajib menjawab dulu.' : '',
      ...cfg.ideas(before, m),
    ];
    if (mine) {
      lines.push(mate ? `⚠️ Risiko sangat besar: lawan bisa skakmat dengan ${cfg.notation(mate, after)}.`
        : danger.length ? `⚠️ Risiko: ${danger.slice(0, 2).map(describe).join('; ')}.`
        : '✅ Risiko langsung: tidak terlihat pukulan yang merugikanmu dalam satu langkah.');
      if (attack.length) lines.push(`🎯 Ancamanmu berikutnya: ${describe(attack[0])}.`);
      if (mate || (danger.length && danger[0].net > got)) {
        const alt = E.chooseAIMove(before, cfg.depth);
        if (alt) lines.push(`💡 Coba pertimbangkan: ${cfg.notation(alt, before)}. Ini saran mesin sederhana, cek lagi balasannya.`);
      }
    } else {
      lines.push(attack.length ? `⚠️ Ancaman komputer: ${describe(attack[0])}. Pindahkan, lindungi, atau cari serangan yang lebih besar.` : 'Komputer belum punya ancaman pukulan yang menguntungkan.');
      if (danger.length) lines.push(`🎯 Peluangmu: ${describe(danger[0])}.`);
      if (mate) lines.push(`🎯 Kamu bisa skakmat! Cari langkahnya.`);
    }
    say(`${mine ? 'Langkahmu' : 'Langkah komputer'}: ${cfg.notation(m, before)}`, lines);
  }
  const later = (...a) => { if (on) setTimeout(() => report(...a), 0); };
  const play = playMove, ai = aiTurn;
  playMove = (m) => { const before = state; play(m); later(before, state, m, true); };
  aiTurn = () => { const before = state; ai(); if (state !== before) later(before, state, lastMove, false); };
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
      if (String(m.flag).startsWith('castle')) return ['Rokade: raja lebih aman dan benteng ikut aktif. Bagus.'];
      if (opening && t === 'Q') return ['Menteri keluar terlalu awal bisa dikejar bidak kecil, kamu jadi rugi tempo.'];
      if (opening && (t === 'N' || t === 'B')) return ['Mengembangkan perwira: prinsip pembukaan yang baik.'];
      if (opening && t === 'P' && [3, 4].includes(m.to.c)) return ['Pion tengah membuka ruang dan jalur perwira.'];
      if (t === 'K') return ['Raja bergerak: hak rokade hilang dan raja bisa lebih terbuka.'];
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
    ideas: (s, m) => m.promote ? ['Promosi menambah daya gerak. Perhatikan: arah gerak lamanya bisa berubah.']
      : m.piece && ['K', 'G'].includes(ShogiEngine.ptype(m.piece)) ? ['Cek pertahanan raja: 金 dan 銀 sebaiknya tetap dekat raja.'] : [],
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
    if (seat === 0) {
      const eq = odds(), need = call / (pot + call || 1), ev = Math.round(eq * (pot + call) - call);
      lines.push(`Peluang menang ±${pct(eq)} lawan ${foes} kartu acak.${call ? ` Pot odds: butuh ${pct(need)} untuk call.` : ''}`);
      if (a.type === 'fold') lines.push(!call ? '⚠️ Fold padahal bisa check gratis: peluangmu dibuang.' : eq > need + 0.08 ? `⚠️ Secara angka call masih untung (EV ±${ev}). Fold wajar kalau kamu yakin lawan kuat.` : '✅ Fold aman: peluangmu tidak sebanding dengan harganya.');
      else if (a.type === 'call') lines.push(`Risiko: ${Math.min(call, stack)} chip. EV kasar ${ev >= 0 ? '+' : ''}${ev}. ${eq >= need ? '✅ Call masuk akal.' : '⚠️ Jangka panjang rugi.'}`);
      else if (a.type === 'check') lines.push(eq > 0.6 ? '💡 Tanganmu kuat. Bet bisa menambah nilai pot.' : '✅ Check: lihat kartu berikutnya tanpa risiko chip.');
      else { const risk = p.roundBet; lines.push(`Risiko: taruhanmu di ronde ini ${risk} chip, bisa di-raise balik.`, eq > 1 / (foes + 1) + 0.1 ? '✅ Taruhan untuk nilai: tanganmu di atas rata-rata.' : '⚠️ Ini cenderung bluff. Untung hanya kalau lawan sering fold; makin banyak lawan makin sulit.'); }
    } else {
      lines.push({ fold: 'Keluar. Lawanmu berkurang, peluangmu naik.', check: 'Sering berarti tangan biasa, tapi bisa juga jebakan.', call: 'Punya sesuatu atau menunggu kartu (draw).', bet: 'Menunjukkan kekuatan, atau bluff.', raise: 'Sinyal kuat. Peluangmu yang sebenarnya kemungkinan lebih rendah dari hitungan kartu acak.' }[a.type]);
      const due = currentBet - me.roundBet;
      if (!me.folded && !me.allIn && due > 0 && (a.type === 'bet' || a.type === 'raise')) lines.push(`Untukmu: call ${due} ke pot ${totalPot()}, butuh peluang ${pct(due / (totalPot() + due))}. Punyamu ±${pct(odds())}.`);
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
    const lines = [`Peluang ${sym[suit]} jadi goal suit (dari kartumu): ${pc}. Perkiraan kasar nilai 1 kartu: ${val} chip.`];
    if (mine) {
      const buying = verb === 'membeli' || verb === 'pasang bid';
      const good = buying ? price <= val : price >= val;
      lines.push(`${good ? '✅ Harga bagus' : '⚠️ Harga kurang bagus'} menurut perkiraan ini.`,
        buying ? `Risiko${verb === "pasang bid" ? " kalau terisi" : ""}: ${Math.round((1 - p) * 100)}% kartu ini tidak bernilai dan ${price} chip hangus.` : `Risiko: ${pc} kamu melepas kartu goal (10 chip + peluang bonus mayoritas).`);
    } else {
      lines.push({ membeli: 'Ia menganggap suit ini layak dikumpulkan, mungkin ia memegang sedikit suit 12-kartunya atau mengincar goal.', 'menjual': 'Ia rela melepasnya: mungkin menurutnya bukan goal.', 'pasang bid': `Ia mau beli di ${price}. ${price > val ? '💡 Di atas perkiraanmu, pertimbangkan Sell.' : 'Menjual di harga ini belum menarik.'}`, 'pasang ask': `Ia mau jual di ${price}. ${price < val ? '💡 Di bawah perkiraanmu, pertimbangkan Buy.' : 'Membeli di harga ini belum menarik.'}` }[verb]);
    }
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
