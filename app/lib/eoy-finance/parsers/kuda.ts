import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseKudaStatement = (text: string): BankStatement => {
    const cleanText = text
        .replace(/\r\n/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/\s+/g, ' ')

    const summary = extractSummary(cleanText)
    const transactions = extractTransactions(cleanText)

    return {
        bank: 'Kuda Bank',
        accountHolder: summary.accountHolder,
        accountNumber: summary.accountNumber,
        period: summary.period,
        openingBalance: summary.openingBalance,
        closingBalance:
            transactions.length > 0
                ? transactions[transactions.length - 1].balance ?? 0.0
                : summary.openingBalance,
        totalDebits: summary.totalDebits,
        totalCredits: summary.totalCredits,
        debitCount: transactions.filter((t) => t.type === 'debit').length,
        creditCount: transactions.filter((t) => t.type === 'credit').length,
        transactions
    }
}

const extractSummary = (text: string) => {
    // 1. Metadata
    const nameMatch = text.match(/Statement\s+([A-Z, ]+)\s+\d+/i)
    const accNumMatch = text.match(/Account(?: Number)?\s*[:\s]\s*(\d{10})/i)
    const periodMatch = text.match(
        /(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})/i
    )

    // 2. Financials (Total Money In / Money Out)
    // Regex matches: "Summary Money in Money out 19,000.00 29,700.00"
   const totalsRegex =
        /Money\s+in\s+Money\s+out.*?(?:Opening\s+balance\s+Closing\s+balance)?\s*([#N₦]?\s*[\d,]+\.\d{2})\s+([#N₦]?\s*[\d,]+\.\d{2})/i
    const totalsMatch = text.match(totalsRegex)
    const parseVal = (str: string | undefined) => {
        if (!str) return 0
        return parseFloat(str.replace(/[#N₦, ]/g, ''))
    }

    // 3. Opening/Closing Balance
    const openingBal = parseVal(
        text.match(/Opening Balance\s+([#N₦]?[\d,]+\.\d{2})/i)?.[1]
    )
    const closingBal = parseVal(
        text.match(/Closing Balance\s+([#N₦]?[\d,]+\.\d{2})/i)?.[1]
    )

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch
                ? new Date(periodMatch[1].split('/').reverse().join('-'))
                : new Date(),
            end: periodMatch
                ? new Date(periodMatch[2].split('/').reverse().join('-'))
                : new Date()
        },
        openingBalance: openingBal,
        closingBalance: closingBal,
        totalCredits: totalsMatch ? parseVal(totalsMatch[1]) : 0, // Money In
        totalDebits: totalsMatch ? parseVal(totalsMatch[2]) : 0 // Money Out
    }
}

export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    const rowStartRegex = /(\d{2}\/\d{2}\/\d{2})\s+(\d{2}:\d{2}:\d{2})/g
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
        const dateTimeMatch = block.match(
            /^(\d{2}\/\d{2}\/\d{2})\s+(\d{2}:\d{2}:\d{2})/
        )
        if (!dateTimeMatch) return null

        const dateStr = dateTimeMatch[1]
        const timeStr = dateTimeMatch[2]

        const [day, month, shortYear] = dateStr.split('/')
        const isoDate = `20${shortYear}-${month}-${day}T${timeStr}`

        const moneyRegex = /([#N₦]?[\d,]+\.\d{2})/g
        const moneyMatches = Array.from(block.matchAll(moneyRegex))

        if (moneyMatches.length < 2) return null

        const amountMatch = moneyMatches[0]
        const balanceMatch = moneyMatches[moneyMatches.length - 1]

        const amountVal = parseFloat(amountMatch[0].replace(/[#N₦,]/g, ''))
        const balanceVal = parseFloat(balanceMatch[0].replace(/[#N₦,]/g, ''))

        let type: TransactionType = 'debit'
        const lowerBlock = block.toLowerCase()

        // CREDIT patterns - money coming INTO the main account
        const creditPatterns = [
            'inward', // "inward transfer"
            'money in', // generic money in
            'save withdrawal', // withdrawing FROM savings TO main account
            'savings withdrawal',
            'reversal', // refunds/reversals
            'refund',
            'cashback',
            'interest',
            'bonus'
        ]

        // DEBIT patterns - money leaving the main account
        const debitPatterns = [
            'outward', // "outward transfer"
            'money out', // generic money out
            'spend and save', // auto-save from spending = debit
            'save - credit', // crediting savings = debit from main
            'purchase',
            'payment',
            'withdrawal', // ATM withdrawal (but not "save withdrawal")
            'transfer to',
            'pos'
        ]

        // Check for credit patterns first (more specific)
        const isCredit = creditPatterns.some((pattern) => lowerBlock.includes(pattern))
        // Check for debit patterns, but exclude if already matched as credit
        const isDebit = !isCredit && debitPatterns.some((pattern) => {
            // Special case: "withdrawal" should not match if "save withdrawal" already matched
            if (pattern === 'withdrawal' && lowerBlock.includes('save withdrawal')) {
                return false
            }
            return lowerBlock.includes(pattern)
        })

        if (isCredit) {
            type = 'credit'
        } else if (isDebit) {
            type = 'debit'
        }
        // If neither pattern matches, default remains 'debit'

        const amountEndIndex = amountMatch.index! + amountMatch[0].length
        const balanceStartIndex = balanceMatch.index!

        let description = block.slice(amountEndIndex, balanceStartIndex).trim()
        description = description.replace(/\s+/g, ' ')

        return {
            date: new Date(isoDate),
            description: description || 'Transaction',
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
