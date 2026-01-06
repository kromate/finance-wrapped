import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseMoniepointStatement = (text: string): BankStatement => {
    // 1. Clean the text (Normalize newlines and spaces)
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Extract Metadata & Summary
    const summary = extractSummary(cleanText)

    // 3. Extract Transactions
    const transactions = extractTransactions(cleanText)

    return {
        bank: 'Moniepoint',
        accountHolder: summary.accountHolder,
        period: summary.period,

        openingBalance: summary.openingBalance,
        closingBalance: summary.closingBalance,
        totalDebits: summary.totalDebits,
        totalCredits: summary.totalCredits,

        // Count transactions found in rows
        debitCount: transactions.filter((t) => t.type === 'debit').length,
        creditCount: transactions.filter((t) => t.type === 'credit').length,

        transactions
    }
}

// ==========================================
// 1. SUMMARY EXTRACTOR
// ==========================================
const extractSummary = (text: string) => {
    // Extract Metadata
    const nameMatch = text.match(/Business Name\s+(.*?)\s+Account Number/i)
    const accNumMatch = text.match(/Account Number\s+(\d+)/i)

    // Period: Matches "01/10/2025 - 01/12/2025"
    const periodMatch = text.match(/(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})/i)

    // Financials: Explicitly match the labels found in your text
    const parseVal = (regex: RegExp) => {
        const match = text.match(regex)
        return match ? parseFloat(match[1].replace(/,/g, '')) : 0.0
    }

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        },
        // Regex adjusted for: "Opening Balance 2,331.27"
        openingBalance: parseVal(/Opening Balance\s+([\d,]+\.\d{2})/i),
        // Regex adjusted for: "Total Debits 143,680.00"
        totalDebits: parseVal(/Total Debits\s+([\d,]+\.\d{2})/i),
        // Regex adjusted for: "Total Credits 141,530.00"
        totalCredits: parseVal(/Total Credits\s+([\d,]+\.\d{2})/i),
        // Regex adjusted for: "Closing Balance 181.27"
        closingBalance: parseVal(/Closing Balance\s+([\d,]+\.\d{2})/i)
    }
}

// ==========================================
// 2. TRANSACTION EXTRACTOR
// ==========================================
export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    // 1. Master Regex: Adjusted to handle spaces in time "T20: 14:34"
    // matches: 2025-10-01T20: 14:34
    const rowStartRegex = /(\d{4}-\d{2}-\d{2}T\d{2}:\s*\d{2}:\d{2})/g

    const matches = Array.from(text.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!
        // End is the start of the next match OR the end of the text
        const end = matches[i + 1] ? matches[i + 1].index! : text.length

        const block = text.slice(start, end).trim()
        const txn = parseBlock(block)

        if (txn) transactions.push(txn)
    }

    return transactions
}

const parseBlock = (block: string): Transaction | null => {
    try {
        // 1. Extract Date
        // Matches "2025-10-01T20: 14:34"
        const dateMatch = block.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\s*\d{2}:\d{2})/)
        if (!dateMatch) return null

        // Normalize date string (remove extra spaces in time) for valid Date object
        const rawDate = dateMatch[1]
        const validDateStr = rawDate.replace(/\s+/g, '') // "2025-10-01T20:14:34"

        // 2. Extract Financials (Last 3 numbers rule)
        // Matches "600.00 0.00 1,731.27" at end of string
        const financialRegex = /([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$/
        const finMatch = block.match(financialRegex)

        if (!finMatch) return null

        const debitVal = parseFloat(finMatch[1].replace(/,/g, ''))
        const creditVal = parseFloat(finMatch[2].replace(/,/g, ''))
        const balanceVal = parseFloat(finMatch[3].replace(/,/g, ''))

        // 3. Extract Narration
        // Everything between the Date and the Financials
        // We trim the pipe characters "|" often found in Moniepoint exports
        let narration = block.slice(rawDate.length, finMatch.index!).trim()

        // Cleanup: Remove leading/trailing pipes or hyphens if present
        narration = narration.replace(/^[\s|\-]+|[\s|\-]+$/g, '')

        // 4. Determine Type
        let type: TransactionType = 'debit'
        let amount = 0

        if (creditVal > 0) {
            type = 'credit'
            amount = creditVal
        } else {
            type = 'debit'
            amount = debitVal
        }

        return {
            date: new Date(validDateStr),
            description: narration,
            amount,
            type,
            balance: balanceVal,
            category: categorizeTransaction(narration, type),
            reference: 'N/A' // Reference is usually embedded in narration
        }
    } catch (e) {
        return null
    }
}
