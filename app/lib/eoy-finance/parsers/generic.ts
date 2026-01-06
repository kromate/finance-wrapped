/**
 * Generic Bank Statement Parser
 * Uses pattern matching for common Nigerian bank statement formats
 */

import { categorizeTransaction } from './kuda-old'
import type {
    Transaction,
    BankStatement,
    TransactionCategory,
    SupportedBank
} from '~/types/eoy-finance'

/**
 * Attempts to detect the bank from statement text
 */
// export function detectBank(text: string): SupportedBank {
//     const lowerText = text.toLowerCase()

//     const bankPatterns: Record<SupportedBank, string[]> = {
//         kuda: ['kuda', 'kuda.com', 'kuda mf bank'],
//         gtbank: ['gtbank', 'guaranty trust', 'gtb', 'gt bank'],
//         access: ['access bank', 'access diamond', 'accessbank'],
//         zenith: ['zenith bank', 'zenithbank'],
//         firstbank: ['first bank', 'firstbank', 'fbn'],
//         uba: ['united bank for africa', 'uba ', 'ubagroup'],
//         unknown: []
//     }

//     for (const [bank, patterns] of Object.entries(bankPatterns)) {
//         if (patterns.some((pattern) => lowerText.includes(pattern))) {
//             return bank as SupportedBank
//         }
//     }

//     return 'unknown'
// }

/**
 * Generic parser for bank statements
 * Works with common formats across Nigerian banks
 */
export function parseGenericStatement(
    text: string
    // bank: SupportedBank
): BankStatement | null {
    try {
        // Extract basic info using common patterns
        const accountHolder = extractAccountHolderGeneric(text)
        const accountNumber = extractAccountNumberGeneric(text)
        const period = extractPeriodGeneric(text)
        const { openingBalance, closingBalance, totalCredits, totalDebits } =
            extractBalancesGeneric(text)
        const transactions = extractTransactionsGeneric(text)

        return {
            accountHolder,
            accountNumber,
            bank: 'Unknown',
            period,
            openingBalance,
            closingBalance,
            totalCredits,
            totalDebits,
            transactions
        }
    } catch (error) {
        console.error('Error parsing generic statement:', error)
        return null
    }
}

function formatBankName(bank: SupportedBank): string {
    const names: Record<SupportedBank, string> = {
        opay: 'OPay',
        kuda: 'Kuda MicroFinance Bank',
        palmpay: 'PalmPay',
        moniepoint: 'Moniepoint',

        access: 'Access Bank',
        gtbank: 'GT Bank',
        zenith: 'Zenith Bank',
        uba: 'UBA',
        firstbank: 'Firstbank',

        // Other Commercial
        fidelity: 'Fidelity Bank',
        fcmb: 'FCMB',
        stanbic_ibtc: 'Stanbic IBTC',
        sterling: 'Sterling Bank',
        union: 'Union Bank',
        wema: 'Wema Bank',
        ecobank: 'Eco Bank',
        keystone: 'Keystone Bank',
        polaris: 'Polaris Bank',

        // Fallback
        unknown: 'Unknown Bank'
    }
    return names[bank]
}

function extractAccountHolderGeneric(text: string): string {
    // Common patterns for account holder names
    const patterns = [
        /account\s*name[:\s]+([A-Za-z\s]+?)(?:\n|account)/i,
        /customer\s*name[:\s]+([A-Za-z\s]+?)(?:\n|$)/i,
        /name[:\s]+([A-Z][A-Za-z]+\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)/
    ]

    for (const pattern of patterns) {
        const match = text.match(pattern)
        if (match && match[1]) {
            return match[1].trim()
        }
    }

    // Look for all-caps name near top
    const lines = text.split('\n').slice(0, 20)
    for (const line of lines) {
        if (/^[A-Z]{2,}\s+[A-Z]{2,}(\s+[A-Z]{2,})?$/.test(line.trim())) {
            return line
                .trim()
                .split(' ')
                .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
                .join(' ')
        }
    }

    return 'Account Holder'
}

function extractAccountNumberGeneric(text: string): string {
    // Nigerian bank accounts are typically 10 digits
    const match = text.match(/\b\d{10}\b/)
    if (match) {
        return `******${match[0].slice(-4)}`
    }
    return '**********'
}

function extractPeriodGeneric(text: string): { start: Date; end: Date } {
    // Common date range patterns
    const patterns = [
        /(\d{1,2}[-\/]\w{3}[-\/]\d{2,4})\s*(?:to|-|–)\s*(\d{1,2}[-\/]\w{3}[-\/]\d{2,4})/i,
        /(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})\s*(?:to|-|–)\s*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/,
        /period[:\s]*(\d{1,2}[-\/]\w{3,}[-\/]\d{2,4})\s*(?:to|-|–)\s*(\d{1,2}[-\/]\w{3,}[-\/]\d{2,4})/i
    ]

    for (const pattern of patterns) {
        const match = text.match(pattern)
        if (match) {
            return {
                start: parseDateGeneric(match[1]),
                end: parseDateGeneric(match[2])
            }
        }
    }

    const currentYear = new Date().getFullYear()
    return {
        start: new Date(currentYear, 0, 1),
        end: new Date(currentYear, 11, 31)
    }
}

function extractBalancesGeneric(text: string): {
    openingBalance: number
    closingBalance: number
    totalCredits: number
    totalDebits: number
} {
    const lowerText = text.toLowerCase()

    const extractAmount = (pattern: RegExp): number => {
        const match = lowerText.match(pattern)
        if (match) {
            return parseFloat(match[1].replace(/,/g, '')) || 0
        }
        return 0
    }

    return {
        openingBalance: extractAmount(
            /opening\s*balance[:\s]*₦?([\d,]+\.?\d*)/
        ),
        closingBalance: extractAmount(
            /closing\s*balance[:\s]*₦?([\d,]+\.?\d*)/
        ),
        totalCredits: extractAmount(
            /(?:total\s*)?(?:credit|deposit|money\s*in)[:\s]*₦?([\d,]+\.?\d*)/
        ),
        totalDebits: extractAmount(
            /(?:total\s*)?(?:debit|withdrawal|money\s*out)[:\s]*₦?([\d,]+\.?\d*)/
        )
    }
}

function extractTransactionsGeneric(text: string): Transaction[] {
    const transactions: Transaction[] = []
    const lines = text.split('\n')

    // Common date patterns in Nigerian bank statements
    const datePatterns = [
        /(\d{2}[-\/]\w{3}[-\/]\d{2,4})/,
        /(\d{2}[-\/]\d{2}[-\/]\d{2,4})/
    ]

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue

        for (const pattern of datePatterns) {
            const dateMatch = line.match(pattern)
            if (dateMatch) {
                const transaction = parseGenericTransactionLine(
                    line,
                    dateMatch[1]
                )
                if (transaction) {
                    transactions.push(transaction)
                    break
                }
            }
        }
    }

    return transactions
}

function parseGenericTransactionLine(
    line: string,
    dateStr: string
): Transaction | null {
    try {
        // Extract amounts (looking for numbers that look like money)
        const amountPattern = /₦?\s*([\d,]+\.?\d{0,2})(?:\s|$)/g
        const amounts: number[] = []
        let match

        while ((match = amountPattern.exec(line)) !== null) {
            const amount = parseFloat(match[1].replace(/,/g, ''))
            if (amount > 0) amounts.push(amount)
        }

        if (amounts.length === 0) return null

        // Determine transaction type
        const lowerLine = line.toLowerCase()
        const isCredit =
            lowerLine.includes('cr') ||
            lowerLine.includes('credit') ||
            lowerLine.includes('deposit') ||
            lowerLine.includes('inward')

        // Extract description
        let description = line
            .replace(/\d{2}[-\/]\w{3}[-\/]\d{2,4}/gi, '')
            .replace(/\d{2}[-\/]\d{2}[-\/]\d{2,4}/g, '')
            .replace(/₦[\d,]+\.?\d*/g, '')
            .replace(/[\d,]+\.\d{2}/g, '')
            .replace(/\s+/g, ' ')
            .trim()

        if (!description) description = 'Transaction'

        const category: TransactionCategory = categorizeTransaction(description)

        return {
            date: parseDateGeneric(dateStr),
            type: isCredit ? 'credit' : 'debit',
            amount: amounts[0],
            description,
            category,
            balance:
                amounts.length > 1 ? amounts[amounts.length - 1] : undefined
        }
    } catch {
        return null
    }
}

function parseDateGeneric(dateStr: string): Date {
    // Handle various date formats
    const monthNames: Record<string, number> = {
        jan: 0,
        feb: 1,
        mar: 2,
        apr: 3,
        may: 4,
        jun: 5,
        jul: 6,
        aug: 7,
        sep: 8,
        oct: 9,
        nov: 10,
        dec: 11
    }

    // DD-MMM-YYYY or DD/MMM/YYYY
    let match = dateStr.match(/(\d{1,2})[-\/](\w{3})[-\/](\d{2,4})/i)
    if (match) {
        const day = parseInt(match[1], 10)
        const month = monthNames[match[2].toLowerCase().slice(0, 3)] ?? 0
        let year = parseInt(match[3], 10)
        if (year < 100) year += year > 50 ? 1900 : 2000
        return new Date(year, month, day)
    }

    // DD/MM/YYYY or DD-MM-YYYY
    match = dateStr.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/)
    if (match) {
        const day = parseInt(match[1], 10)
        const month = parseInt(match[2], 10) - 1
        let year = parseInt(match[3], 10)
        if (year < 100) year += year > 50 ? 1900 : 2000
        return new Date(year, month, day)
    }

    return new Date()
}
