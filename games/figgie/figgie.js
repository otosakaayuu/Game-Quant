const F = window.FiggieEngine;

const ANTE = 50;
const PER_CARD_VALUE = 10;
const ROUND_SECONDS = 75;
const START_CHIPS = 300;
const NAMES = ['You', 'Bot Sari', 'Bot Doni', 'Bot Rina'];
const PERSONALITY = [
  null,
  { noise: 3, spread: 2, activity: 0.55 },
  { noise: 5, spread: 4, activity: 0.4 },
  { noise: 2, spread: 3, activity: 0.5 },
];

let players = [];
let market = {};
let commonSuit = null, goalSuit = null, shortSuit = null, trueCounts = null;
let pot = 0;
let roundActive = false;
let revealed = false;
let timeLeft = 0;
let timerHandle = null;
let botHandle = null;
let log = [];
let lastSummary = null;

const playersRowEl = document.getElementById('playersRow');
const marketGridEl = document.getElementById('marketGrid');
const timerEl = document.getElementById('timer');
const timerRingEl = document.getElementById('timerRing');
const timerProgressEl = document.getElementById('timerProgress');
const startBtn = document.getElementById('startBtn');
const revealPanelEl = document.getElementById('revealPanel');
const logEl = document.getElementById('logPanel');
const RING_CIRCUMFERENCE = 2 * Math.PI * 26;
timerProgressEl.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;

function initPlayers() {
  players = NAMES.map((name, i) => ({ idx: i, name, isHuman: i === 0, chips: START_CHIPS, hand: [] }));
}

function logMsg(m) { log.unshift(m); if (log.length > 60) log.pop(); }

function clearMarket() {
  market = { S: { bid: null, ask: null }, C: { bid: null, ask: null }, H: { bid: null, ask: null }, D: { bid: null, ask: null } };
}

function startRound() {
  for (const p of players) {
    if (p.chips < ANTE) { p.chips += START_CHIPS; logMsg(`${p.name} tops up with ${START_CHIPS} chips.`); }
    p.chips -= ANTE;
  }
  pot = ANTE * players.length;
  const round = F.buildRound();
  commonSuit = round.commonSuit; goalSuit = round.goalSuit; shortSuit = round.shortSuit; trueCounts = round.counts;
  for (let i = 0; i < 4; i++) players[i].hand = round.hands[i];
  clearMarket();
  revealed = false;
  lastSummary = null;
  log = [];
  logMsg('Round started. Antes collected, cards dealt. Trading is open.');
  timeLeft = ROUND_SECONDS;
  roundActive = true;

  if (timerHandle) clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 0) { clearInterval(timerHandle); endRound(); }
    render();
  }, 1000);

  if (botHandle) clearInterval(botHandle);
  botHandle = setInterval(botsTick, 750);

  render();
}

function endRound() {
  roundActive = false;
  revealed = true;
  if (botHandle) clearInterval(botHandle);
  clearMarket();

  const holdings = players.map((p) => p.hand.filter((s) => s === goalSuit).length);
  const result = F.computePayouts(holdings, pot, PER_CARD_VALUE);
  for (let i = 0; i < players.length; i++) players[i].chips += result.payouts[i];
  lastSummary = { holdings, result };

  logMsg(`Goal suit was ${F.SUIT_NAME[goalSuit]} ${F.SUIT_SYMBOL[goalSuit]} (${trueCounts[goalSuit]} in the deck). Common suit: ${F.SUIT_NAME[commonSuit]}. Short suit: ${F.SUIT_NAME[shortSuit]} ${F.SUIT_SYMBOL[shortSuit]} (8 in the deck).`);
  for (let i = 0; i < players.length; i++) {
    logMsg(`${players[i].name}: held ${holdings[i]} goal cards, paid ${result.payouts[i]} chips.`);
  }
  render();
}

// ---------- market actions ----------
function postBid(playerIdx, suit, price) {
  const p = players[playerIdx];
  if (!(price > 0) || price > p.chips) return false;
  const cur = market[suit].bid;
  if (cur && cur.price >= price && cur.playerIdx !== playerIdx) return false;
  market[suit].bid = { price, playerIdx };
  return true;
}
function postAsk(playerIdx, suit, price) {
  const p = players[playerIdx];
  const held = p.hand.filter((s) => s === suit).length;
  if (held <= 0 || !(price > 0)) return false;
  const cur = market[suit].ask;
  if (cur && cur.price <= price && cur.playerIdx !== playerIdx) return false;
  market[suit].ask = { price, playerIdx };
  return true;
}
function buyAtAsk(playerIdx, suit) {
  const ask = market[suit].ask;
  if (!ask || ask.playerIdx === playerIdx) return false;
  const buyer = players[playerIdx], seller = players[ask.playerIdx];
  if (buyer.chips < ask.price) return false;
  const sellIdx = seller.hand.indexOf(suit);
  if (sellIdx === -1) { market[suit].ask = null; return false; }
  seller.hand.splice(sellIdx, 1);
  buyer.hand.push(suit);
  buyer.chips -= ask.price; seller.chips += ask.price;
  logMsg(`${buyer.name} buys ${F.SUIT_SYMBOL[suit]} from ${seller.name} for ${ask.price}.`);
  market[suit].ask = null;
  return true;
}
function sellAtBid(playerIdx, suit) {
  const bid = market[suit].bid;
  if (!bid || bid.playerIdx === playerIdx) return false;
  const seller = players[playerIdx], buyer = players[bid.playerIdx];
  const sellIdx = seller.hand.indexOf(suit);
  if (sellIdx === -1) return false;
  if (buyer.chips < bid.price) { market[suit].bid = null; return false; }
  seller.hand.splice(sellIdx, 1);
  buyer.hand.push(suit);
  buyer.chips -= bid.price; seller.chips += bid.price;
  logMsg(`${seller.name} sells ${F.SUIT_SYMBOL[suit]} to ${buyer.name} for ${bid.price}.`);
  market[suit].bid = null;
  return true;
}

// ---------- bot heuristic trading ----------
function estimateValues(hand) {
  const p = F.goalProbs(hand), v = {};
  for (const s of F.SUITS) v[s] = 2 + p[s] * 28;
  return v;
}

function botsTick() {
  if (!roundActive) return;
  for (let i = 1; i < players.length; i++) {
    const pers = PERSONALITY[i];
    if (Math.random() > pers.activity) continue;
    botActOnce(i, pers);
  }
  render();
}

function botActOnce(playerIdx, pers) {
  const p = players[playerIdx];
  const values = estimateValues(p.hand);
  const counts = F.countBy(p.hand);
  const suits = F.SUITS.slice().sort(() => Math.random() - 0.5);

  for (const suit of suits) {
    const val = values[suit] + (Math.random() * 2 - 1) * pers.noise;
    const book = market[suit];

    // arbitrage: ask priced below my value -> buy
    if (book.ask && book.ask.playerIdx !== playerIdx && book.ask.price < val - 1 && p.chips >= book.ask.price) {
      buyAtAsk(playerIdx, suit);
      return;
    }
    // arbitrage: bid priced above my value, and I hold some -> sell
    if (book.bid && book.bid.playerIdx !== playerIdx && book.bid.price > val + 1 && counts[suit] > 0) {
      sellAtBid(playerIdx, suit);
      return;
    }
  }

  // otherwise, improve a quote on a random suit
  const suit = suits[0];
  const val = values[suit];
  if (counts[suit] > 1 && Math.random() < 0.5) {
    const price = Math.max(1, Math.round(val + pers.spread));
    if (!market[suit].ask || market[suit].ask.price > price) postAsk(playerIdx, suit, price);
  } else if (p.chips > val) {
    const price = Math.max(1, Math.round(val - pers.spread));
    if (!market[suit].bid || market[suit].bid.price < price) postBid(playerIdx, suit, price);
  }
}

// ---------- rendering ----------
function buildMarket() {
  marketGridEl.innerHTML = F.SUITS.map((s) => {
    const c = F.suitColor(s);
    const btn = (act, label) => `<button class="btn secondary" data-act="${act}" data-suit="${s}">${label}</button>`;
    return `<div class="suit-card panel" data-card="${s}"><div class="suit-accent ${c}"></div><div class="suit-card-inner">
      <div class="suit-head"><span class="suit-glyph ${c}">${F.SUIT_SYMBOL[s]}</span><span class="suit-name">${F.SUIT_NAME[s]}</span><span class="my-count"></span></div>
      <div class="my-hand-mini"></div>
      <div class="book-row"><div class="book-pill bid"><span class="lbl">Bid</span><span class="val"></span></div><div class="book-pill ask"><span class="lbl">Ask</span><span class="val"></span></div></div>
      <div class="suit-actions">${btn('buy', 'Buy')}${btn('sell', 'Sell')}</div>
      <div class="post-row"><input type="number" min="1" value="8" data-bid>${btn('postbid', 'Bid')}<input type="number" min="1" value="12" data-ask>${btn('postask', 'Ask')}</div>
    </div></div>`;
  }).join('');
}
marketGridEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn || !roundActive) return;
  const { suit, act } = btn.dataset;
  const val = (k) => parseInt(btn.parentElement.querySelector(k).value, 10);
  if (act === 'buy') buyAtAsk(0, suit);
  else if (act === 'sell') sellAtBid(0, suit);
  else if (act === 'postbid') postBid(0, suit, val('[data-bid]'));
  else postAsk(0, suit, val('[data-ask]'));
  render();
});

function render() {
  timerEl.textContent = roundActive ? `${String(Math.floor(timeLeft / 60)).padStart(1, '0')}:${String(timeLeft % 60).padStart(2, '0')}` : revealed ? 'Round over' : 'Ready';
  const urgent = roundActive && timeLeft <= 15;
  timerEl.classList.toggle('urgent', urgent);
  timerRingEl.classList.toggle('urgent', urgent);
  const frac = roundActive ? Math.max(0, timeLeft / ROUND_SECONDS) : revealed ? 0 : 1;
  timerProgressEl.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - frac)}`;
  startBtn.textContent = revealed || (!roundActive && timeLeft === 0 && players[0].hand.length === 0) ? (log.length ? 'Next round' : 'Start round') : 'Start round';
  startBtn.disabled = roundActive;

  playersRowEl.innerHTML = '';
  for (const p of players) {
    const div = document.createElement('div');
    div.className = 'player-chip panel' + (p.isHuman ? ' you' : '');
    const initial = p.isHuman ? 'Y' : p.name.replace('Bot ', '')[0];
    div.innerHTML = `<div class="pname"><span class="avatar">${initial}</span>${p.name}</div><div class="chips-val">${p.chips} chips</div><div>${p.hand.length} cards${p.isHuman ? '' : ' (hidden)'}</div>`;
    playersRowEl.appendChild(div);
  }

  const human = players[0];
  const myCounts = F.countBy(human.hand);
  if (!marketGridEl.children.length) buildMarket();
  for (const suit of F.SUITS) {
    const q = (sel) => marketGridEl.querySelector(`[data-card="${suit}"] ${sel}`);
    const book = market[suit], color = F.suitColor(suit), none = myCounts[suit] === 0;
    q('.my-count').textContent = `you hold ${myCounts[suit]}`;
    q('.my-hand-mini').innerHTML = `<div class="mini-card ${color}">${F.SUIT_SYMBOL[suit]}</div>`.repeat(myCounts[suit]);
    q('.bid .val').textContent = book.bid ? book.bid.price : '—';
    q('.ask .val').textContent = book.ask ? book.ask.price : '—';
    q('[data-act=buy]').disabled = !roundActive || !book.ask || book.ask.playerIdx === 0;
    q('[data-act=sell]').disabled = !roundActive || !book.bid || book.bid.playerIdx === 0 || none;
    q('[data-act=postbid]').disabled = q('[data-bid]').disabled = !roundActive;
    q('[data-act=postask]').disabled = q('[data-ask]').disabled = !roundActive || none;
  }

  if (revealed && lastSummary) {
    revealPanelEl.style.display = 'block';
    const { holdings, result } = lastSummary;
    let rows = '';
    for (let i = 0; i < players.length; i++) {
      rows += `<tr><td>${players[i].name}${result.bonusWinners.includes(i) ? ' 🏆' : ''}</td><td>${holdings[i]}</td><td>${result.payouts[i]}</td></tr>`;
    }
    const maxCount = 12;
    let bars = '';
    for (const suit of F.SUITS) {
      const n = trueCounts[suit];
      const kind = suit === goalSuit ? 'goal' : suit === shortSuit ? 'short' : 'mid';
      const heightPct = Math.round((n / maxCount) * 100);
      bars += `
        <div class="deck-bar-col">
          <span class="count ${kind === 'goal' ? 'goal' : ''}">${n}</span>
          <div class="deck-bar-track"><div class="deck-bar-fill ${kind}" style="height:${heightPct}%"></div></div>
          <span class="glyph ${F.suitColor(suit)}">${F.SUIT_SYMBOL[suit]}</span>
        </div>`;
    }
    revealPanelEl.innerHTML = `
      <h3>Goal suit: ${F.SUIT_SYMBOL[goalSuit]} ${F.SUIT_NAME[goalSuit]} — ${trueCounts[goalSuit]} in the deck</h3>
      <p style="color:var(--chalk-dim); font-family:var(--mono); font-size:0.85rem;">Common (12-card) suit was ${F.SUIT_SYMBOL[commonSuit]} ${F.SUIT_NAME[commonSuit]}. Short suit was ${F.SUIT_SYMBOL[shortSuit]} ${F.SUIT_NAME[shortSuit]} (8 in the deck). Majority bonus (${result.bonusPot} chips) goes to whoever held the most goal-suit cards.</p>
      <div class="deck-bars">${bars}</div>
      <table class="payout-table"><thead><tr><th>Player</th><th>Goal cards held</th><th>Payout</th></tr></thead><tbody>${rows}</tbody></table>
    `;
  } else {
    revealPanelEl.style.display = 'none';
  }

  logEl.innerHTML = log.map((l) => `<div>${l}</div>`).join('');
}

startBtn.addEventListener('click', startRound);

initPlayers();
clearMarket();
render();
