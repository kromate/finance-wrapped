import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseZenithStatement = (text: string): BankStatement => {
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    const summary = extractSummary(cleanText)
    const transactions = extractTransactions(cleanText)

    const calculated = transactions.reduce((acc, t) => {
        if (t.type === 'debit') acc.debits += t.amount
        else acc.credits += t.amount
        return acc
    }, { debits: 0, credits: 0 })

    return {
        bank: 'Zenith Bank',
        accountHolder: summary.accountHolder,
        // accountNumber: summary.accountNumber,
        period: summary.period,
        openingBalance: summary.openingBalance,
        closingBalance: transactions.length > 0 ? transactions[transactions.length - 1].balance ?? 0.0 : summary.openingBalance ?? 0.0,
        totalDebits: calculated.debits,
        totalCredits: calculated.credits,
        debitCount: transactions.filter((t) => t.type === 'debit').length,
        creditCount: transactions.filter((t) => t.type === 'credit').length,
        transactions
    }
}

const extractSummary = (text: string) => {
    const nameMatch = text.match(/ACCOUNT NAME:\s+(.*?)\s+Account Statement/i)
    const accNumMatch = text.match(/ACCOUNT No\.:\s+(\d+)/i)
    const periodMatch = text.match(/Period:\s+(\d{2}\/\d{2}\/\d{4})\s+TO\s+(\d{2}\/\d{2}\/\d{4})/i)
    const openBalMatch = text.match(/Opening Balance\s+[\d\.]+\s+[\d\.]+\s+([\d,]+\.\d{2})/i)

    const parseVal = (str: string | undefined) => {
        if (!str) return 0
        return parseFloat(str.replace(/,/g, ''))
    }

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1].split('/').reverse().join('-')) : new Date(),
            end: periodMatch ? new Date(periodMatch[2].split('/').reverse().join('-')) : new Date()
        },
        openingBalance: parseVal(openBalMatch?.[1]),
        closingBalance: 0
    }
}

export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []
    const rowRegex = /(\d{2}\/\d{2}\/\d{4})\s+(.*?)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+(\d{2}\/\d{2}\/\d{4})\s+([\d,]+\.\d{2})/g

    const matches = Array.from(text.matchAll(rowRegex))

    for (const match of matches) {
        try {
            const dateStr = match[1]
            const description = match[2].trim()
            const debitVal = parseFloat(match[3].replace(/,/g, ''))
            const creditVal = parseFloat(match[4].replace(/,/g, ''))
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

            const [day, month, year] = dateStr.split('/')
            const isoDate = `${year}-${month}-${day}`

            transactions.push({
                date: new Date(isoDate),
                description,
                amount,
                type,
                balance: balanceVal,
                category: categorizeTransaction(description, type),
                reference: 'N/A'
            })
        } catch (e) {
            console.error('Error parsing Zenith row', e)
        }
    }

    return transactions
}
