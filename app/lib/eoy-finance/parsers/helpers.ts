import type { TransactionCategory, TransactionType } from '~/types/eoy-finance'

const createMatcher = (patterns: string[]) => new RegExp(patterns.join('|'), 'i')

// --- 1. INTERNAL / SYSTEM ---
const INTERNAL_SAVINGS_REGEX = createMatcher([
  'save.*credit', 'credit.*save', 'spend.*save', 'save.*withdrawal',
  'as\\s?you\\s?want', 'spending\\s?account', 'fixed\\s?deposit',
  'fixed\\s?savings', 'flex\\s?wallet', 'wallet\\s?transfer',
  'internal\\s?transfer', 'pocket', 'owealth', 'vault'
])

// --- 2. SPECIFIC SPENDING CATEGORIES ---
const AIRTIME_REGEX = createMatcher([
  'airtime', 'data', 'vtu', 'topup', 'recharge',
  'mtn', 'glo', 'airtel', '9mobile', 'etisalat', 'smile', 'spectranet'
])

const UTILITIES_REGEX = createMatcher([
  'ikedc', 'ekedc', 'aedc', 'ibedc', 'jedc', 'kedco',
  'power', 'electric', 'buypower', 'nepa', 'phcn', 'token'
])

const BETTING_REGEX = createMatcher([
  'betting', 'bet9ja', 'sporty', '1xbet', 'betking', 'msport', 
  'merrybet', 'paripesa', 'nairabet', 'betway', 'gambling', 'lotto'
])

const FOOD_REGEX = createMatcher([
  'food', 'kitchen', 'restaurant', 'eatery', 'buka', 'bukka', 'bakery', 
  'mama', 'tasty', 'chowdeck', 'glovo', 'domino', 'chicken', 'pizza', 
  'burger', 'shawarma', 'grill', 'loung'
])

const SUBS_REGEX = createMatcher([
  'netflix', 'spotify', 'apple', 'itunes', 'youtube', 'google.*storage', 
  'dstv', 'gotv', 'startimes', 'showmax', 'prime\\s?video'
])

const EXTERNAL_SAVINGS_REGEX = createMatcher([
  'piggyvest', 'cowrywise', 'risevest', 'bamboo', 'trove', 'fairmoney', 
  'carbon', 'opay.*save', 'susu', 'thrift'
])

const FEES_REGEX = createMatcher([
  'fee', 'charge', 'levy', 'stamp\\s?duty', 'vat', 'sms\\s?alert', 
  'maintenance', 'withholding'
])

const TRANSPORT_REGEX = createMatcher([
  'uber', 'bolt', 'indriver', 'taxify', 'lagride', 'fuel', 'petrol', 'filling\\s?station'
])

// --- 3. GENERIC TRANSFERS (The "Catch-all") ---
// These patterns are too common to check early.
const TRANSFERS_OUT_REGEX = createMatcher([
  'transfer to', 'send to', 'trf', 'nip', 'pos', 'web payment', 'qt payment'
])

export const categorizeTransaction = (
  desc: string,
  type: TransactionType
): TransactionCategory => {
  const cleanDesc = desc.toLowerCase().replace(/\s+/g, ' ').trim()

  // 1. Check Internal (Highest Priority)
  if (INTERNAL_SAVINGS_REGEX.test(cleanDesc)) return 'savings_internal'
  
  // Manual check for "Save" start/end patterns
  if ((/^save/.test(cleanDesc) && !cleanDesc.includes('outward')) || /save$/.test(cleanDesc)) {
    return 'savings_internal'
  }

  // 2. Check Credit
  if (type === 'credit') return 'transfers_in'

  if (AIRTIME_REGEX.test(cleanDesc)) return 'airtime_data'
  if (UTILITIES_REGEX.test(cleanDesc)) return 'utilities'
  if (BETTING_REGEX.test(cleanDesc)) return 'betting'
  if (EXTERNAL_SAVINGS_REGEX.test(cleanDesc)) return 'savings'
  if (FOOD_REGEX.test(cleanDesc)) return 'food_delivery'
  if (SUBS_REGEX.test(cleanDesc)) return 'subscriptions'
  if (TRANSPORT_REGEX.test(cleanDesc)) return 'transport'
  if (FEES_REGEX.test(cleanDesc)) return 'bank_charges'
  if (TRANSFERS_OUT_REGEX.test(cleanDesc)) return 'transfers_out'

  return 'other'
}