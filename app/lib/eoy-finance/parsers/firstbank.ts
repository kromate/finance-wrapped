import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseFirstBankStatement = (text: string): BankStatement => {
    // 1. Clean the text (Standardize spaces)
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Extract Metadata & Summary
    const summary = extractSummary(cleanText)

    // 3. Extract Transactions
    const transactions = extractTransactions(cleanText)

    // 4. Calculate Totals (Summing explicit columns)
    const calculated = transactions.reduce((acc, t) => {
        if (t.type === 'debit') acc.debits += t.amount
        else acc.credits += t.amount
        return acc
    }, { debits: 0, credits: 0 })

    return {
        bank: 'FirstBank',
        accountHolder: summary.accountHolder,
        accountNumber: summary.accountNumber,
        period: summary.period,

        openingBalance: summary.openingBalance,
        closingBalance: summary.closingBalance,

        totalDebits: calculated.debits,
        totalCredits: calculated.credits,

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
    const nameMatch = text.match(/Account Name:\s+(.*?)\s+Available Balance/i)
    const accNumMatch = text.match(/Account No:\s+(\d+)/i)

    // Period: "01-Aug-2025 To 12-Aug-2025"
    const periodMatch = text.match(/period:\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+To\s+(\d{2}-[A-Za-z]{3}-\d{4})/i)

    // Helper to parse numbers
    const parseVal = (str: string | undefined) => {
        if (!str) return 0
        return parseFloat(str.replace(/,/g, ''))
    }

    // Opening Balance is often in the first transaction row text like "Opening Balance 91.15"
    // or explicitly in the header if available.
    const openingBalMatch = text.match(/Opening Balance\s+([\d,]+\.\d{2})/i)

    // Closing Balance is often at the end "Closing Balance 138,991.60"
    const closingBalMatch = text.match(/Closing Balance\s+([\d,]+\.\d{2})/i)

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        },
        openingBalance: parseVal(openingBalMatch?.[1]),
        closingBalance: parseVal(closingBalMatch?.[1])
    }
}

// ==========================================
// 2. TRANSACTION EXTRACTOR
// ==========================================
export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    // REGEX BREAKDOWN:
    // 1. (\d{2}-[A-Za-z]{3}-\d{4})   -> Trans Date (e.g., 01-Aug-2025)
    // 2. \s+(.*?)                     -> Description (Lazy match everything in between)
    // 3. \s+(\d{2}-[A-Za-z]{3}-\d{4}) -> Value Date (e.g., 01-Aug-2025)
    // 4. \s+([\d,]+\.\d{2})           -> Withdrawal (Debit)
    // 5. \s+([\d,]+\.\d{2})           -> Deposit (Credit)
    // 6. \s+([\d,]+\.\d{2})           -> Balance

    const rowRegex = /(\d{2}-[A-Za-z]{3}-\d{4})\s+(.*?)\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g

    const matches = Array.from(text.matchAll(rowRegex))

    for (const match of matches) {
        try {
            const dateStr = match[1] // 01-Aug-2025
            const description = match[2].trim()
            // const valueDate = match[3] // Not used but matched

            const withdrawalVal = parseFloat(match[4].replace(/,/g, ''))
            const depositVal = parseFloat(match[5].replace(/,/g, ''))
            const balanceVal = parseFloat(match[6].replace(/,/g, ''))

            let type: TransactionType = 'debit'
            let amount = 0

            // Explicit Column Logic
            if (depositVal > 0) {
                type = 'credit'
                amount = depositVal
            } else {
                type = 'debit'
                amount = withdrawalVal
            }

            // Cleanup Description
            // Remove "Ref. Number" noise if it got merged or leading "FIP:" noise if desired
            // FirstBank descriptions are usually pretty raw, e.g., "FIP:ZIB/PAT FAVOUR/..."
            const cleanDesc = description.replace(/\s+/g, ' ')

            transactions.push({
                date: new Date(dateStr),
                description: cleanDesc,
                amount,
                type,
                balance: balanceVal,
                category: categorizeTransaction(cleanDesc, type),
                reference: 'N/A'
            })
        } catch (e) {
            console.error('Error parsing FirstBank row', e)
        }
    }

    return transactions
}
