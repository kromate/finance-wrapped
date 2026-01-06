import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseUBAStatement = (text: string): BankStatement => {
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    const summary = extractSummary(cleanText)
    const transactions = extractTransactions(cleanText, summary.openingBalance)

    return {
        bank: 'UBA',
        accountHolder: summary.accountHolder,
        accountNumber: summary.accountNumber,
        period: summary.period,
        openingBalance: summary.openingBalance,
        closingBalance: summary.closingBalance,
        totalDebits: summary.totalDebits,
        totalCredits: summary.totalCredits,
        debitCount: transactions.filter((t) => t.type === 'debit').length,
        creditCount: transactions.filter((t) => t.type === 'credit').length,
        transactions
    }
}

const extractSummary = (text: string) => {
    // Metadata extraction
    const nameMatch = text.match(/Hello\s+(.*?)!/i) || text.match(/ACCOUNT NAME:\s+(.*?)\s+/i)
    const accNumMatch = text.match(/Account No:\s+(\d+)/i)
    const periodMatch = text.match(/(\d{2}-[A-Za-z]{3}-\d{4})\s*-\s*(\d{2}-[A-Za-z]{3}-\d{4})/i)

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
        openingBalance: parseVal(/Opening Balance:\s+([\d,]+\.\d{2})/i),
        closingBalance: parseVal(/Closing Balance:\s+([\d,]+\.\d{2})/i),
        totalDebits: parseVal(/Total Debit:\s+([\d,]+\.\d{2})/i),
        totalCredits: parseVal(/Total Credit:\s+([\d,]+\.\d{2})/i)
    }
}

export const extractTransactions = (text: string, initialBalance: number): Transaction[] => {
    const transactions: Transaction[] = []
    let previousBalance = initialBalance

    // ANCHOR STRATEGY:
    // We look for "Date Space Date" (e.g., "01-Aug-2025 01-Aug-2025").
    // This strictly matches Transaction rows and IGNORES the footer "Date-Date" format.
    const rowAnchorRegex = /(\d{2}-[A-Za-z]{3}-\d{4})\s+(\d{2}-[A-Za-z]{3}-\d{4})/g

    const matches = Array.from(text.matchAll(rowAnchorRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!
        // The block ends at the start of the NEXT transaction row
        const end = matches[i + 1] ? matches[i + 1].index! : text.length

        const block = text.slice(start, end).trim()

        const txn = parseBlock(block, previousBalance)

        if (txn) {
            transactions.push(txn)
            previousBalance = txn.balance ?? 0
        }
    }

    return transactions
}

const parseBlock = (block: string, prevBal: number): Transaction | null => {
    try {
        // 1. Extract Dates (Already validated by the anchor loop)
        const dateMatch = block.match(/^(\d{2}-[A-Za-z]{3}-\d{4})\s+(\d{2}-[A-Za-z]{3}-\d{4})/)
        if (!dateMatch) return null

        const transDate = dateMatch[1]
        // const valueDate = dateMatch[2]

        // 2. Extract Numbers (Balance Logic)
        // We find ALL currency numbers in the block.
        // Logic: The LAST number is the Balance. The one before it is the Amount.
        const moneyRegex = /([\d,]+\.\d{2})/g
        const moneyMatches = Array.from(block.matchAll(moneyRegex))

        if (moneyMatches.length < 2) return null // Must have at least Amount + Balance

        // The absolute last number in the block is the Balance
        const balanceMatch = moneyMatches[moneyMatches.length - 1]
        const balanceVal = parseFloat(balanceMatch[0].replace(/,/g, ''))

        // The number immediately preceding the balance is the Transaction Amount
        const amountMatch = moneyMatches[moneyMatches.length - 2]
        const amountVal = parseFloat(amountMatch[0].replace(/,/g, ''))

        // 3. Determine Type (Debit vs Credit)
        // Since we ignore columns, we assume:
        // Balance Increased -> Credit
        // Balance Decreased -> Debit
        let type: TransactionType = 'debit'

        if (balanceVal > prevBal + 0.01) {
            type = 'credit'
        } else if (balanceVal < prevBal - 0.01) {
            type = 'debit'
        }

        // 4. Extract Description
        // It is the text starting after the Value Date and ending before the first relevant number
        // Note: The "first relevant number" is usually the Amount (2nd to last number)
        // OR if there are 3 numbers (Debit/Credit/Balance), it's the 3rd to last.

        const valueDateEnd = dateMatch[0].length

        // We cut the text off at the start of the financial numbers
        // We use the index of the first money match involved in the logic
        const firstMoneyIndex = (moneyMatches.length >= 3)
            ? moneyMatches[moneyMatches.length - 3].index!
            : moneyMatches[moneyMatches.length - 2].index!

        let description = block.slice(valueDateEnd, firstMoneyIndex).trim()

        // Clean up common UBA noise
        description = description
            .replace(/\s+/g, ' ')
            .replace(/Ref:.*?\/.*?\//, '') // Optional: Clean messy ref IDs
            .trim()

        return {
            date: new Date(transDate),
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
