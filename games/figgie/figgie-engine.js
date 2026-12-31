// Figgie core logic. Figgie cards only have a suit (no rank) — the whole game is
// about inferring which suit is scarce/abundant from the 10 cards you're dealt.

const SUITS = ['S', 'C', 'H', 'D'];
const SUIT_SYMBOL = { S: '♠', C: '♣', H: '♥', D: '♦' };
const SUIT_NAME = { S: 'Spades', C: 'Clubs', H: 'Hearts', D: 'Diamonds' };

const PARTNER = { S: 'C', C: 'S', H: 'D', D: 'H' };
function suitColor(s) { return (s === 'S' || s === 'C') ? 'black' : 'red'; }

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Builds one round: picks the goal suit (12 cards), its same-color short suit (8
// cards), and gives the other color's two suits 10 cards each. Deals 10 cards to
// each of 4 players.
function buildRound(rng = Math.random) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const commonSuit = pick(SUITS);
  const goalSuit = PARTNER[commonSuit];
  const shortSuit = pick(SUITS.filter((s) => s !== commonSuit));
  const counts = {};
  for (const s of SUITS) counts[s] = s === commonSuit ? 12 : s === shortSuit ? 8 : 10;

  let deck = [];
  for (const s of SUITS) for (let i = 0; i < counts[s]; i++) deck.push(s);
  deck = shuffle(deck, rng);

  const hands = [deck.slice(0, 10), deck.slice(10, 20), deck.slice(20, 30), deck.slice(30, 40)];
  return { commonSuit, goalSuit, shortSuit, counts, hands };
}

function countBy(hand) {
  const c = { S: 0, C: 0, H: 0, D: 0 };
  for (const s of hand) c[s]++;
  return c;
}

// P(each suit is the goal | my hand), over all 12 possible decks
function goalProbs(hand) {
  const h = countBy(hand), p = { S: 0, C: 0, H: 0, D: 0 };
  const C = (n, k) => { if (k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  let total = 0;
  for (const c of SUITS) for (const e of SUITS) {
    if (c === e) continue;
    let w = 1;
    for (const s of SUITS) w *= C(s === c ? 12 : s === e ? 8 : 10, h[s]);
    p[PARTNER[c]] += w; total += w;
  }
  for (const s of SUITS) p[s] /= total || 1;
  return p;
}

// holdings: array of {playerIdx, count} for the goal suit, one entry per player.
// Returns {payouts: [amounts per player idx], perCardValue, bonusPot, bonusWinners}
function computePayouts(holdingsByPlayer, pot, perCardValue) {
  const n = holdingsByPlayer.length;
  const payouts = new Array(n).fill(0);
  let totalGoalCards = 0;
  for (let i = 0; i < n; i++) {
    const pay = holdingsByPlayer[i] * perCardValue;
    payouts[i] += pay;
    totalGoalCards += holdingsByPlayer[i];
  }
  const spentOnCards = perCardValue * totalGoalCards;
  const bonusPot = Math.max(0, pot - spentOnCards);
  const maxHeld = Math.max(...holdingsByPlayer);
  const winners = [];
  for (let i = 0; i < n; i++) if (holdingsByPlayer[i] === maxHeld) winners.push(i);
  const share = Math.floor(bonusPot / winners.length);
  let remainder = bonusPot - share * winners.length;
  for (const w of winners) {
    payouts[w] += share + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return { payouts, bonusPot, bonusWinners: winners, maxHeld, totalGoalCards };
}

const api = { SUITS, SUIT_SYMBOL, SUIT_NAME, suitColor, shuffle, buildRound, countBy, computePayouts, goalProbs };

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.FiggieEngine = api;
