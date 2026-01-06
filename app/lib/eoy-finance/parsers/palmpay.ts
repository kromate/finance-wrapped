import { categorizeTransaction } from './helpers'

import type { BankStatement, Transaction, TransactionType } from '~/types/eoy-finance'


export const parsePalmPayStatement = (text: string): BankStatement => {
    // 1. Flatten text
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Extract Metadata (Account Name, Period)
    const metadata = extractMetadata(cleanText)

    // 3. Extract Totals DIRECTLY from Header (Most Accurate)
    const headerTotals = extractHeaderTotals(cleanText)

    // 4. Extract Transactions
    const transactions = extractTransactions(cleanText)

    // 5. Fallback: If header totals are missing/zero, sum the rows
    let finalCredits = headerTotals.totalCredits
    let finalDebits = headerTotals.totalDebits

    if (finalCredits === 0 && finalDebits === 0) {
        const calculated = transactions.reduce((acc, t) => {
            t.type === 'credit' ? acc.c += t.amount : acc.d += t.amount
            return acc
        }, { c: 0, d: 0 })
        finalCredits = calculated.c
        finalDebits = calculated.d
    }

    return {
        bank: 'PalmPay',
        accountHolder: metadata.accountHolder,
        period: metadata.period,
        openingBalance: 0,
        closingBalance: 0,

        // Use the extracted header values
        totalCredits: finalCredits,
        totalDebits: finalDebits,

        // Counts based on rows found
        creditCount: transactions.filter((t) => t.type === 'credit').length,
        debitCount: transactions.filter((t) => t.type === 'debit').length,

        transactions
    }
}

// ------------------------------------------------------------------
// HELPER: Extract Totals from Header (Total Money In/Out)
// ------------------------------------------------------------------
const extractHeaderTotals = (text: string) => {
    // Regex for "Total Money In ₦17,200.00"
    const moneyInMatch = text.match(/Total Money In\s+[₦N]?\s*([\d,]+\.\d{2})/i)

    // Regex for "Total Money Out ₦17,200.00"
    const moneyOutMatch = text.match(/Total Money Out\s+[₦N]?\s*([\d,]+\.\d{2})/i)

    const parseVal = (str: string | undefined) => {
        if (!str) return 0
        const val = parseFloat(str.replace(/,/g, ''))
        return isNaN(val) ? 0 : val
    }

    return {
        totalCredits: parseVal(moneyInMatch?.[1]),
        totalDebits: parseVal(moneyOutMatch?.[1])
    }
}

// ------------------------------------------------------------------
// HELPER: Extract Metadata
// ------------------------------------------------------------------
const extractMetadata = (text: string) => {
    const nameMatch = text.match(/(?:Name|Account Name)\s+(.*?)\s+(?:Phone Number|Account Number)/i)
    const accountNumMatch = text.match(/Account Number\s+([\d\s]+)/i)
    const periodMatch = text.match(/(?:Period|Statement Period)\s+(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})/i)

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accountNumMatch ? accountNumMatch[1].replace(/\s/g, '') : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        }
    }
}

export const extractTransactions = (text: string): Transaction[] => {
    const transactions: Transaction[] = []

    // 1. Flatten text to handle wrapped lines
    const cleanText = text.replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ')

    // 2. Master Regex: Matches "MM/DD/YYYY HH:mm:ss AM/PM"
    const rowStartRegex = /(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}\s+(?:AM|PM))/gi

    const matches = Array.from(cleanText.matchAll(rowStartRegex))

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index!
        // End is the start of the next match OR the end of the text
        const end = matches[i + 1] ? matches[i + 1].index! : cleanText.length

        // Block contains: Date + Description + Amount + RefID + (Optional Junk/Footer)
        const block = cleanText.slice(start, end).trim()

        const txn = parseBlock(block)
        if (txn) transactions.push(txn)
    }

    return transactions
}

// =========================================================
// THE FIX: Regex Matching instead of Array Splitting
// =========================================================
const parseBlock = (block: string): Transaction | null => {
    try {
        // 1. EXTRACT DATE (First 25-30 chars usually)
        // Regex: Date + Time + AM/PM
        const dateMatch = block.match(/^(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}\s+(?:AM|PM))/i)
        if (!dateMatch) return null
        const dateStr = dateMatch[1]

        // 2. FIND ANCHOR: [Signed Amount] followed by [Ref ID]
        // Pattern: space, (+ or -), digits/commas/dots, space, Alphanumeric RefID
        // Example: " -450.00 032wc38k89a04"
        // We use a specific regex to capture this pair.
        const anchorRegex = /\s([+-][\d,]+\.\d{2})\s+([A-Za-z0-9]+)/

        const anchorMatch = block.match(anchorRegex)

        if (!anchorMatch) {
            // Fallback: Sometimes amount lacks sign? (Rare in PalmPay text, but safe to handle)
            // Try matching just Amount + RefID
            return null
        }

        const amountStr = anchorMatch[1] // e.g. "-450.00"
        const refId = anchorMatch[2] // e.g. "032wc38k89a04"

        // 3. EXTRACT DESCRIPTION
        // It lives BETWEEN the Date (end of match) and the Anchor (start of match)
        const dateLength = dateStr.length
        const anchorIndex = anchorMatch.index!

        // Slice and Trim
        const description = block.slice(dateLength, anchorIndex).trim()

        // 4. DETERMINE TYPE & AMOUNT
        let type: TransactionType = 'credit'
        let amount = parseFloat(amountStr.replace(/,/g, ''))

        if (amountStr.includes('-')) {
            type = 'debit'
            amount = Math.abs(amount)
        } else {
            type = 'credit'
            amount = Math.abs(amount)
        }

        return {
            date: new Date(dateStr),
            description,
            amount: isNaN(amount) ? 0 : amount,
            type,
            category: categorizeTransaction(description, type),
            balance: 0,
            reference: refId
        }
    } catch (e) {
        return null
    }
}
