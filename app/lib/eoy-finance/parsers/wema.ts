import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseWemaStatement = (text: string): BankStatement => {
    // 1. Clean the text (Standardize spaces and fix split dates like "15-Dec- \n 2025")
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Extract Metadata & Summary
    const summary = extractSummary(cleanText)

    // 3. Extract Transactions
    // We pass Opening Balance to enable the Math Check for Debit/Credit detection
    const transactions = extractTransactions(cleanText, summary.openingBalance)

    return {
        bank: 'Wema Bank (ALAT)',
        accountHolder: summary.accountHolder,
        accountNumber: summary.accountNumber,
        period: summary.period,

        openingBalance: summary.openingBalance,
        closingBalance: summary.closingBalance,

        // Use summary values if captured, otherwise calculate
        totalDebits: summary.totalDebits,
        totalCredits: summary.totalCredits,

        debitCount: transactions.filter((t) => t.type === 'debit').length,
        creditCount: transactions.filter((t) => t.type === 'credit').length,

        transactions
    }
}

// ==========================================
// 1. SUMMARY EXTRACTOR
// ==========================================
const extractSummary = (text: string) => {
    // Metadata
    const nameMatch = text.match(/Account Name\s+(.*?)\s+Address/i)
    const accNumMatch = text.match(/Account Number\s+(\d+)/i)

    // Period: "Start Date 14-Dec-2025 End Date 16-Dec-2025"
    const startMatch = text.match(/Start Date\s+(\d{2}-[A-Za-z]{3}-\d{4})/i)
    const endMatch = text.match(/End Date\s+(\d{2}-[A-Za-z]{3}-\d{4})/i)

    const parseVal = (regex: RegExp) => {
        const match = text.match(regex)
        // Remove N (Naira), commas, spaces
        return match ? parseFloat(match[1].replace(/[N,\s]/g, '')) : 0.0
    }

    // Financials
    // Wema uses "N" prefix sometimes in summary
    const openingBal = parseVal(/Opening Balance\s+([N\d,]+\.\d{2})/i)
    const closingBal = parseVal(/Closing Balance\s+([N\d,]+\.\d{2})/i)
    const totalCredit = parseVal(/Total Credit\s+([\d,]+\.\d{2})/i)
    const totalDebit = parseVal(/Total Debit\s+([\d,]+\.\d{2})/i)

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: startMatch ? new Date(startMatch[1]) : new Date(),
            end: endMatch ? new Date(endMatch[1]) : new Date()
        },
        openingBalance: openingBal,
        closingBalance: closingBal,
        totalDebits: totalDebit,
        totalCredits: totalCredit
    }
}

// ==========================================
// 2. TRANSACTION EXTRACTOR (Date Anchor)
// ==========================================
export const extractTransactions = (text: string, initialBalance: number): Transaction[] => {
    const transactions: Transaction[] = []
    let previousBalance = initialBalance

    // ANCHOR: Matches "15-Dec- 2025" or "15-Dec-2025"
    // Regex allows for optional space between hyphen and year
    const rowStartRegex = /(\d{2}-[A-Za-z]{3}-\s*\d{4})/g

    const matches = Array.from(text.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!
        const end = matches[i + 1] ? matches[i + 1].index! : text.length

        const block = text.slice(start, end).trim()

        const txn = parseBlock(block, previousBalance)

        if (txn) {
            transactions.push(txn)
            // Safety check: ensure we update the running balance
            previousBalance = txn.balance ?? 0
        }
    }

    return transactions
}

const parseBlock = (block: string, prevBal: number): Transaction | null => {
    try {
        // 1. Extract Date
        const dateMatch = block.match(/^(\d{2}-[A-Za-z]{3}-\s*\d{4})/)
        if (!dateMatch) return null

        // Normalize Date (remove extra space if "Dec- 2025")
        const dateStr = dateMatch[1].replace(/\s+/, '') // "15-Dec-2025"

        // 2. Extract Numbers (Amount & Balance)
        // Find all currency-like numbers
        const moneyRegex = /([\d,]+\.\d{2})/g
        const moneyMatches = Array.from(block.matchAll(moneyRegex))

        if (moneyMatches.length < 2) return null // Need at least Amount + Balance

        // The LAST number is the Balance
        const balanceMatch = moneyMatches[moneyMatches.length - 1]
        const balanceVal = parseFloat(balanceMatch[0].replace(/,/g, ''))

        // The number BEFORE the balance is the Amount
        const amountMatch = moneyMatches[moneyMatches.length - 2]
        const amountVal = parseFloat(amountMatch[0].replace(/,/g, ''))

        // 3. Determine Type (Debit vs Credit)
        // Logic: Did balance go up or down?
        let type: TransactionType = 'debit'

        if (balanceVal > prevBal + 0.01) {
            type = 'credit'
        } else if (balanceVal < prevBal - 0.01) {
            type = 'debit'
        }

        // 4. Extract Reference & Description
        // Wema Format: [Date] [Ref No] [Description] [Amount] [Balance]

        // Remove the Date from the start
        let restOfText = block.slice(dateMatch[0].length).trim()

        // The first word is usually the Ref Number (alphanumeric, e.g., M50181, S92930478)
        const refMatch = restOfText.match(/^([A-Z0-9$]+)\s+/)
        let refNumber = 'N/A'

        if (refMatch) {
            refNumber = refMatch[1].replace('$', 'S') // Fix OCR reading '$' as 'S'
            restOfText = restOfText.slice(refMatch[0].length).trim()
        }

        // Description is everything left until the first financial number starts
        // We find the index of the Amount in the original block, adjust for slicing
        // Simpler way: split by the Amount string

        const amountIndex = restOfText.indexOf(amountMatch[0])
        let description = restOfText.slice(0, amountIndex).trim()

        // Clean up noise
        description = description
            .replace(/\s+/g, ' ')
            .trim()

        return {
            date: new Date(dateStr),
            description,
            amount: amountVal,
            type,
            balance: balanceVal,
            category: categorizeTransaction(description, type),
            reference: refNumber
        }
    } catch (e) {
        return null
    }
}
