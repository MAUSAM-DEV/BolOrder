const SMALL = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORDS = [...Object.keys(SMALL), ...Object.keys(TENS), 'hundred', 'thousand', 'and'];
const NUMBER_WORDS = `(?:${WORDS.join('|')})(?:[\\s-]+(?:${WORDS.join('|')}))*`;
const AMOUNT = `(?:\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?|${NUMBER_WORDS})`;
const LEADING_INTENT = new RegExp(`\\b(?:advance|advanced|deposit)(?:\\s+payment)?(?:\\s+(?:of|amount(?:\\s+of)?))?\\s+(?:(?:₹|rs\\.?|rupees?)\\s*)?(${AMOUNT})(?:\\s+rupees?)?(?=\\s*(?:only\\b|$|[,.!?;]))`, 'i');
const TRAILING_INTENT = new RegExp(`(?:₹|rs\\.?\\s*)?(${AMOUNT})(?:\\s+rupees?)\\s+(?:as\\s+)?(?:(?:an?|the)\\s+)?(?:advance|advanced(?:\\s+payment)?|deposit)\\b`, 'i');
const ADVANCE_INTENT = /\b(?:advance(?:\s+payment)?|advanced\s+payment|deposit(?:\s+payment)?)\b/i;

function numberFromWords(phrase) {
  const tokens = phrase.toLowerCase().replaceAll('-', ' ').split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let previousKind = '';
  let previousWasTens = false;
  let usedThousand = false;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === 'and') {
      if (!['hundred', 'thousand'].includes(previousKind) || !tokens[index + 1] || !(Object.hasOwn(SMALL, tokens[index + 1]) || Object.hasOwn(TENS, tokens[index + 1]))) return null;
      continue;
    }
    if (Object.hasOwn(SMALL, token)) {
      if (previousKind === 'number' && !previousWasTens) return null;
      if (previousWasTens && SMALL[token] > 9) return null;
      current += SMALL[token]; previousKind = 'number'; previousWasTens = false;
    } else if (Object.hasOwn(TENS, token)) {
      if (previousKind === 'number' || previousWasTens) return null;
      current += TENS[token]; previousKind = 'number'; previousWasTens = true;
    } else if (token === 'hundred') {
      if (current <= 0 || current > 99 || previousKind === 'hundred') return null;
      current *= 100; previousKind = 'hundred'; previousWasTens = false;
    } else if (token === 'thousand') {
      if (current <= 0 || current > 999 || usedThousand) return null;
      total += current * 1000; current = 0; previousKind = 'thousand'; previousWasTens = false; usedThousand = true;
    } else return null;
  }
  return total + current;
}

function parseAmount(value) {
  if (/^\d/.test(value)) {
    const parsed = Number(value.replaceAll(',', ''));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  const parsed = numberFromWords(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

/** Extract only amounts explicitly tied to an advance/deposit phrase. */
export function extractAdvancePayment(text) {
  const source = String(text ?? '').trim();
  const mentioned = ADVANCE_INTENT.test(source);
  if (!mentioned) return { mentioned: false, amountRupees: null };

  const leading = source.match(LEADING_INTENT);
  if (leading) {
    const amountRupees = parseAmount(leading[1]);
    if (amountRupees !== null) return { mentioned: true, amountRupees };
  }
  const trailing = source.match(TRAILING_INTENT);
  if (trailing) {
    const amountRupees = parseAmount(trailing[1]);
    if (amountRupees !== null) return { mentioned: true, amountRupees };
  }
  return { mentioned: true, amountRupees: null };
}
