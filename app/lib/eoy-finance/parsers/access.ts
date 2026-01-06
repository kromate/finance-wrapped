import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseAccessStatement = (text: string): BankStatement => {
    // 1. Clean the text
    const cleanText = text
        .replace(/\r\n/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/\s+/g, ' ')

    // 2. Extract Metadata & Summary
    const summary = extractSummary(cleanText)

    // 3. Extract Transactions
    const transactions = extractTransactions(cleanText)

    return {
        bank: 'Access Bank',
        accountHolder: summary.accountHolder,
        // accountNumber: summary.accountNumber,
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
    // 1. Normalize text (single spaces)
    const cleanText = text.replace(/\s+/g, ' ').trim()

    // 2. Metadata Regex
    const nameMatch = cleanText.match(/Account Name:\s+(.*?)\s+Branch Address/i)
    const accNumMatch = cleanText.match(/Account Number:\s+(\d+)/i)

    // 3. FINANCIALS Regex
    const parseVal = (regex: RegExp) => {
        const match = cleanText.match(regex)
        return match ? parseFloat(match[1].replace(/,/g, '')) : 0.0
    }

    const openingBal = parseVal(/Opening Balance:\s+([\d,]+\.\d{2})/i)
    const totalDebits = parseVal(/Total Withdrawals:\s+([\d,]+\.\d{2})/i)
    const totalCredits = parseVal(/Total Deposits:\s+([\d,]+\.\d{2})/i)
    const closingBal = parseVal(/Closing Balance:\s+([\d,]+\.\d{2})/i)

    // 4. PERIOD EXTRACTOR (The Fix)
    // We look for: "Statement Period:" followed by "Day, Month DD, YYYY" - "Day, Month DD, YYYY"
    // Pattern: [Word], [Word] [Digits], [Digits]
    const dateRegex = /Statement Period:\s+([A-Za-z]+,\s+[A-Za-z]+\s+\d{1,2},\s+\d{4})\s*-\s*([A-Za-z]+,\s+[A-Za-z]+\s+\d{1,2},\s+\d{4})/i

    const periodMatch = cleanText.match(dateRegex)

    let periodStart = new Date()
    let periodEnd = new Date()

    if (periodMatch) {
        // match[1] = "Monday, December 01, 2025"
        // match[2] = "Monday, December 15, 2025"
        periodStart = new Date(periodMatch[1])
        periodEnd = new Date(periodMatch[2])
    } else {
        // Fallback: Try finding any two dates near the keyword
        const fallbackMatch = cleanText.match(/(\d{1,2}-[A-Za-z]{3}-\d{2})/g)
        if (fallbackMatch && fallbackMatch.length >= 2) {
            periodStart = new Date(fallbackMatch[0])
            periodEnd = new Date(fallbackMatch[fallbackMatch.length - 1])
        }
    }

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodStart,
            end: periodEnd
        },
        openingBalance: openingBal,
        totalDebits,
        totalCredits,
        closingBalance: closingBal
    }
}

// ==========================================
// 2. TRANSACTION EXTRACTOR (Hyphen Logic)
// ==========================================
export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    // Master Regex: Matches "01-DEC-25" type dates
    const rowStartRegex = /(\d{2}-[A-Z]{3}-\d{2})/g

    const matches = Array.from(text.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!
        const end = matches[i + 1] ? matches[i + 1].index! : text.length

        const block = text.slice(start, end).trim()
        const txn = parseBlock(block)

        if (txn) transactions.push(txn)
    }

    return transactions
}

const parseBlock = (block: string): Transaction | null => {
    try {
        // 1. Extract Date "01-DEC-25"
        const dateMatch = block.match(/^(\d{2}-[A-Z]{3}-\d{2})/)
        if (!dateMatch) return null
        const dateStr = dateMatch[1]

        // 2. Extract Columns: [Debit] [Credit] [Balance]
        // Matches three groups at the end. Each group can be a "Number" OR a "Hyphen"
        // Regex: (Number|-) space (Number|-) space (Number) end
        const colsRegex =
            /((?:[\d,]+\.\d{2})|-)\s+((?:[\d,]+\.\d{2})|-)\s+([\d,]+\.\d{2})\s*$/
        const colsMatch = block.match(colsRegex)

        if (!colsMatch) return null

        const debitStr = colsMatch[1]
        const creditStr = colsMatch[2]
        const balanceStr = colsMatch[3]

        // 3. Determine Type & Amount
        let type: TransactionType = 'debit'
        let amount = 0

        if (debitStr !== '-') {
            type = 'debit'
            amount = parseFloat(debitStr.replace(/,/g, ''))
        } else if (creditStr !== '-') {
            type = 'credit'
            amount = parseFloat(creditStr.replace(/,/g, ''))
        } else {
            // Both are hyphens? (Opening Balance row usually)
            type = 'debit'
            amount = 0
        }

        // 4. Extract Description
        // Everything between Date and Columns
        let description = block.slice(dateStr.length, colsMatch.index!).trim()

        // Remove the duplicate "Value Date" (e.g., "01-DEC-25 01-DEC-25 Description...")
        // We look for the same date pattern at the start of the description
        description = description.replace(/^\d{2}-[A-Z]{3}-\d{2}\s+/, '')

        return {
            date: new Date(dateStr),
            description: description.trim(),
            amount,
            type,
            balance: parseFloat(balanceStr.replace(/,/g, '')),
            category: categorizeTransaction(description, type),
            reference: 'N/A'
        }
    } catch (e) {
        return null
    }
}
