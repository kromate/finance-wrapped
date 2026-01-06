import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseSterlingStatement = (text: string): BankStatement => {
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    const summary = extractSummary(cleanText)
    const transactions = extractTransactions(cleanText, summary.openingBalance)

    return {
        bank: 'Sterling Bank',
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
    const nameMatch = text.match(/([A-Z\s]{5,})\s+No\s+\d+/i)
    const accNumMatch = text.match(/(\d{10})/)
    const periodMatch = text.match(/Statement Period\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+to\s+(\d{2}-[A-Za-z]{3}-\d{4})/i)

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
        openingBalance: parseVal(/Opening Balance\s+([\d,]+\.\d{2})/i),
        totalDebits: parseVal(/Total Debit\s+([\d,]+\.\d{2})/i),
        totalCredits: parseVal(/Total Credit\s+([\d,]+\.\d{2})/i),
        closingBalance: parseVal(/Closing Balance\s+([\d,]+\.\d{2})/i)
    }
}

export const extractTransactions = (text: string, initialBalance: number): Transaction[] => {
    const transactions: Transaction[] = []
    let previousBalance = initialBalance

    const rowRegex = /(\d{2}-[A-Za-z]{3}-\d{4})\s+(.*?)\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g
    const matches = Array.from(text.matchAll(rowRegex))

    for (const match of matches) {
        try {
            const transDate = match[1]
            const description = match[2].trim()
            const debitVal = parseFloat(match[4].replace(/,/g, ''))
            const creditVal = parseFloat(match[5].replace(/,/g, ''))
            const balanceVal = parseFloat(match[6].replace(/,/g, ''))

            let type: TransactionType = 'debit'
            let amount = 0

            if (creditVal > 0) {
                type = 'credit'
                amount = creditVal
            } else {
                type = 'debit'
                amount = debitVal
            }

            transactions.push({
                date: new Date(transDate),
                description,
                amount,
                type,
                balance: balanceVal,
                category: categorizeTransaction(description, type),
                reference: 'N/A'
            })

            previousBalance = balanceVal ?? 0
        } catch (e) {
            continue
        }
    }

    return transactions
}
