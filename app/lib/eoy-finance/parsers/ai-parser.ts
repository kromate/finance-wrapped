import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateObject, generateText } from 'ai'
import { z } from 'zod'
import type { BankStatement, Transaction } from '~/types/eoy-finance'

interface BankStatementResult {
    bank: string
    statement: {
        accountHolder: string
        accountNumber: string
        bank: string
        period: { start: string; end: string }
        openingBalance: number
        closingBalance: number
        totalCredits: number
        totalDebits: number
        transactionRegex: RegExp
        regexUsage: {
            date: string // Must be a valid date string
            description: string // Description text
            balance: string // The Running Balance
            reference: string
        }
    }
}

export const AIStatementParser = async (generatedText: string) => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string
    if (!apiKey) {
        console.warn('No Google AI API key found, using default insights')
    }

    try {
        const prompt = parserPrompt(generatedText)
        const google = createGoogleGenerativeAI({ apiKey })
        const { text } = await generateText({
            model: google('gemini-3-flash-preview'),
            prompt,
            maxTokens: 10000
        })

        const data = AIResponseToJSON(text)
        console.log({ data })
        const transactions = transactionGenerator(
            generatedText,
            data?.statement?.transactionRegex,
            data?.statement?.regexUsage
        )

        const statement: BankStatement = {
            accountHolder: data.statement.accountHolder,
            accountNumber: data.statement.accountNumber,
            bank: data.bank,
            period: {
                start: new Date(data.statement.period.start),
                end: new Date(data.statement.period.end)
            },
            openingBalance: data.statement.openingBalance,
            closingBalance: data.statement.closingBalance,
            totalCredits: data.statement.totalCredits,
            totalDebits: data.statement.totalDebits,
            transactions
        }

        console.log({ statement })
        return statement
    } catch (error) {
        console.error('AI generation failed:', error)
    }
}

const parserPrompt = (text: string) => {
    return `
You are a highly specialized **Universal Bank Statement Regex Generator and JSON Extractor**.

Your single objective is to analyze the provided raw OCR text and output a **single, strict JSON object** where every field in \`regexUsage\` points to a **unique capture group index (1, 2, 3...)** or \`null\` if the field is not present in the statement text.

### **PHASE 1: HEADER AND PATTERN ANALYSIS**

**CRITICAL INSTRUCTION 1: READ and ANALYZE the statement column headers FIRST.** Identify the exact names used for Date/Time, Debit, Credit, Amount, Description, and Balance (e.g., 'Trx. Time', 'Debit(N)', 'Credit(N)', 'Balance After(N)', 'Transaction Reference').

**CRITICAL INSTRUCTION 2: STUDY the transaction rows.** Look at the first 10 rows of data following the headers. Each row must begin with a date/time stamp and contain a complete transaction record.

### **PHASE 2: THE UNIQUE INDEX CONTRACT (7-Group Template)**

You must generate a single \`transactionRegex\` that is capable of extracting all seven fields, if they are present as distinct columns in the statement.

**Capture Group Structure (Template):**
Your Regex must be constructed to yield unique capture groups for all the following fields that exist. If a field is not a distinct column, it must be assigned \`null\` in \`regexUsage\`.

1.  **Transaction Date/Time** (MANDATORY)
2.  **Description** (MANDATORY)
3.  **Money In (Credit)** (OPTIONAL - e.g., 'Credit (N)')
4.  **Money Out (Debit)** (OPTIONAL - e.g., 'Debit (W)')
5.  **Amount** (OPTIONAL - If a unified 'Amount' column exists instead of separate In/Out)
6.  **Running Balance** (MANDATORY - The final balance figure)
7.  **Reference ID** (OPTIONAL - e.g., 'Transaction Reference')

### **PHASE 3: INDEX ASSIGNMENT INSTRUCTIONS**

Assign a unique capture group index (1, 2, 3, 4, 5, 6, 7...) to each field that is found to be a distinct column.

* **Rule 1 (Uniqueness):** Every assigned index must be unique.
* **Rule 2 (Missing Fields):** If a field is not a distinct, identifiable column (or if its data is embedded within another group's data, like the description), assign **null**.

---

### **STRICT JSON OUTPUT FORMAT**
Your response MUST be a single JSON object.

\`\`\`json
{
  "bank": string, 
  "statement": {
    "accountHolder": string, 
    "accountNumber": string, 
    "period": {
      "start": string, 
      "end": string  
    },
    "openingBalance": number, 
    "closingBalance": number, 
    "totalCredits": number, 
    "totalDebits": number, 
    "transactionRegex": string, 
    "regexUsage": {
      "date": number,         // Unique index (e.g., 1)
      "description": number,  // Unique index (e.g., 2)
      "balance": number,      // Unique index (e.g., 3)
      "moneyIn": number | null,      // Unique index OR null
      "moneyOut": number | null,     // Unique index OR null
      "amount": number | null,       // Unique index OR null
      "reference": number | null     // Unique index OR null
    }
  }
}
\`\`\`

---
### **INPUT RAW TEXT**
Analyze the following text sample to determine the transaction pattern:
${text.slice(0, 4000)}
`
}

function AIResponseToJSON(text: string): BankStatementResult {
    // 1. Strip Markdown code blocks (common source of errors)
    // This removes "```json" and "```" if they exist
    const cleanText = text.replace(/```json\s*/g, '').replace(/```\s*/g, '')

    // 2. Locate the JSON object strictly
    // Finds the FIRST '{' and the LAST '}' to ignore any text before/after
    const firstBrace = cleanText.indexOf('{')
    const lastBrace = cleanText.lastIndexOf('}')

    if (firstBrace === -1 || lastBrace === -1) {
        throw new Error('No JSON object found in AI response')
    }

    // 3. Extract and Parse
    const jsonString = cleanText.substring(firstBrace, lastBrace + 1)

    try {
        return JSON.parse(jsonString)
    } catch (error) {
        console.error('Failed to parse JSON:', jsonString)
        throw new Error('SyntaxError: AI returned invalid JSON')
    }
}

// interface Transaction {
//     date: Date
//     description: string
//     amount: number
//     type: 'credit' | 'debit' | 'opening'
//     balance: number
//     recipient: string
//     reference: string
// }

/**
 * Generates transactions by extracting the Balance and calculating the difference
 * between rows to determine Debit/Credit amounts.
 * * @param rawText - The full string from the PDF/OCR
 * @param regexString - The regex string returned by Gemini
 */
export function transactionGenerator(
    rawText: string,
    regexString: string | RegExp,
    regexUsage: {
        date: string // Must be a valid date string
        description: string // Description text
        balance: string // The Running Balance
        reference: string
    }
): Transaction[] {
    const transactions: Transaction[] = []

    // 1. Initialize Regex (Add 'g' flag for global search, 'm' for multiline)
    // We ensure 'i' (case insensitive) just in case
    const regex = new RegExp(regexString, 'gim')

    // Temporary storage for the raw extraction
    const rawRows: { date: Date; desc: string; bal: number; ref: string }[] = []

    let match

    // 2. FIRST PASS: Extract Data & Balance
    while ((match = regex.exec(rawText)) !== null) {
        // CAPTURE GROUP CONTRACT:
        // [1] = Date
        // [2] = Description
        // [3] = Money/Balance Block (We take the last number as Balance)
        // [4] = Reference

console.log({ txDate: match[regexUsage.date] })

        const dateStr = new Date(match[regexUsage.date])
        const descStr = match[regexUsage.description].trim()
        const moneyBlock = match[regexUsage.balance]
        const refStr = match[regexUsage.reference] ? match[regexUsage.reference].trim() : 'N/A'

        // CLEANING THE BALANCE
        // 1. Remove commas (e.g., "1,200.50" -> "1200.50")
        // 2. Split by whitespace to handle cases where Gemini captured multiple numbers
        // 3. Take the LAST element, as Balance is almost always the final column
        const moneyParts = moneyBlock.trim().replace(/,/g, '').split(/\s+/)
        const rawBalance = moneyParts[moneyParts.length - 1]

        // Handle "--" or invalid numbers safely
        const balance =
            rawBalance === '--' || isNaN(parseFloat(rawBalance))
                ? 0
                : parseFloat(rawBalance)

        rawRows.push({
            date: new Date(dateStr),
            desc: descStr,
            bal: balance,
            ref: refStr
        })
    }

    console.log({ rawRows })

    // 3. SORTING (Critical for Balance Math)
    // We need them in chronological order (Oldest -> Newest) to calculate difference.
    // Most statements come Newest First, so we might need to reverse.
    // We detect this by comparing the first and last dates.
    if (rawRows.length > 1) {
        const firstDate = rawRows[0].date.getTime()
        const lastDate = rawRows[rawRows.length - 1].date.getTime()

        // If the first item is NEWER than the last item, it's Newest-First. Reverse it.
        if (firstDate > lastDate) {
            rawRows.reverse()
        }
    }

    // 4. SECOND PASS: Calculate Amount & Type (The Loop)
    for (let i = 0; i < rawRows.length; i++) {
        const current = rawRows[i]
        const previous = rawRows[i - 1] // Will be undefined for the very first item

        let amount = 0
        let type: Transaction['type'] = 'unknown' as any

        if (previous) {
            // LOGIC: Current Balance - Previous Balance
            const diff = current.bal - previous.bal

            // Round to 2 decimals to fix floating point math (e.g. 0.0000001)
            const diffFixed = Math.round(diff * 100) / 100

            if (diffFixed > 0) {
                type = 'credit'
                amount = diffFixed
            } else if (diffFixed < 0) {
                type = 'debit'
                amount = Math.abs(diffFixed)
            } else {
                // Zero difference implies a failed transaction or informational row
                type = 'credit'
                amount = 0
            }
        } else {
            // First item: We cannot calculate difference without an Opening Balance.
            // We label it 'opening' or just assume 0.
            type = 'credit'
            amount = 0
        }

        // Recipient Heuristic: Grab text before the first pipe '|' or slash '/'
        // e.g. "Transfer to John Doe | Bank App" -> "Transfer to John Doe"
        const recipientClean = current.desc.split(/[|/]/)[0].trim()

        transactions.push({
            date: current.date,
            description: current.desc,
            amount,
            type,
            balance: current.bal,
            recipient: recipientClean,
            reference: current.ref
        })
    }

    // Optional: Reverse back if you want to display Newest First on frontend
    return transactions
}
