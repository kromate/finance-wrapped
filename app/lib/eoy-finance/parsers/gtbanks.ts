import { categorizeTransaction } from './helpers'
import type {
    BankStatement,
    Transaction,
    TransactionType
} from '~/types/eoy-finance'

export const parseGTBankStatement = (text: string): BankStatement => {
    // DETECT FORMAT
    // Short Format (gt-bank.pdf) uses "Statement Period :"
    // Long Format (gt-long.pdf) uses "Period:" and lacks the explicit "Statement Period" label
    const isShortFormat = text.includes('Statement Period :')

    if (isShortFormat) {
        const summary = extractShortSummary(text)
        const transactions = extractShortTransactions(
            text,
            summary.openingBalance
        )
        console.log({ summary })
        return {
            ...summary,
            transactions,
            bank: 'GTBank',
            debitCount: transactions.filter((t) => t.type === 'debit').length,
            creditCount: transactions.filter((t) => t.type === 'credit').length
        }
    } else {
        const summary = extractLongSummary(text)
        const transactions = extractLongTransactions(
            text,
            summary.openingBalance
        )
        console.log({ summary })

        return {
            ...summary,
            transactions,
            bank: 'GTBank',
            debitCount: transactions.filter((t) => t.type === 'debit').length,
            creditCount: transactions.filter((t) => t.type === 'credit').length
        }
    }
}

const extractShortSummary = (text: string) => {
    // Name appears AFTER "CUSTOMER STATEMENT"
    const nameMatch = text.match(
        /CUSTOMER STATEMENT\s+(.*?)\s+(?:Trans\.|Print)/i
    )
    const accNumMatch = text.match(/Account\s*No(?:\s*[:.])?\s*(\d+)/i)

    // Date Format: "01-Dec-2025"
    const periodMatch = text.match(
        /Statement Period\s*:\s*(\d{2}-[A-Z][a-z]{2}-\d{4})\s+to\s+(\d{2}-[A-Z][a-z]{2}-\d{4})/i
    )

    // Helper for "Total Debit 253,604.27" (Space separator)
    const parseVal = (regex: RegExp) => {
        const match = text.match(regex)
        return match ? parseFloat(match[1].replace(/[, ]/g, '')) : 0.0
    }

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        },
        openingBalance: parseVal(/Opening Balance\s+([\d,]+\.\d{2})/i),
        closingBalance: parseVal(/Closing Balance\s+([\d,]+\.\d{2})/i),
        totalDebits: parseVal(/Total Debit\s+([\d,]+\.\d{2})/i),
        totalCredits: parseVal(/Total Credit\s+([\d,]+\.\d{2})/i)
    }
}

const extractLongSummary = (text: string) => {
    // 1. Account Name
    // Matches Name at the very top (e.g. AKULASAH TOMBARA GODSWILL)
    const nameMatch = text.match(/^([A-Z\s]+?)\s+Customer Statement/m)
    const accNumMatch = text.match(/Account\s*No(?:\s*[:.])?\s*(\d+)/i)

    // 2. Period Extraction (UPDATED)
    // Matches: "December 1, 2025   December 26, 2025"
    // Explanation:
    // Group 1: First Date
    // [\s-–]+: Separator (one or more spaces, hyphens, or en-dashes)
    // Group 2: Second Date
    const periodMatch = text.match(
        /Period\s*:\s*([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})[\s-–]+([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/i
    )

    // Helper for "Total Debit: 4,385..." (Colon separator)
    const parseVal = (regex: RegExp) => {
        const match = text.match(regex)
        return match ? parseFloat(match[1].replace(/[, ]/g, '')) : 0.0
    }

    return {
        accountHolder: nameMatch ? nameMatch[1].trim() : 'Unknown',
        accountNumber: accNumMatch ? accNumMatch[1] : 'Unknown',
        period: {
            start: periodMatch ? new Date(periodMatch[1]) : new Date(),
            end: periodMatch ? new Date(periodMatch[2]) : new Date()
        },
        openingBalance: parseVal(/Opening Balance\s*[:\s]*([\d,]+\.\d{2})/i),
        closingBalance: parseVal(/Closing Balance\s*[:\s]*([\d,]+\.\d{2})/i),
        totalDebits: parseVal(/Total Debit\s*[:\s]*([\d,]+\.\d{2})/i),
        totalCredits: parseVal(/Total Credit\s*[:\s]*([\d,]+\.\d{2})/i)
    }
}

const extractShortTransactions = (
    text: string,
    initialBalance: number
): Transaction[] => {
    const transactions: Transaction[] = []
    let previousBalance = initialBalance

    // Structure: Date | Date | Ref | Amount | Balance
    const rowRegex =
        /(\d{2}-[A-Z][a-z]{2}-\d{4})\s+(\d{2}-[A-Z][a-z]{2}-\d{4})\s+(.*?)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g

    const matches = Array.from(text.matchAll(rowRegex))

    for (const match of matches) {
        try {
            const dateStr = match[1]
            const description = match[3].trim()
            const val1 = parseFloat(match[4].replace(/,/g, '')) // Amount
            const val2 = parseFloat(match[5].replace(/,/g, '')) // Running Balance

            let type: TransactionType = 'debit'

            if (val2 > previousBalance + 0.01) {
                type = 'credit'
            }

            previousBalance = val2

            transactions.push({
                date: new Date(dateStr),
                description,
                amount: val1,
                type,
                balance: val2,
                category: categorizeTransaction(description, type),
                reference: 'N/A'
            })
        } catch (e) {
            console.error(e)
        }
    }
    return transactions
}

const extractLongTransactions = (
    text: string,
    initialBalance: number
): Transaction[] => {
    const transactions: Transaction[] = []

    // 1. CLEANUP
    // Remove quotes
    let cleanText = text.replace(/"/g, ' ')
    // Fix broken newlines in dates (e.g. "01Dec \n 2025")
    cleanText = cleanText.replace(
        /(\d{2}[-\s]?[A-Za-z]{3})[\r\n\s]+(\d{4})/g,
        '$1 $2'
    )

    // 2. DEFINE ANCHOR
    // UPDATED REGEX: \d{2} (2 digits) -> [-\s]? (optional hyphen/space) -> [A-Za-z]{3} (Month) -> [-\s]? -> \d{4}
    // This matches "01Dec 2025" AND "01-Dec-2025"
    const dateAnchorRegex = /(\d{2}[-\s]?[A-Za-z]{3}[-\s]?\d{4})/g

    const matches = Array.from(cleanText.matchAll(dateAnchorRegex))

    let previousBalance = initialBalance

    for (let i = 0; i < matches.length; i++) {
        try {
            const currentMatch = matches[i]
            const nextMatch = matches[i + 1]
            const startIndex = currentMatch.index!
            const endIndex = nextMatch ? nextMatch.index! : cleanText.length

            const block = cleanText.slice(startIndex, endIndex)
            const dateStr = currentMatch[0]

            // 3. PARSE DATE (Helper to handle "01Dec 2025")
            // Remove non-alphanumeric chars to get "01Dec2025" which is easily parsed
            const rawDate = dateStr.replace(/[^0-9A-Za-z]/g, '')
            const dateParts = rawDate.match(/^(\d{2})([A-Za-z]{3})(\d{4})$/)
            let validDate = new Date()
            if (dateParts) {
                validDate = new Date(
                    `${dateParts[1]}-${dateParts[2]}-${dateParts[3]}`
                )
            }

            // 4. EXTRACT NUMBERS
            const moneyMatches = Array.from(
                block.matchAll(/([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})/g)
            )

            if (moneyMatches.length < 2) continue

            const balanceVal = parseFloat(
                moneyMatches[moneyMatches.length - 1][1].replace(/,/g, '')
            )
            const amountVal = parseFloat(
                moneyMatches[moneyMatches.length - 2][1].replace(/,/g, '')
            )

            // 5. MATH CHECK
            let type: TransactionType = 'debit'
            if (balanceVal > previousBalance + 0.01) type = 'credit'
            else if (balanceVal < previousBalance - 0.01) type = 'debit'

            // 6. CLEAN DESCRIPTION
            const description = block
                .replace(dateStr, '')
                .replace(moneyMatches[moneyMatches.length - 1][0], '')
                .replace(moneyMatches[moneyMatches.length - 2][0], '')
                // Remove Value Date if present (fuzzy match)
                .replace(/\d{2}[-\s]?[A-Za-z]{3}[-\s]?\d{4}/g, '')
                .replace(/\s+/g, ' ')
                .trim()

            previousBalance = balanceVal

            transactions.push({
                date: validDate,
                description: description || 'GTBank Transaction',
                amount: amountVal,
                type,
                balance: balanceVal,
                category: categorizeTransaction(description, type),
                reference: 'N/A'
            })
        } catch (e) {
            console.error(e)
        }
    }

    return transactions
}
