const amountToPaise = (value) => Math.round(Number(String(value).replaceAll(',', '')) * 100);
const ordinalWords = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6, seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10 };

export function parseBusinessCommand(input) {
  const text = String(input || '').trim();
  const lower = text.toLocaleLowerCase('en-IN');
  if (!text) return { kind: 'unknown', reason: 'Say a request or type one below.' };
  if (/show|list|what are|view/.test(lower) && /(today'?s?|today|pickup)/.test(lower)) return { kind: 'query', query: 'today-pickups' };
  if (/show|list|view|find/.test(lower) && /(pending payment|unpaid|outstanding)/.test(lower)) return { kind: 'query', query: 'pending-payments' };
  const customerName = (value) => value.trim().replace(/[.!?]+$/, '').replace(/['’]s$/i, '').trim();
  const customerHistory = [
    text.match(/^(?:find|fine|show|view)\s+(?:customer\s+)?(.+?)['’]s\s+(?:previous|past)\s+orders?\s*[.!?]*$/i),
    text.match(/^(?:show|view|find)\s+(?:the\s+)?(?:previous|past)\s+orders?\s+for\s+(.+?)\s*[.!?]*$/i),
    text.match(/^customer\s+history\s+for\s+(.+?)\s*[.!?]*$/i),
  ].find(Boolean);
  if (customerHistory) return { kind: 'query', query: 'customer-search', customerName: customerName(customerHistory[1]) };
  const customerLookup = text.match(/^(?:find|fine|show|view)\s+(?:customer\s+)?(.+?)\s*[.!?]*$/i)
    || text.match(/^search\s+customer\s+(.+?)\s*[.!?]*$/i);
  if (customerLookup) return { kind: 'query', query: 'customer-search', customerName: customerName(customerLookup[1]) };
  const ready = lower.match(/mark\s+(?:order\s+)?(?:number\s+)?(\d+|one|first|two|second|three|third|four|fourth|five|fifth|six|sixth|seven|seventh|eight|eighth|nine|ninth|ten|tenth)\s+(?:as\s+)?ready/);
  if (ready) return { kind: 'action', action: 'order-ready', orderOrdinal: Number(ready[1]) || ordinalWords[ready[1]], approvalRequired: true, source: text };
  const paid = text.match(/^(.+?)\s+paid\s+(?:₹|rs\.?\s*)?([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?)?(?:\s+(?:through|via|by)\s+(upi|cash|bank transfer|other))?\s*$/i);
  if (paid) {
    const methods = { upi: 'UPI', cash: 'Cash', 'bank transfer': 'Bank transfer', other: 'Other' };
    return { kind: 'action', action: 'record-payment', customerName: paid[1].trim(), amountPaise: amountToPaise(paid[2]), method: methods[paid[3]?.toLocaleLowerCase('en-IN')] || null, approvalRequired: true, source: text };
  }
  const incompletePayment = text.match(/^(.+?)\s+paid(?:\s+(?:through|via|by)\s+(upi|cash|bank transfer|other))?\s*$/i);
  if (incompletePayment) {
    const methods = { upi: 'UPI', cash: 'Cash', 'bank transfer': 'Bank transfer', other: 'Other' };
    return { kind: 'action', action: 'record-payment', customerName: incompletePayment[1].replace(/['’]s$/i, '').trim(), amountPaise: null, method: methods[incompletePayment[2]?.toLocaleLowerCase('en-IN')] || null, approvalRequired: true, source: text };
  }
  if (/create|add|new order/.test(lower)) return { kind: 'action', action: 'create-order', source: text, approvalRequired: true };
  return { kind: 'unknown', reason: 'I don’t recognise that request yet. Try a pickup or payment query, or describe a new order.' };
}

export function routeVoiceTranscript(input, source = 'order-capture', hasCatalogMatch = false) {
  const intent = parseBusinessCommand(input);
  if (intent.kind === 'query' && intent.query === 'customer-search') return { route: 'customer-search', intent };
  if (source === 'command') return { route: 'assistant-command', intent };
  if (intent.kind === 'query') return { route: 'assistant-command', intent };
  if (intent.kind === 'action' && intent.action !== 'create-order') return { route: 'assistant-command', intent };
  if (intent.kind === 'action' && intent.action === 'create-order') return { route: 'order-draft', intent };
  if (hasCatalogMatch || /\b(?:order\s+for|create\s+(?:a\s+)?(?:new\s+)?order|add\s+(?:a\s+)?(?:new\s+)?order|new\s+order)\b/i.test(String(input || ''))) {
    return { route: 'order-draft', intent: { kind: 'action', action: 'create-order', source: String(input || ''), approvalRequired: true } };
  }
  return { route: 'clarify', message: 'I could not identify an order. Say “create an order” and include its items, or use Ask BolOrder for a customer search.' };
}

export function getCommandTarget(action, orders) {
  if (action.action !== 'order-ready' || !Number.isInteger(action.orderOrdinal) || action.orderOrdinal < 1) return { order: null, error: 'Choose a valid order number.' };
  const order = [...orders].filter((item) => !['Completed', 'Cancelled'].includes(item.lifecycleState || item.status)).sort((a, b) => String(a.pickup).localeCompare(String(b.pickup)))[action.orderOrdinal - 1];
  return order ? { order, error: null } : { order: null, error: 'That order number is not in the current open order list.' };
}
