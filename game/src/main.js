// The Ninth Lantern — a deckbuilding card duel in one ES module.
// Climb nine lanterns: each floor is a card battle against a night-thing
// whose intent you can read. Win, draft one card of three into your deck,
// and face the Lantern-Eater under the ninth light. No dependencies, no
// network; every sprite is inline SVG and every sound is synthesized.

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------- seeded randomness (same seed, same climb) ----------
let seedState = (parseInt(params.get('seed') || '0', 10) || (Date.now() % 2147483647)) >>> 0;
function rnd() {
  seedState ^= seedState << 13; seedState >>>= 0;
  seedState ^= seedState >> 17;
  seedState ^= seedState << 5; seedState >>>= 0;
  return seedState / 4294967296;
}
const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- the card pool ----------
// dmg/block numbers are base values; text() renders what a card does now,
// folding in Strength so the hand never lies.
const CARDS = {
  strike:   { name: 'Lantern Strike', cost: 1, type: 'attack', art: '🏮', rarity: 'starter',
              text: (s) => `Deal <b>${6 + s.str}</b> damage.` },
  guard:    { name: 'Paper Guard', cost: 1, type: 'skill', art: '🛡️', rarity: 'starter',
              text: () => `Gain <b>6</b> Block.` },
  flare:    { name: 'Flare Jab', cost: 0, type: 'attack', art: '✨', rarity: 'common',
              text: (s) => `Deal <b>${3 + s.str}</b> damage. Draw 1 card.` },
  oilskin:  { name: 'Oilskin Coat', cost: 1, type: 'skill', art: '🧥', rarity: 'common',
              text: () => `Gain <b>8</b> Block.` },
  kindle:   { name: 'Kindle', cost: 1, type: 'skill', art: '🔥', rarity: 'common',
              text: () => `Apply <b>3 Burn</b>. Burn deals damage at the start of its turn.` },
  snip:     { name: 'Wick Snip', cost: 1, type: 'attack', art: '✂️', rarity: 'common',
              text: (s) => `Deal <b>${5 + s.str}</b> damage. Apply <b>1 Weak</b>.` },
  glare:    { name: 'Dazzling Glare', cost: 1, type: 'skill', art: '🌟', rarity: 'common',
              text: () => `Apply <b>2 Vulnerable</b>. Vulnerable takes +50% damage.` },
  twin:     { name: 'Twin Flames', cost: 1, type: 'attack', art: '🕯️', rarity: 'common',
              text: (s) => `Deal <b>${4 + s.str}</b> damage twice.` },
  bellows:  { name: 'Bellows Breath', cost: 1, type: 'skill', art: '💨', rarity: 'common',
              text: () => `Gain <b>1 Energy</b>. Draw 1 card. Exhaust.` },
  mend:     { name: 'Mend the Wick', cost: 1, type: 'skill', art: '🧵', rarity: 'common',
              text: () => `Heal <b>4</b>. Gain <b>4</b> Block. Exhaust.` },
  cleave:   { name: 'Ember Cleave', cost: 2, type: 'attack', art: '🪓', rarity: 'uncommon',
              text: (s) => `Deal <b>${13 + s.str}</b> damage. Apply <b>2 Burn</b>.` },
  aegis:    { name: 'Glass Aegis', cost: 2, type: 'skill', art: '🔮', rarity: 'uncommon',
              text: () => `Gain <b>14</b> Block. Draw 1 card.` },
  stoke:    { name: 'Stoke the Fire', cost: 1, type: 'power', art: '🌋', rarity: 'uncommon',
              text: () => `Gain <b>2 Strength</b>. Attacks deal +2 damage.` },
  moths:    { name: 'Moth Swarm', cost: 1, type: 'attack', art: '🦋', rarity: 'uncommon',
              text: (s) => `Deal <b>${2 + s.str}</b> damage 3 times.` },
  mirror:   { name: 'Mirror Polish', cost: 1, type: 'skill', art: '🪞', rarity: 'uncommon',
              text: () => `Double your Block. Draw 1 card.` },
  rally:    { name: 'Keeper’s Rally', cost: 0, type: 'skill', art: '📯', rarity: 'uncommon',
              text: () => `Draw 2 cards. Exhaust.` },
  phoenix:  { name: 'Phoenix Down', cost: 2, type: 'attack', art: '🦅', rarity: 'rare',
              text: (s) => `Deal <b>${18 + s.str}</b> damage. Heal <b>6</b>. Exhaust.` },
  sunwell:  { name: 'Sunwell', cost: 2, type: 'power', art: '☀️', rarity: 'rare',
              text: () => `At the start of each turn, gain <b>1 Energy</b> and <b>3 Block</b>.` },
  eclipse:  { name: 'Eclipse Edge', cost: 2, type: 'attack', art: '🌑', rarity: 'rare',
              text: (s) => `Deal <b>${10 + s.str}</b> damage. If the enemy intends to attack, deal <b>${10 + s.str}</b> more.` },
  heart:    { name: 'Second Heart', cost: 1, type: 'power', art: '💛', rarity: 'rare',
              text: () => `Heal <b>3</b> at the end of each turn.` },
  comet:    { name: 'Comet Tail', cost: 3, type: 'attack', art: '☄️', rarity: 'rare',
              text: (s) => `Deal <b>${24 + s.str}</b> damage. Apply <b>3 Vulnerable</b>.` },
  sanctuary:{ name: 'Sanctuary', cost: 3, type: 'skill', art: '⛩️', rarity: 'rare',
              text: () => `Gain <b>24</b> Block. Heal <b>8</b>. Exhaust.` },
};
const DRAFTABLE = Object.keys(CARDS).filter((k) => CARDS[k].rarity !== 'starter');

// ---------- the nine night-things ----------
// pattern entries: [kind, amount, label]; kind: hit / heavy / guard / hex / drain
const ENEMIES = [
  { name: 'Gutter Moth', epithet: 'it only wants the light, honestly', hp: 34, hue: '#c9b458',
    shape: 'moth', pattern: [['hit', 6], ['hit', 7], ['guard', 6]] },
  { name: 'Soot Sprite', epithet: 'a chimney’s bad mood, given wings', hp: 42, hue: '#8d99c9',
    shape: 'sprite', pattern: [['hit', 7], ['hex', 1], ['hit', 9]] },
  { name: 'The Paper Crane', epithet: 'folded from a letter never sent', hp: 50, hue: '#e8e2d0',
    shape: 'crane', pattern: [['hit', 8], ['hit', 5], ['hit', 5], ['guard', 9]] },
  { name: 'Brass Beetle', epithet: 'its shell rings like a dropped bell', hp: 62, hue: '#c98a3d',
    shape: 'beetle', pattern: [['guard', 10], ['heavy', 13], ['hit', 8]] },
  { name: 'Widow of the Wick', epithet: 'she collects the last inch of every candle', hp: 70, hue: '#9a7bff',
    shape: 'widow', pattern: [['hit', 9], ['drain', 7], ['hex', 1], ['heavy', 14]] },
  { name: 'The Drowned Bell', epithet: 'it tolls for ships that never left', hp: 78, hue: '#57c7b8',
    shape: 'bell', pattern: [['heavy', 15], ['guard', 12], ['hit', 10]] },
  { name: 'Cinder Wolf', epithet: 'hungry in a way that has a smell', hp: 86, hue: '#ff7a45',
    shape: 'wolf', pattern: [['hit', 8], ['hit', 8], ['heavy', 16], ['hit', 11]] },
  { name: 'The Ninth Shadow', epithet: 'yours, but it stopped following', hp: 98, hue: '#5a4a8a',
    shape: 'shadow', pattern: [['drain', 9], ['heavy', 17], ['hex', 2], ['hit', 12]] },
  { name: 'The Lantern-Eater', epithet: 'nine lights, and it has eaten eight', hp: 128, hue: '#e05252',
    shape: 'eater', boss: true,
    pattern: [['hit', 12], ['heavy', 20], ['guard', 16], ['drain', 11], ['hex', 2]] },
];

// ---------- sprites (inline SVG, drawn from shapes) ----------
function spriteSVG(shape, hue) {
  const eye = (x, y, r = 5) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff8e1"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#18102e"/>`;
  const body = {
    keeper: `<path d="M115 34 L88 92 L142 92 Z" fill="#2e6f6a"/>
      <circle cx="115" cy="86" r="27" fill="#f2c79b"/>
      <path d="M84 78 Q115 44 146 78 L146 66 Q115 34 84 66 Z" fill="#1f4f4b"/>
      ${eye(105, 86)}${eye(125, 86)}
      <path d="M104 102 Q115 109 126 102" stroke="#8a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M76 196 Q80 118 115 112 Q150 118 154 196 Q115 210 76 196Z" fill="#357a72"/>
      <path d="M92 196 Q96 140 115 134 Q134 140 138 196 Q115 204 92 196Z" fill="#e8b34b" opacity=".85"/>
      <line x1="150" y1="140" x2="186" y2="104" stroke="#f2c79b" stroke-width="11" stroke-linecap="round"/>
      <g><rect x="172" y="62" width="30" height="42" rx="7" fill="none" stroke="#e8b34b" stroke-width="4"/>
      <ellipse cx="187" cy="84" rx="9" ry="14" fill="#ffb347"/>
      <ellipse cx="187" cy="88" rx="4.5" ry="8" fill="#fff3c4"/>
      <path d="M176 62 Q187 46 198 62" stroke="#e8b34b" stroke-width="4" fill="none"/></g>`,
    moth: `<ellipse cx="66" cy="92" rx="52" ry="30" fill="${hue}" opacity=".8" transform="rotate(-28 66 92)"/>
      <ellipse cx="164" cy="92" rx="52" ry="30" fill="${hue}" opacity=".8" transform="rotate(28 164 92)"/>
      <ellipse cx="74" cy="148" rx="40" ry="22" fill="${hue}" opacity=".55" transform="rotate(24 74 148)"/>
      <ellipse cx="156" cy="148" rx="40" ry="22" fill="${hue}" opacity=".55" transform="rotate(-24 156 148)"/>
      <ellipse cx="115" cy="122" rx="24" ry="52" fill="#6b5a2e"/>
      <circle cx="115" cy="66" r="21" fill="#7d6a38"/>${eye(107, 62, 6)}${eye(123, 62, 6)}
      <path d="M104 48 Q88 22 70 18 M126 48 Q142 22 160 18" stroke="#6b5a2e" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    sprite: `<path d="M115 30 Q160 70 150 128 Q144 176 115 196 Q86 176 80 128 Q70 70 115 30Z" fill="${hue}" opacity=".92"/>
      <path d="M86 120 Q60 150 46 142 Q64 118 80 104Z M144 120 Q170 150 184 142 Q166 118 150 104Z" fill="${hue}" opacity=".7"/>
      ${eye(100, 96, 7)}${eye(130, 96, 7)}
      <path d="M100 132 Q115 122 130 132" stroke="#232a4a" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    crane: `<path d="M30 150 L115 78 L200 150 L128 138 L115 196 L102 138 Z" fill="${hue}"/>
      <path d="M115 78 L158 34 L168 44 L128 92Z" fill="#f4efe0"/>
      <circle cx="164" cy="40" r="10" fill="#f4efe0"/>${eye(166, 38, 3.4)}
      <path d="M172 42 L198 50 L172 54Z" fill="#e8b34b"/>
      <path d="M102 138 L115 78 L128 138" fill="#cfc6ac"/>`,
    beetle: `<ellipse cx="115" cy="128" rx="62" ry="66" fill="${hue}"/>
      <path d="M115 64 L115 192" stroke="#7a5510" stroke-width="5"/>
      <path d="M62 104 Q115 128 168 104 M60 148 Q115 172 170 148" stroke="#7a5510" stroke-width="4" fill="none" opacity=".7"/>
      <circle cx="115" cy="56" r="24" fill="#a8741c"/>${eye(106, 52, 5)}${eye(124, 52, 5)}
      <path d="M96 38 Q74 12 54 16 M134 38 Q156 12 176 16" stroke="#7a5510" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M56 140 L26 162 M58 168 L30 194 M174 140 L204 162 M172 168 L200 194" stroke="#7a5510" stroke-width="7" stroke-linecap="round"/>`,
    widow: `<path d="M115 26 Q168 60 160 150 L186 206 L44 206 L70 150 Q62 60 115 26Z" fill="#2c2148"/>
      <path d="M115 26 Q168 60 160 150 L186 206 L44 206 L70 150 Q62 60 115 26Z" fill="${hue}" opacity=".28"/>
      <ellipse cx="115" cy="88" rx="30" ry="38" fill="#e9e2f4"/>
      ${eye(104, 84, 5)}${eye(126, 84, 5)}
      <path d="M104 112 Q115 106 126 112" stroke="#5a4a8a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <circle cx="115" cy="150" r="11" fill="#ffb347"/><circle cx="115" cy="150" r="5" fill="#fff3c4"/>`,
    bell: `<path d="M115 22 L128 48 L102 48Z" fill="#3d7a72"/>
      <path d="M74 168 Q74 66 115 52 Q156 66 156 168 L172 188 L58 188Z" fill="${hue}"/>
      <path d="M74 168 Q74 66 115 52 Q96 110 96 188 L58 188Z" fill="#ffffff" opacity=".18"/>
      <circle cx="115" cy="202" r="13" fill="#2c5a54"/>
      ${eye(100, 116, 6)}${eye(130, 116, 6)}
      <path d="M98 146 Q115 138 132 146" stroke="#173d39" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    wolf: `<path d="M52 196 Q46 120 84 92 L70 40 L104 66 Q115 60 126 66 L160 40 L146 92 Q184 120 178 196 Q115 214 52 196Z" fill="#4a2c20"/>
      <path d="M84 92 Q115 74 146 92 Q142 150 115 168 Q88 150 84 92Z" fill="${hue}" opacity=".75"/>
      ${eye(98, 104, 6)}${eye(132, 104, 6)}
      <path d="M96 146 L104 162 L112 146 L120 162 L128 146 L134 158" stroke="#fff3e0" stroke-width="4" fill="none" stroke-linejoin="round"/>
      <ellipse cx="115" cy="138" rx="11" ry="8" fill="#2c1810"/>`,
    shadow: `<path d="M115 34 L88 92 L142 92Z" fill="#17102c"/>
      <circle cx="115" cy="86" r="27" fill="#241a42"/>
      <circle cx="105" cy="86" r="4.5" fill="#ffb347"/><circle cx="125" cy="86" r="4.5" fill="#ffb347"/>
      <path d="M76 206 Q80 118 115 112 Q150 118 154 206 Q134 192 115 206 Q96 192 76 206Z" fill="#1d1436"/>
      <g opacity=".9"><rect x="28" y="62" width="30" height="42" rx="7" fill="none" stroke="${hue}" stroke-width="4"/>
      <ellipse cx="43" cy="84" rx="7" ry="11" fill="#3a2c5e"/></g>`,
    eater: `<path d="M40 210 Q30 96 78 58 Q115 30 152 58 Q200 96 190 210 Q160 190 138 210 Q115 188 92 210 Q70 190 40 210Z" fill="#33141f"/>
      <path d="M40 210 Q30 96 78 58 Q60 130 66 210Z" fill="${hue}" opacity=".3"/>
      <ellipse cx="115" cy="128" rx="46" ry="38" fill="#1c0a12"/>
      <path d="M76 112 L88 134 L98 112 L110 136 L120 112 L132 134 L142 112 L152 130" stroke="#ffe9d2" stroke-width="6" fill="none" stroke-linejoin="round"/>
      <circle cx="88" cy="76" r="7" fill="#ffb347"/><circle cx="142" cy="76" r="7" fill="#ffb347"/>
      <circle cx="115" cy="58" r="6" fill="#ff7a45"/>
      <g><rect x="168" y="30" width="26" height="36" rx="6" fill="none" stroke="#e8b34b" stroke-width="3.5"/>
      <ellipse cx="181" cy="49" rx="7" ry="11" fill="#ffb347"/></g>`,
  };
  return `<svg viewBox="0 0 230 230" width="100%" height="100%">${body[shape] || body.sprite}</svg>`;
}

// ---------- sound (synthesized, mutable with M) ----------
let audioCtx = null, muted = false;
function tone(freq, dur = 0.16, type = 'sine', gain = 0.12, slide = 0) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(t); o.stop(t + dur);
  } catch { /* silence is fine */ }
}
const sfx = {
  play: () => tone(520, 0.12, 'triangle', 0.1, 240),
  hit: () => { tone(180, 0.18, 'sawtooth', 0.1, -110); tone(90, 0.22, 'sine', 0.14, -40); },
  block: () => tone(340, 0.14, 'square', 0.05, 90),
  hurt: () => tone(240, 0.2, 'sawtooth', 0.09, -140),
  draw: () => tone(700, 0.07, 'triangle', 0.05, 160),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.36, 'triangle', 0.11), i * 170)),
  draft: () => { tone(880, 0.16, 'sine', 0.1); setTimeout(() => tone(1318, 0.24, 'sine', 0.1), 110); },
};

// ---------- game state ----------
const G = {
  phase: 'title', // title | battle | draft | rest | over | victory
  floor: 0, embers: 0, turn: 0, busy: false,
  deck: [], drawPile: [], hand: [], discardPile: [], exhaustPile: [],
  energy: 3, maxEnergy: 3,
  player: null, enemy: null, intentIdx: 0,
  powers: { sunwell: 0, heart: 0 },
  logLines: [],
};
function freshPlayer() {
  return { hp: 72, maxHp: 72, block: 0, str: 0, vuln: 0, weak: 0, burn: 0 };
}
function starterDeck() {
  return ['strike', 'strike', 'strike', 'strike', 'strike',
          'guard', 'guard', 'guard', 'guard', 'flare'];
}
function log(msg) {
  G.logLines.push(msg);
  if (G.logLines.length > 4) G.logLines.shift();
  $('log').innerHTML = G.logLines.map((l) => `<div>${l}</div>`).join('');
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.style.opacity = '1';
  setTimeout(() => { t.style.opacity = '0'; }, 1500);
}

// ---------- combat math ----------
function damageEnemy(raw, label) {
  const e = G.enemy;
  let dmg = raw;
  if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked;
  const through = dmg - blocked;
  e.hp = Math.max(0, e.hp - through);
  floatNum('enemy-side', through > 0 ? `-${through}` : 'Blocked', through > 0 ? '#ffb0b0' : '#bcd8ff');
  sparks('enemy-side', '#ffb347');
  $('enemy-sprite').classList.remove('hit'); void $('enemy-sprite').offsetWidth;
  $('enemy-sprite').classList.add('hit');
  sfx.hit();
  log(`${label} hits ${e.name} for ${through}${blocked ? ` (${blocked} blocked)` : ''}.`);
  render();
}
function damagePlayer(raw, label) {
  const p = G.player;
  let dmg = raw;
  if (G.enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(p.block, dmg);
  p.block -= blocked;
  const through = dmg - blocked;
  p.hp = Math.max(0, p.hp - through);
  floatNum('player-side', through > 0 ? `-${through}` : 'Blocked', through > 0 ? '#ff9a9a' : '#bcd8ff');
  sparks('player-side', '#e05252');
  $('player-sprite').classList.remove('hit'); void $('player-sprite').offsetWidth;
  $('player-sprite').classList.add('hit');
  sfx.hurt();
  log(`${label} hits you for ${through}${blocked ? ` (${blocked} blocked)` : ''}.`);
  render();
}
function gainBlock(who, n, label) {
  who.block += n;
  floatNum(who === G.player ? 'player-side' : 'enemy-side', `+${n} Block`, '#bcd8ff');
  sfx.block();
  if (label) log(label);
  render();
}
function heal(n) {
  const p = G.player;
  const got = Math.min(n, p.maxHp - p.hp);
  p.hp += got;
  if (got > 0) floatNum('player-side', `+${got} HP`, '#8fe3b0');
  render();
  return got;
}
function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (G.hand.length >= 10) { log('Your hand is full.'); break; }
    if (!G.drawPile.length) {
      if (!G.discardPile.length) break;
      G.drawPile = shuffle(G.discardPile.splice(0));
      log('Discard shuffled back into the draw pile.');
    }
    G.hand.push(G.drawPile.pop());
    sfx.draw();
  }
  render();
}

// ---------- playing cards ----------
const EXHAUSTS = new Set(['bellows', 'mend', 'rally', 'phoenix', 'sanctuary']);
function playCard(idx) {
  if (G.phase !== 'battle' || G.busy) return;
  const key = G.hand[idx];
  if (!key) return;
  const card = CARDS[key];
  if (card.cost > G.energy) { toast('Not enough Energy'); tone(160, 0.15, 'square', 0.06); return; }
  G.energy -= card.cost;
  G.hand.splice(idx, 1);
  (EXHAUSTS.has(key) ? G.exhaustPile : G.discardPile).push(key);
  $('player-sprite').classList.remove('lunge'); void $('player-sprite').offsetWidth;
  $('player-sprite').classList.add('lunge');
  sfx.play();
  const p = G.player, e = G.enemy, str = p.str;
  switch (key) {
    case 'strike': damageEnemy(6 + str, 'Lantern Strike'); break;
    case 'guard': gainBlock(p, 6, 'Paper Guard: +6 Block.'); break;
    case 'flare': damageEnemy(3 + str, 'Flare Jab'); if (e.hp > 0) drawCards(1); break;
    case 'oilskin': gainBlock(p, 8, 'Oilskin Coat: +8 Block.'); break;
    case 'kindle': e.burn += 3; floatNum('enemy-side', '+3 Burn', '#ffc49a');
      log(`Kindle sets ${e.name} smouldering (Burn ${e.burn}).`); render(); break;
    case 'snip': damageEnemy(5 + str, 'Wick Snip');
      if (e.hp > 0) { e.weak += 1; log(`${e.name} is Weak for ${e.weak} turn(s).`); render(); } break;
    case 'glare': e.vuln += 2; floatNum('enemy-side', '+2 Vulnerable', '#ffb0b0');
      log(`Dazzling Glare: ${e.name} is Vulnerable.`); render(); break;
    case 'twin': damageEnemy(4 + str, 'Twin Flames');
      if (e.hp > 0) setTimeout(() => { damageEnemy(4 + str, 'Twin Flames'); checkEnemyDown(); }, 260); break;
    case 'bellows': G.energy += 1; log('Bellows Breath: +1 Energy.'); drawCards(1); break;
    case 'mend': heal(4); gainBlock(p, 4, 'Mend the Wick: heal 4, +4 Block.'); break;
    case 'cleave': damageEnemy(13 + str, 'Ember Cleave');
      if (e.hp > 0) { e.burn += 2; log(`${e.name} catches fire (Burn ${e.burn}).`); render(); } break;
    case 'aegis': gainBlock(p, 14, 'Glass Aegis: +14 Block.'); drawCards(1); break;
    case 'stoke': p.str += 2; floatNum('player-side', '+2 Strength', '#ffd28a');
      log(`Stoke the Fire: Strength is now ${p.str}.`); render(); break;
    case 'moths': {
      let hits = 0;
      const step = () => {
        if (e.hp <= 0 || hits >= 3) { checkEnemyDown(); return; }
        damageEnemy(2 + str, 'Moth Swarm'); hits++;
        setTimeout(step, 240);
      };
      step(); break;
    }
    case 'mirror': { const before = p.block; p.block *= 2;
      log(`Mirror Polish doubles your Block (${before} → ${p.block}).`); drawCards(1); break; }
    case 'rally': log('Keeper’s Rally: draw 2.'); drawCards(2); break;
    case 'phoenix': damageEnemy(18 + str, 'Phoenix Down'); heal(6); break;
    case 'sunwell': G.powers.sunwell += 1; floatNum('player-side', 'Sunwell!', '#ffe9a8');
      log('Sunwell kindled: +1 Energy and +3 Block each turn.'); render(); break;
    case 'eclipse': {
      const intent = currentIntent();
      const bonus = intent && (intent[0] === 'hit' || intent[0] === 'heavy' || intent[0] === 'drain');
      damageEnemy(10 + str + (bonus ? 10 + str : 0), bonus ? 'Eclipse Edge (it was coming for you!)' : 'Eclipse Edge');
      break;
    }
    case 'heart': G.powers.heart += 1; floatNum('player-side', 'Second Heart!', '#ffd28a');
      log('Second Heart beats: heal 3 each turn.'); render(); break;
    case 'comet': damageEnemy(24 + str, 'Comet Tail');
      if (e.hp > 0) { e.vuln += 3; log(`${e.name} is badly exposed (Vulnerable ${e.vuln}).`); render(); } break;
    case 'sanctuary': gainBlock(p, 24, 'Sanctuary: +24 Block.'); heal(8); break;
  }
  render();
  setTimeout(checkEnemyDown, 340);
}
function currentIntent() {
  if (!G.enemy) return null;
  return G.enemy.pattern[G.intentIdx % G.enemy.pattern.length];
}
function intentText() {
  const it = currentIntent();
  if (!it) return '';
  const [kind, amt] = it;
  const e = G.enemy;
  if (kind === 'hit' || kind === 'heavy') {
    let dmg = amt;
    if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (G.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
    return `⚔️ Attack for <b>${dmg}</b>`;
  }
  if (kind === 'guard') return `🛡️ Gain <b>${amt}</b> Block`;
  if (kind === 'hex') return `🌫️ Hex: <b>${amt} Vulnerable</b> on you`;
  if (kind === 'drain') {
    let dmg = amt;
    if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (G.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
    return `🩸 Drain <b>${dmg}</b> (heals itself)`;
  }
  return '';
}

// ---------- turn flow ----------
function startBattle(floorIdx) {
  G.floor = floorIdx;
  const base = ENEMIES[floorIdx];
  G.enemy = { ...base, hp: base.hp, maxHp: base.hp, block: 0, str: 0, vuln: 0, weak: 0, burn: 0 };
  G.intentIdx = ri(0, base.pattern.length - 1);
  G.player.block = 0; G.player.str = 0; G.player.vuln = 0; G.player.weak = 0; G.player.burn = 0;
  G.powers = { sunwell: 0, heart: 0 };
  G.drawPile = shuffle([...G.deck]);
  G.hand = []; G.discardPile = []; G.exhaustPile = [];
  G.turn = 0;
  G.phase = 'battle';
  hideOverlay();
  $('enemy-sprite').innerHTML = spriteSVG(base.shape, base.hue);
  $('enemy-name').textContent = base.name;
  $('enemy-epithet').textContent = base.epithet;
  log(`Lantern ${floorIdx + 1}: ${base.name} bars the path.`);
  toast(base.boss ? '☠ The Ninth Lantern ☠' : `Lantern ${floorIdx + 1} of 9`);
  startPlayerTurn(true);
}
function startPlayerTurn(first = false) {
  G.turn += 1;
  G.busy = false;
  G.player.block = 0;
  G.energy = G.maxEnergy + G.powers.sunwell;
  if (G.powers.sunwell) G.player.block += 3 * G.powers.sunwell;
  drawCards(5);
  log(first ? 'Your move, Keeper. Read its intent, spend your light.' : `Turn ${G.turn}.`);
  render();
}
function endTurn() {
  if (G.phase !== 'battle' || G.busy) return;
  G.busy = true;
  G.discardPile.push(...G.hand.splice(0));
  if (G.powers.heart) { heal(3 * G.powers.heart); log('Second Heart mends you.'); }
  render();
  setTimeout(enemyTurn, 420);
}
function enemyTurn() {
  const e = G.enemy, p = G.player;
  if (e.hp <= 0) { checkEnemyDown(); return; }
  e.block = 0;
  if (e.burn > 0) {
    e.hp = Math.max(0, e.hp - e.burn);
    floatNum('enemy-side', `-${e.burn} Burn`, '#ffc49a');
    log(`${e.name} burns for ${e.burn}.`);
    e.burn = Math.max(0, e.burn - 1);
    render();
    if (e.hp <= 0) { setTimeout(checkEnemyDown, 500); return; }
  }
  const [kind, amt] = currentIntent();
  $('enemy-sprite').classList.remove('lunge'); void $('enemy-sprite').offsetWidth;
  $('enemy-sprite').classList.add('lunge');
  setTimeout(() => {
    if (kind === 'hit' || kind === 'heavy') damagePlayer(amt, e.name);
    else if (kind === 'guard') gainBlock(e, amt, `${e.name} braces (+${amt} Block).`);
    else if (kind === 'hex') {
      p.vuln += amt;
      floatNum('player-side', `+${amt} Vulnerable`, '#ffb0b0');
      log(`${e.name} hexes you: Vulnerable ${p.vuln}.`);
      render();
    } else if (kind === 'drain') {
      const before = p.hp;
      damagePlayer(amt, e.name);
      const healed = Math.min(before - p.hp, e.maxHp - e.hp);
      if (healed > 0) { e.hp += healed; floatNum('enemy-side', `+${healed} HP`, '#8fe3b0'); }
    }
    // statuses tick down at the end of the owner's turn
    if (e.vuln > 0) e.vuln -= 1;
    if (e.weak > 0) e.weak -= 1;
    if (p.vuln > 0) p.vuln -= 1;
    G.intentIdx += 1;
    render();
    if (p.hp <= 0) { setTimeout(gameOver, 700); return; }
    setTimeout(() => startPlayerTurn(), 480);
  }, 380);
}
function checkEnemyDown() {
  if (G.phase !== 'battle' || !G.enemy || G.enemy.hp > 0) return;
  G.busy = true;
  const e = G.enemy;
  const gained = e.boss ? 100 : 12 + G.floor * 4 + ri(0, 6);
  G.embers += gained;
  sfx.win();
  log(`${e.name} dissolves into sparks. +${gained} Embers.`);
  render();
  setTimeout(() => {
    if (e.boss) victory();
    else if ((G.floor + 1) % 3 === 0) restChoice();
    else draftChoice();
  }, 900);
}

// ---------- rendering ----------
function statusChips(who) {
  const chips = [];
  if (who.block > 0) chips.push(`<span class="status st-block">🛡️ ${who.block} Block</span>`);
  if (who.str > 0) chips.push(`<span class="status st-str">💪 ${who.str} Strength</span>`);
  if (who.vuln > 0) chips.push(`<span class="status st-vuln">💔 ${who.vuln} Vulnerable</span>`);
  if (who.weak > 0) chips.push(`<span class="status st-weak">🌫️ ${who.weak} Weak</span>`);
  if (who.burn > 0) chips.push(`<span class="status st-burn">🔥 ${who.burn} Burn</span>`);
  return chips.join('');
}
function cardHTML(key, idx) {
  const c = CARDS[key];
  const playable = G.phase === 'battle' && c.cost <= G.energy && !G.busy;
  const n = G.hand.length;
  const rot = n > 1 ? (idx - (n - 1) / 2) * 4.2 : 0;
  const lift = n > 1 ? Math.abs(idx - (n - 1) / 2) * 7 : 0;
  return `<div class="card ${c.type} ${playable ? '' : 'unplayable'}" data-idx="${idx}"
    style="transform:rotate(${rot}deg) translateY(${lift}px); z-index:${idx + 1}">
    <div class="cost">${c.cost}</div>
    <div class="cname">${c.name}</div>
    <div class="art">${c.art}</div>
    <div class="ctype">${c.type}${EXHAUSTS.has(key) ? ' · exhaust' : ''}</div>
    <div class="ctext">${c.text(G.player)}</div>
    <div class="key">${idx + 1}</div>
  </div>`;
}
function render() {
  const p = G.player, e = G.enemy;
  $('hud-floor').textContent = `Lantern ${Math.min(G.floor + 1, 9)} of 9`;
  $('hud-deck').innerHTML = `Deck <b>${G.deck.length}</b>`;
  $('hud-gold').innerHTML = `Embers <b>${G.embers}</b>`;
  $('lantern-track').innerHTML = ENEMIES.map((en, i) =>
    `<div class="track-dot ${en.boss ? 'boss' : ''} ${i < G.floor ? 'lit' : ''} ${i === G.floor && G.phase === 'battle' ? 'now' : ''}"
      title="${en.name}"></div>`).join('');
  if (p) {
    $('player-hpfill').style.width = `${(100 * p.hp) / p.maxHp}%`;
    $('player-hptext').textContent = `${p.hp} / ${p.maxHp}`;
    $('player-status').innerHTML = statusChips(p) +
      (G.powers.sunwell ? `<span class="status st-str">☀️ Sunwell</span>` : '') +
      (G.powers.heart ? `<span class="status st-str">💛 Second Heart</span>` : '');
  }
  if (e) {
    $('enemy-hpfill').style.width = `${(100 * e.hp) / e.maxHp}%`;
    $('enemy-hptext').textContent = `${e.hp} / ${e.maxHp}`;
    $('enemy-status').innerHTML = statusChips(e);
    const showIntent = G.phase === 'battle' && e.hp > 0;
    $('intent').classList.toggle('hidden', !showIntent);
    if (showIntent) $('intent-text').innerHTML = intentText();
  }
  $('draw-count').textContent = G.drawPile.length;
  $('discard-count').textContent = G.discardPile.length;
  $('exhaust-count').textContent = G.exhaustPile.length;
  const maxOrbs = Math.max(G.maxEnergy + G.powers.sunwell, G.energy);
  $('energy').innerHTML = `<span>Energy</span>` + Array.from({ length: maxOrbs }, (_, i) =>
    `<div class="orb ${i < G.energy ? 'full' : ''}"></div>`).join('') +
    `<span>${G.energy}</span>`;
  $('end-turn').disabled = G.phase !== 'battle' || G.busy;
  $('hand').innerHTML = G.hand.map((k, i) => cardHTML(k, i)).join('');
  document.querySelectorAll('#hand .card').forEach((el) => {
    el.addEventListener('click', () => playCard(parseInt(el.dataset.idx, 10)));
  });
}
function floatNum(sideId, text, color) {
  const side = $(sideId);
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${42 + rnd() * 18}%`;
  el.style.top = '16%';
  side.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function sparks(sideId, color) {
  const side = $(sideId);
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = color;
    s.style.left = '50%'; s.style.top = '34%';
    s.style.setProperty('--dx', `${ri(-120, 120)}px`);
    s.style.setProperty('--dy', `${ri(-110, 60)}px`);
    side.appendChild(s);
    setTimeout(() => s.remove(), 850);
  }
}

// ---------- overlays: title, draft, rest, endings ----------
function showOverlay(html) {
  const o = $('overlay');
  o.innerHTML = html;
  o.classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }
function titleScreen() {
  G.phase = 'title';
  showOverlay(`
    <h1>The Ninth Lantern</h1>
    <p>Nine lanterns stand between Wren the Keeper and the dawn, and something
    hungry waits under every light. Fight with a deck of paper and fire:
    read each night-thing's <b>intent</b>, spend your <b>Energy</b> wisely,
    and draft one new card after every victory. Under the ninth lantern,
    the Lantern-Eater is waiting — it has already eaten eight.</p>
    <button id="ov-start">Light the first lantern</button>
    <p class="small">Click a card (or press 1–9) to play it · Enter ends your turn · M mutes<br>
    Block absorbs damage · Vulnerable takes +50% · Weak deals −25% · Burn ticks each turn</p>`);
  $('ov-start').addEventListener('click', newRun);
  render();
}
function newRun() {
  G.player = freshPlayer();
  G.deck = starterDeck();
  G.embers = 0;
  G.logLines = [];
  startBattle(0);
}
function draftOptions() {
  const opts = [];
  while (opts.length < 3) {
    const roll = rnd();
    const rarity = roll < 0.55 ? 'common' : roll < 0.87 ? 'uncommon' : 'rare';
    const pool = DRAFTABLE.filter((k) => CARDS[k].rarity === rarity && !opts.includes(k));
    if (pool.length) opts.push(pick(pool));
  }
  return opts;
}
function draftChoice() {
  G.phase = 'draft';
  const opts = draftOptions();
  showOverlay(`
    <h2>The lantern holds. Draft a card</h2>
    <p>Choose one card to add to your deck (${G.deck.length} cards), or take
    <b>25 Embers</b> and keep the deck lean. Lantern ${G.floor + 2} is already lit.</p>
    <div class="draft-row">${opts.map((k, i) => {
      const c = CARDS[k];
      return `<div class="card ${c.type}" data-draft="${k}">
        <div class="cost">${c.cost}</div><div class="cname">${c.name}</div>
        <div class="art">${c.art}</div>
        <div class="ctype">${c.type} · ${c.rarity}${EXHAUSTS.has(k) ? ' · exhaust' : ''}</div>
        <div class="ctext">${c.text(G.player)}</div><div class="key">${i + 1}</div></div>`;
    }).join('')}</div>
    <button id="ov-skip">Take 25 Embers instead</button>`);
  document.querySelectorAll('[data-draft]').forEach((el) => {
    el.addEventListener('click', () => {
      G.deck.push(el.dataset.draft);
      sfx.draft();
      log(`${CARDS[el.dataset.draft].name} joins your deck (${G.deck.length} cards).`);
      startBattle(G.floor + 1);
    });
  });
  $('ov-skip').addEventListener('click', () => {
    G.embers += 25; sfx.draft();
    log('You pocket 25 Embers and walk on.');
    startBattle(G.floor + 1);
  });
  render();
}
function restChoice() {
  G.phase = 'rest';
  const healAmt = Math.round(G.player.maxHp * 0.35);
  showOverlay(`
    <h2>A quiet landing</h2>
    <p>Three lanterns lit, and a stone bench still warm from somebody else's
    vigil. Rest a while, or spend the pause sharpening the deck?</p>
    <div class="draft-row">
      <button id="ov-rest">🛏️ Rest — heal ${healAmt} HP<br><span class="small">currently ${G.player.hp}/${G.player.maxHp}</span></button>
      <button id="ov-forge">🔨 Forge — remove a Strike<br><span class="small">a leaner deck draws its best cards sooner</span></button>
      <button id="ov-embers">🪙 Scavenge — +60 Embers<br><span class="small">the landing is littered with old offerings</span></button>
    </div>`);
  const next = () => startBattle(G.floor + 1);
  $('ov-rest').addEventListener('click', () => { heal(healAmt); sfx.draft(); next(); });
  $('ov-forge').addEventListener('click', () => {
    const i = G.deck.indexOf('strike');
    if (i >= 0) G.deck.splice(i, 1);
    sfx.draft(); log('A Strike is melted down for lamp-oil.'); next();
  });
  $('ov-embers').addEventListener('click', () => { G.embers += 60; sfx.draft(); next(); });
  render();
}
function gameOver() {
  G.phase = 'over';
  sfx.lose();
  showOverlay(`
    <h2>The light goes out at lantern ${G.floor + 1}</h2>
    <p>${G.enemy.name} keeps the dark a little longer. You lit ${G.floor}
    lantern${G.floor === 1 ? '' : 's'}, carried a deck of ${G.deck.length} cards
    and ${G.embers} Embers into the night.</p>
    <button id="ov-again">Light them again</button>
    <p class="small">Tip: Block before a heavy intent, Weak before a drain,
    and never draft a card your Energy cannot feed.</p>`);
  $('ov-again').addEventListener('click', newRun);
  render();
}
function victory() {
  G.phase = 'victory';
  sfx.win();
  const score = G.embers + G.player.hp * 3 + G.deck.length * 5;
  showOverlay(`
    <h1>Dawn, at last</h1>
    <p>The Lantern-Eater bursts into nine hundred harmless moths, and every
    lantern on the hill flares at once. Wren hangs the ninth light, sits down
    on the warm stone, and finally — finally — has breakfast.</p>
    <p>HP left <b>${G.player.hp}/${G.player.maxHp}</b> · Deck <b>${G.deck.length}</b> cards ·
    Embers <b>${G.embers}</b> · Keeper's score <b>${score}</b></p>
    <button id="ov-again">Climb again</button>`);
  $('ov-again').addEventListener('click', newRun);
  render();
}

// ---------- scenery & input ----------
function buildScenery() {
  const stars = $('stars');
  let html = '';
  for (let i = 0; i < 130; i++) {
    const s = (rnd() * 2 + 1).toFixed(1);
    html += `<div class="star" style="left:${(rnd() * 100).toFixed(2)}%;top:${(rnd() * 55).toFixed(2)}%;
      width:${s}px;height:${s}px;animation-delay:${(rnd() * 3.4).toFixed(2)}s"></div>`;
  }
  stars.innerHTML = html;
  const stage = $('stage');
  [6, 17, 83, 94].forEach((x, i) => {
    const pole = document.createElement('div');
    pole.className = 'lantern-pole';
    pole.style.left = `${x}%`;
    pole.style.bottom = `${96 + (i % 2) * 42}px`;
    pole.innerHTML = '<div class="lantern-glow"></div>';
    stage.appendChild(pole);
  });
  $('player-sprite').innerHTML = spriteSVG('keeper', '#e8b34b');
}
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'm' || ev.key === 'M') { muted = !muted; toast(muted ? 'Sound off' : 'Sound on'); return; }
  if (G.phase === 'battle') {
    if (ev.key === 'Enter' || ev.key === 'e' || ev.key === 'E') endTurn();
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9) playCard(n - 1);
  } else if (G.phase === 'draft') {
    const n = parseInt(ev.key, 10);
    const els = document.querySelectorAll('[data-draft]');
    if (n >= 1 && n <= els.length) els[n - 1].click();
  }
});
$('end-turn').addEventListener('click', endTurn);

// ---------- boot (and screenshot poses: ?shot=cover|battle|draft|boss) ----------
G.player = freshPlayer();
G.deck = starterDeck();
buildScenery();
const shot = params.get('shot');
if (shot === 'battle' || shot === 'boss') {
  G.deck = [...starterDeck(), 'cleave', 'glare', 'stoke'];
  startBattle(shot === 'boss' ? 8 : 3);
  if (shot === 'battle') {
    G.enemy.burn = 2; G.enemy.vuln = 1; G.player.block = 6; G.player.str = 2;
    log('Ember Cleave set the Brass Beetle smouldering.');
    render();
  }
  window.__shotReady = true;
} else if (shot === 'draft') {
  G.deck = [...starterDeck(), 'twin'];
  startBattle(2);
  G.enemy.hp = 0;
  draftChoice();
  window.__shotReady = true;
} else {
  const base = ENEMIES[0];
  G.enemy = { ...base, hp: base.hp, maxHp: base.hp, block: 0, str: 0, vuln: 0, weak: 0, burn: 0 };
  $('enemy-sprite').innerHTML = spriteSVG(base.shape, base.hue);
  $('enemy-name').textContent = base.name;
  $('enemy-epithet').textContent = base.epithet;
  titleScreen();
  window.__shotReady = true;
}
render();
