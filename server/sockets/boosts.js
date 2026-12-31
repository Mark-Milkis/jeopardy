const choices = {
  headStartMs: [0, 500, 1000, 2000],
  lockoutMs: [null, 2000, 1000, 500, 0],
  wrongAnswer: ['full', 'half', 'free', 'floor'],
  hint: [false, true]
};

// The first choice in each list is the ordinary rule. Keep only non-default choices on the seat.
function updateBoosts(player, changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return false;
  const boosts = { ...player.boosts };
  for (const [key, value] of Object.entries(changes)) {
    if (!Object.hasOwn(choices, key) || !choices[key].includes(value)) return false;
    if (value === choices[key][0]) delete boosts[key];
    else boosts[key] = value;
  }
  if (Object.keys(boosts).length) player.boosts = boosts;
  else delete player.boosts;
  return true;
}

function incorrectCost(player, value) {
  switch (player.boosts?.wrongAnswer) {
    case 'half': return value / 2;
    case 'free': return 0;
    case 'floor': return Math.min(value, Math.max(0, player.score));
    default: return value;
  }
}

function responseHint(answer) {
  if (typeof answer !== 'string' || answer === '[Missing answer]') return;
  let text = answer.normalize('NFC').replace(/<[^>]*>/g, '');
  while (/\([^()]*\)/.test(text)) text = text.replace(/\([^()]*\)/g, ' ');
  // Archive alternatives usually sit in parentheses. A bare "or" or slash may be part of a title or name.
  const primary = text.split(/[;|]/, 1)[0]
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/^(?:what|who|where)(?:\s+(?:is|are|was|were)|['’]s)\s+/i, '')
    .replace(/^[^\p{L}\p{N}]*(?:an?|the)\s+/iu, '')
    .replace(/['’/]/g, '');
  const words = primary.match(/[\p{L}\p{N}]+/gu);
  if (!words) return;
  return words.map((word, i) => Array.from(word, (ch, j) =>
    i === 0 && j === 0 && (words.length > 1 || word !== ch) ? Array.from(ch.toUpperCase())[0] : '_'
  ).join(' ')).join('   ');
}

module.exports = { updateBoosts, incorrectCost, responseHint };
