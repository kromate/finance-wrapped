import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseFCMBStatement = (text: string): BankStatement => {
    // 1. Clean the text
    // We normalize spaces but keep the sequence intact
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Extract Metadata & Summary
    const summary = extractSummary(cleanText)

    // 3. Extract Transactions
    // We pass Opening Balance to enable the Math Check
    const transactions = extractTransactions(cleanText, summary.openingBalance)

    return {
        bank: 'FCMB',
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
    const nameMatch = text.match(/Account Name:\s+(.*?)\s+Address/i)
    const accNumMatch = text.match(/Account No:\s+(\d+)/i)

    // Period: "18-Apr-2025 To 18-May-2025"
    const periodMatch = text.match(/Period of:\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+To\s+(\d{2}-[A-Za-z]{3}-\d{4})/i)

    const parseVal = (regex: RegExp) => {
        const match = text.match(regex)
        return match ? parseFloat(match[1]?.replace(/,/g, '')) : 0.0
    }

    // Financials
    const totalCredit = parseVal(/Total Credit:\s+([\d,]+\.\d{2})/i)
    const totalDebit = parseVal(/Total Debit:\s+([\d,]+\.\d{2})/i)

    // Opening Balance is often the first "Balance" line before transactions or inferred
    // We try to find "Opening Balance" followed by a number with Cr/Dr
    const openBalMatch = text.match(/Opening Balance:.*?([\d,]+\.\d{2})\s*([CD]r)/i)
    let openingBalance = 0
    if (openBalMatch) {
        openingBalance = parseFloat(openBalMatch[1].replace(/,/g, ''))
        // If it's Dr (Debit), it's negative? Usually opening balance is just the amount.
        // We'll keep it absolute for now and let the math logic handle flows.
    }

    // Closing Balance - usually "Cleared Balance" or "Available Balance" in summary
    const closeBalMatch = text.match(/Cleared Balance:\s+([\d,]+\.\d{2})/i)
    const closingBalance = closeBalMatch ? parseFloat(closeBalMatch[1].replace(/,/g, '')) : 0

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        },
        openingBalance,
        closingBalance,
        totalDebits: totalDebit,
        totalCredits: totalCredit
    }
}

// ==========================================
// 2. TRANSACTION EXTRACTOR
// ==========================================
export const extractTransactions = (text: string, initialBalance: number): Transaction[] => {
    const transactions: Transaction[] = []
    let previousBalance = initialBalance

    // ANCHOR: Dates like "18-Apr-2025"
    // Regex allows for messy OCR separators (hyphen, space, or double hyphen)
    const rowStartRegex = /(\d{2}[- ]?[A-Za-z]{3}[- ]{1,2}\d{4})/g

    const matches = Array.from(text.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!

        // Block ends at the next Date or end of text
        // Note: FCMB has "Value Date" which is also a date.
        // We need to avoid splitting on Value Date.
        // Heuristic: If we find another date very close (within 20 chars) it's likely the Value Date.
        // We skip it for the "Block End" detection.

        let end = text.length
        if (matches[i + 1]) {
            // Check if next match is a Value Date (same row) or new Row
            // If the text between them is short/empty, it's likely the Value Date.
            // For safety, we just take the slice to the next match.
            // Our parseBlock logic will handle the internal structure.
            end = matches[i + 1].index!
        }

        const block = text.slice(start, end).trim()

        const txn = parseBlock(block, previousBalance)

        if (txn) {
            // Check for duplicates (Value Date triggering a "row")
            const lastTxn = transactions[transactions.length - 1]
            const isDuplicate = lastTxn &&
                                lastTxn.date.getTime() === txn.date.getTime() &&
                                lastTxn.balance === txn.balance

            if (!isDuplicate) {
                transactions.push(txn)
                previousBalance = txn.balance ?? 0
            }
        }
    }

    return transactions
}

const parseBlock = (block: string, prevBal: number): Transaction | null => {
    try {
        // 1. Extract Date
        const dateMatch = block.match(/^(\d{2}[- ]?[A-Za-z]{3}[- ]{1,2}\d{4})/)
        if (!dateMatch) return null

        // Clean date string (remove messy separators)
        const rawDate = dateMatch[1] // e.g., "21Apr--2025"
        const cleanDateStr = rawDate.replace(/[^0-9A-Za-z]/g, '-') // "21Apr--2025" -> "21Apr--2025"
                                    .replace(/-+/g, '-') // "21Apr-2025"

        // If it lacks hyphens "18Apr2025", add them
        const finalDateStr = cleanDateStr.includes('-') ? cleanDateStr : cleanDateStr.replace(/^(\d{2})([A-Za-z]{3})(\d{4})$/, '$1-$2-$3')

        // 2. Extract Balance (Anchor: Number followed by Cr or Dr)
        // FCMB explicitly labels balance. e.g., "500,564.88 Cr"
        const balanceRegex = /([\d,]+\.\d{2})\s*([CD]r)/i
        const balanceMatch = block.match(balanceRegex)

        // If no explicit balance found, we can't process reliably
        if (!balanceMatch) return null

        const balanceVal = parseFloat(balanceMatch[1].replace(/,/g, ''))
        // const balanceType = balanceMatch[2] // Cr or Dr

        // 3. Extract Amount
        // The Amount is usually the number appearing BEFORE the balance
        // We strip the Balance string from the block to find the Amount
        const blockWithoutBal = block.replace(balanceMatch[0], '')

        const moneyRegex = /([\d,]+\.\d{2})/g
        const moneyMatches = Array.from(blockWithoutBal.matchAll(moneyRegex))

        if (moneyMatches.length === 0) return null

        // The last number remaining is the Amount
        const amountMatch = moneyMatches[moneyMatches.length - 1]
        const amountVal = parseFloat(amountMatch[0].replace(/,/g, ''))

        // 4. Determine Type (Math Check)
        let type: TransactionType = 'debit'

        if (balanceVal > prevBal + 0.01) {
            type = 'credit'
        } else if (balanceVal < prevBal - 0.01) {
            type = 'debit'
        }

        // 5. Description
        // Everything between Date and Amount
        // Remove the Value Date if present (a date inside the text)
        const dateEndIndex = dateMatch[0].length
        const amountStartIndex = amountMatch.index!

        let description = blockWithoutBal.slice(dateEndIndex, amountStartIndex).trim()

        // Clean Value Date from Description (e.g. "21-Apr-2025")
        description = description.replace(/\d{2}[- ]?[A-Za-z]{3}[- ]{1,2}\d{4}/g, '').trim()
        description = description.replace(/\s+/g, ' ')

        return {
            date: new Date(finalDateStr),
            description,
            amount: amountVal,
            type,
            balance: balanceVal,
            category: categorizeTransaction(description, type),
            reference: 'N/A'
        }
    } catch (e) {
        return null
    }
}
