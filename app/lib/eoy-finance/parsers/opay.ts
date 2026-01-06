import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export function isOpayStatement(text: string): boolean {
    const opayIndicators = [
        'opay',
        'opay digital services',
        'paycom',
        'owealth',
        'opay.com'
    ]

    const lowerText = text.toLowerCase()
    return opayIndicators.some((indicator) => lowerText.includes(indicator))
}

export const parseOPayStatement = (text: string): BankStatement => {
    // 1. Clean the text (Normalize newlines and spaces)
    const cleanText = text.replace(/\r\n/g, '\n').replace(/\s+/g, ' ')
    console.log('Opay Statement')
    // -----------------------------------------
    // A. EXTRACT HEADER INFO
    // -----------------------------------------
    const transactions = extractTransactions(text)
    const transactionSummary = extractSummary(text)
      return {
        bank: 'OPay',
        ...transactionSummary,
        transactions
    }
}



const extractSummary = (text: string) => {
    // 1. Flatten text to ensure the Regex finds the pattern across line breaks
    const cleanText = text
        .replace(/\r\n/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/\s+/g, ' ')

    // 2. REGEX: Matches "Debit Credit Balance Channel"
    //    Groups: [1]=Debit, [2]=Credit, [3]=Balance
    const financeRegex =
        /((?:[\d,]+\.\d{2})|--)\s+((?:[\d,]+\.\d{2})|--)\s+([\d,]+\.\d{2})\s+(?:Mobile|WEB|USSD|POS|ATM)/g

    // 3. REGEX: Matches Dates (for Period)
    const dateRegex = /\d{2}\s[A-Z][a-z]{2,3}\s\d{4}\s\d{2}:\d{2}:\d{2}/g

    // 4. Get all matches
    const financeMatches = Array.from(cleanText.matchAll(financeRegex))
    const dateMatches = cleanText.match(dateRegex) || []

    // 5. Calculate Totals (Summing the regex results directly)
    const summary = financeMatches.reduce(
        (acc, match) => {
            const debitStr = match[1]
            const creditStr = match[2]

            const debitVal =
                debitStr === '--' ? 0 : parseFloat(debitStr.replace(/,/g, ''))
            const creditVal =
                creditStr === '--' ? 0 : parseFloat(creditStr.replace(/,/g, ''))

            if (debitVal > 0) {
                acc.debitCount++
                acc.totalDebits += debitVal
            }
            if (creditVal > 0) {
                acc.creditCount++
                acc.totalCredits += creditVal
            }
            return acc
        },
        { debitCount: 0, creditCount: 0, totalDebits: 0, totalCredits: 0 }
    )

    // 6. Extract Start/End Values safely
    const firstMatch = financeMatches[0]
    const lastMatch = financeMatches[financeMatches.length - 1]

    const openingBal = firstMatch
        ? parseFloat(firstMatch[3].replace(/,/g, ''))
        : 0
    const closingBal = lastMatch
        ? parseFloat(lastMatch[3].replace(/,/g, ''))
        : 0

    const nameMatch = cleanText.match(
        /Account Name\s+(.*?)\s+(?:Account Statement|Generated)/i
    )

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        period: {
            start:
                dateMatches.length > 0 ? new Date(dateMatches[0] ?? '') : null,
            end:
                dateMatches.length > 0
                    ? new Date(dateMatches[dateMatches.length - 1])
                    : null
        },
        openingBalance: openingBal,
        closingBalance: closingBal,
        debitCount: summary.debitCount,
        creditCount: summary.creditCount,
        totalDebits: Math.round(summary.totalDebits),
        totalCredits: Math.round(summary.totalCredits)
    }
}

export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    // 1. Flatten the text into a single line to fix wrapped references
    //    We convert all newlines to spaces, then collapse multiple spaces.
    const cleanText = text
        .replace(/\r\n/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/\s+/g, ' ')

    // 2. Master Regex: Identifies the start of every row "DD MMM YYYY HH:mm:ss"
    const rowStartRegex =
        /(\d{2}\s+[A-Z][a-z]{2,3}\s+\d{4}\s+\d{2}:\d{2}:\d{2})/g

    // 3. Find all matches to calculate slice indices
    const matches = Array.from(cleanText.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        // Start of current transaction
        const start = matches[i].index!

        // End is the start of the next transaction OR the end of the text
        const end = matches[i + 1] ? matches[i + 1].index! : cleanText.length

        // Isolate the specific block for this transaction
        const block = cleanText.slice(start, end).trim()

        const transaction = parseBlock(block)
        if (transaction) {
            transactions.push(transaction)
        }
    }

    return transactions
}

// ------------------------------------------------------------------
// HELPER: Parses a single isolated transaction string
// ------------------------------------------------------------------
const parseBlock = (block: string): Transaction | null => {
    try {
        const parts = block.split(' ')

        // A. ANCHOR STRATEGY: Find the 'Channel' column (Mobile, WEB, USSD, POS)
        // We scan from the right side because descriptions vary in length.
        const validChannels = ['Mobile', 'WEB', 'USSD', 'POS', 'ATM']
        let anchorIndex = -1

        for (let i = parts.length - 1; i >= 0; i--) {
            if (validChannels.includes(parts[i])) {
                anchorIndex = i
                break
            }
        }

        if (anchorIndex === -1) return null // Skip malformed blocks

        // B. MAP COLUMNS RELATIVE TO ANCHOR
        // Layout: [ ...Desc ] [Debit] [Credit] [Balance] [ANCHOR] [ ...Reference ]
        const balanceStr = parts[anchorIndex - 1]
        const creditStr = parts[anchorIndex - 2]
        const debitStr = parts[anchorIndex - 3]
        const channel = parts[anchorIndex]

        // Reference: Everything after the anchor (joined in case OCR split it)
        const reference = parts.slice(anchorIndex + 1).join('')

        // C. EXTRACT DATE & DESCRIPTION
        // Indices 0-3 are the Transaction Date (e.g., "01 May 2025 08:23:57")
        // Indices 4-6 are the Value Date (e.g., "01 May 2025")
        // Description starts at Index 7 and ends before Debit (anchorIndex - 3)

        const dateStr = `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`
        const description = parts.slice(7, anchorIndex - 3).join(' ')

        // D. DETERMINE TYPE & AMOUNT
        let type: TransactionType = 'debit'
        let amount = 0

        // OPay uses "--" for empty fields
        if (creditStr !== '--') {
            type = 'credit'
            amount = parseFloat(creditStr.replace(/,/g, ''))
        } else {
            type = 'debit'
            amount = parseFloat(debitStr.replace(/,/g, ''))
        }

        return {
            date: new Date(dateStr),
            description,
            amount,
            type,
            category: categorizeTransaction(description, type),
            balance: parseFloat(balanceStr.replace(/,/g, ''))
}
    } catch (e) {
        console.error('Error parsing block:', block, e)
        return null
    }
}
