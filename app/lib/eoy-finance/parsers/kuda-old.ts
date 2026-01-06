/**
 * Kuda Bank Statement Parser
 * Parses PDF text extracted from Kuda bank statements
 */

import type { Transaction, BankStatement, TransactionCategory } from '~/types/eoy-finance'

/**
 * Detects if the PDF text is from a Kuda bank statement
 */
export function isKudaStatement(text: string): boolean {
  const kudaIndicators = [
    'kuda',
    'kuda.com',
    'kuda mf bank',
    'kudabank'
  ]
  const lowerText = text.toLowerCase()
  return kudaIndicators.some((indicator) => lowerText.includes(indicator))
}

/**
 * Parses Kuda bank statement text into structured data
 */
export function parseKudaStatement(text: string): BankStatement | null {
  try {
    const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)

    // Extract account holder name
    const accountHolder = extractAccountHolder(lines)

    // Extract account number (masked)
    const accountNumber = extractAccountNumber(lines)

    // Extract period
    const period = extractPeriod(lines)

    // Extract balances
    const { openingBalance, closingBalance, totalCredits, totalDebits } = extractBalances(lines)

    // Extract transactions
    const transactions = extractTransactions(text)

    return {
      accountHolder,
      accountNumber,
      bank: 'Kuda',
      period,
      openingBalance,
      closingBalance,
      totalCredits,
      totalDebits,
      transactions
    }
  } catch (error) {
    console.error('Error parsing Kuda statement:', error)
    return null
  }
}

function extractAccountHolder(lines: string[]): string {
  // Look for name patterns in Kuda statements
  // Usually appears near the top with account info
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const line = lines[i]
    // Look for all-caps name pattern or name before account number
    if (/^[A-Z\s]{5,50}$/.test(line) && !line.includes('STATEMENT') && !line.includes('BANK')) {
      return line.split(' ').map((word) =>
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      ).join(' ')
    }
  }
  return 'Account Holder'
}

function extractAccountNumber(lines: string[]): string {
  // Look for account number pattern (usually 10 digits for Nigerian banks)
  for (const line of lines) {
    const match = line.match(/\d{10}/)
    if (match) {
      // Mask for privacy: show only last 4 digits
      return `******${match[0].slice(-4)}`
    }
  }
  return '**********'
}

function extractPeriod(lines: string[]): { start: Date; end: Date } {
  // Look for date range patterns
  const dateRangePattern = /(\d{2}\/\d{2}\/\d{4})\s*[-–]\s*(\d{2}\/\d{2}\/\d{4})/
  const text = lines.join(' ')
  const match = text.match(dateRangePattern)

  if (match) {
    return {
      start: parseDate(match[1]),
      end: parseDate(match[2])
    }
  }

  // Default to current year if not found
  const currentYear = new Date().getFullYear()
  return {
    start: new Date(currentYear, 0, 1),
    end: new Date(currentYear, 11, 31)
  }
}

function extractBalances(lines: string[]): {
  openingBalance: number
  closingBalance: number
  totalCredits: number
  totalDebits: number
} {
  let openingBalance = 0
  let closingBalance = 0
  let totalCredits = 0
  let totalDebits = 0

  const text = lines.join(' ').toLowerCase()

  // Look for Opening/Closing balance patterns
  const openingMatch = text.match(/opening\s*balance[:\s]*₦?([\d,]+\.?\d*)/i)
  const closingMatch = text.match(/closing\s*balance[:\s]*₦?([\d,]+\.?\d*)/i)
  const moneyInMatch = text.match(/money\s*in[:\s]*₦?([\d,]+\.?\d*)/i)
  const moneyOutMatch = text.match(/money\s*out[:\s]*₦?([\d,]+\.?\d*)/i)

  if (openingMatch) openingBalance = parseAmount(openingMatch[1])
  if (closingMatch) closingBalance = parseAmount(closingMatch[1])
  if (moneyInMatch) totalCredits = parseAmount(moneyInMatch[1])
  if (moneyOutMatch) totalDebits = parseAmount(moneyOutMatch[1])

  return { openingBalance, closingBalance, totalCredits, totalDebits }
}

function extractTransactions(text: string): Transaction[] {
  const transactions: Transaction[] = []

  // Kuda statement transaction pattern:
  // Date/Time | Money In | Money Out | Category | To/From | Description | Balance
  const lines = text.split('\n')

  // Transaction line pattern for Kuda
  // Format: DD/MM/YY HH:MM:SS | Amount In | Amount Out | Category | Recipient | Description | Balance
  const transactionPattern = /(\d{2}\/\d{2}\/\d{2,4})\s+(\d{2}:\d{2}:\d{2})?/

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const dateMatch = line.match(transactionPattern)
    if (dateMatch) {
      const transaction = parseTransactionLine(line, lines, i)
      if (transaction) {
        transactions.push(transaction)
      }
    }
  }

  return transactions
}

function parseTransactionLine(line: string, allLines: string[], index: number): Transaction | null {
  try {
    // Extract date
    const dateMatch = line.match(/(\d{2}\/\d{2}\/\d{2,4})/)
    if (!dateMatch) return null

    // Look for amounts with ₦ or NGN symbol or just numbers
    const amountPattern = /₦?([\d,]+\.?\d*)/g
    const amounts = [...line.matchAll(amountPattern)].map((m) => parseAmount(m[1]))

    // Determine if credit or debit based on position/context
    const isCredit = line.toLowerCase().includes('inward') ||
                     line.toLowerCase().includes('credit') ||
                     line.includes('kip:access')

    // Extract description (usually the longest text segment)
    const description = extractDescription(line)

    // Categorize the transaction
    const category = categorizeTransaction(description)

    // Extract recipient name if present
    const recipient = extractRecipient(line)

    // Find the main amount (usually the non-zero one)
    const amount = amounts.find((a) => a > 0) || 0

    return {
      date: parseDate(dateMatch[1]),
      type: isCredit ? 'credit' : 'debit',
      amount,
      description,
      category,
      recipient,
      balance: amounts[amounts.length - 1] || 0
    }
  } catch {
    return null
  }
}

function extractDescription(line: string): string {
  // Remove date, time, and amounts to get description
  const cleaned = line
    .replace(/\d{2}\/\d{2}\/\d{2,4}/g, '')
    .replace(/\d{2}:\d{2}:\d{2}/g, '')
    .replace(/₦[\d,]+\.?\d*/g, '')
    .replace(/[\d,]+\.?\d{2}/g, '')
    .trim()

  return cleaned || 'Transaction'
}

function extractRecipient(line: string): string | undefined {
  // Look for name patterns in transfers
  const patterns = [
    /to\s+([A-Za-z\s]+?)(?:\s+\d|$)/i,
    /from\s+([A-Za-z\s]+?)(?:\s+\d|$)/i,
    /([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
  ]

  for (const pattern of patterns) {
    const match = line.match(pattern)
    if (match && match[1] && match[1].length > 3) {
      return match[1].trim()
    }
  }

  return undefined
}

export function categorizeTransaction(description: string): TransactionCategory {
  const lower = description.toLowerCase()

  // Food & Delivery
  if (/chowdeck|jumia\s*food|glovo|uber\s*eats|bolt\s*food|shawarma|restaurant|eatery|kitchen|food/i.test(lower)) {
    return 'food_delivery'
  }

  // Transport
  if (/uber|bolt|taxi|ride|transport|fuel|petrol|filling/i.test(lower)) {
    return 'transport'
  }

  // Utilities
  if (/dstv|gotv|electricity|prepaid|postpaid|nepa|phcn|lawma|water\s*board/i.test(lower)) {
    return 'utilities'
  }

  // Entertainment
  if (/netflix|spotify|apple\s*music|youtube|cinema|film|movie/i.test(lower)) {
    return 'entertainment'
  }

  // Airtime & Data
  if (/airtime|data|mtn|glo|airtel|9mobile|etisalat/i.test(lower)) {
    return 'airtime'
  }

  // Betting/Gambling
  if (/bet9ja|sportybet|betway|1xbet|betking|merrybet|nairabet/i.test(lower)) {
    return 'betting'
  }

  // Bank Charges
  if (/stamp\s*duty|sms\s*charge|maintenance|transaction\s*fee|vat|charge/i.test(lower)) {
    return 'bank_charges'
  }

  // Salary
  if (/salary|payroll|wage/i.test(lower)) {
    return 'salary'
  }

  // Savings
  if (/save|saving|investment|piggyvest|cowrywise/i.test(lower)) {
    return 'savings'
  }

  // Transfers
  if (/transfer|trfr|nip/i.test(lower)) {
    return lower.includes('from') ? 'transfers_in' : 'transfers_out'
  }

  // Subscriptions
  if (/subscription|plan|monthly|renew/i.test(lower)) {
    return 'subscriptions'
  }

  // Shopping
  if (/paystack|flutterwave|shop|store|mall|market/i.test(lower)) {
    return 'shopping'
  }

  return 'other'
}

function parseDate(dateStr: string): Date {
  // Handle DD/MM/YY or DD/MM/YYYY format
  const parts = dateStr.split('/')
  if (parts.length !== 3) return new Date()

  const day = parseInt(parts[0], 10)
  const month = parseInt(parts[1], 10) - 1
  let year = parseInt(parts[2], 10)

  // Handle 2-digit year
  if (year < 100) {
    year += year > 50 ? 1900 : 2000
  }

  return new Date(year, month, day)
}

function parseAmount(amountStr: string): number {
  if (!amountStr) return 0
  return parseFloat(amountStr.replace(/,/g, '')) || 0
}
