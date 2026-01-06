import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateObject, generateText } from 'ai'
import { z } from 'zod'


// 1. Text Sanitizer: Removes weird OCR spacing/newlines that confuse the AI
const cleanText = (text: string) => {
    return text
        .replace(/\r\n/g, '\n') // Normalize newlines
        .replace(/\n{3,}/g, '\n\n') // Collapse excessive empty lines
        .slice(0, 30000) // Safety trim to avoid hitting hard limits
}

const parseDocumentWithGemini = async (file: File, generatedText: string) => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string
    if (!apiKey) {
        console.warn('No Google AI API key found, using default insights')
        return null
    }


    try {
        const cleanedText = cleanText(generatedText)
        const prompt = parserPrompt(cleanedText)
        const schema = getStatementSchema()

        const google = createGoogleGenerativeAI({
            apiKey
        })

        const { text } = await generateText({
            model: google('gemini-3-flash-preview'),
            prompt
            // maxTokens: 20000 // Large buffer for bank statements
        })
         console.log(text)

        const cleanJson = text
            .replace(/```json/g, '')
            .replace(/```/g, '')
            .trim()
    } catch (error) {
        console.error('AI generation failed:', error)
        throw error // Re-throw so your UI knows it failed
    }
}

const parserPrompt = (text: string) => {
    return `
    You are a bank statement parser. Your job is to convert raw text into a strict JSON object.

    CRITICAL INSTRUCTION:
    You must generate a SINGLE JSON OBJECT that matches the schema exactly.
    The root object MUST start with the "bank" and "statement" keys.
    Do NOT return a list of transactions directly.
    Do NOT return markdown formatting (no \`\`\`json blocks).

    DATA EXTRACTION RULES:
    1. **Dates:** Convert all dates to ISO 8601 format (YYYY-MM-DDTHH:mm:ssZ).
    2. **Amounts:** Ensure all amounts are numbers (e.g., 5000.00), removing currency symbols (₦) and commas.
    3. **Account Number:** Treat as a STRING to preserve leading zeros (e.g., "0123456789").
    4. **Scope:** Extract the first 20 transactions found in the text.

    INPUT TEXT:
    ${text}
    `
}

const getStatementSchema = () => {
    const transactionSchema = z.object({
        date: z.string().describe('ISO 8601 date string'),
        type: z.enum(['credit', 'debit']),
        amount: z.number().describe('Numeric amount without symbols'),
        description: z.string(),
        category: z
            .enum([
                'food_delivery',
                'transport',
                'utilities',
                'entertainment',
                'shopping',
                'transfers_out',
                'transfers_in',
                'bank_charges',
                'salary',
                'savings',
                'subscriptions',
                'airtime',
                'betting',
                'other'
            ])
            .optional(),
        balance: z.number().optional(),
        recipient: z.string().optional(),
        reference: z.string().optional()
    })

    return z.object({
        bank: z.string().describe('The name of the bank (e.g. OPay, GTBank)'),
        statement: z.object({
            accountHolder: z.string(),
            accountNumber: z.string(),
            bank: z.string(),
            period: z.object({
                start: z.string().describe('Start date'),
                end: z.string().describe('End date')
            }),
            openingBalance: z.number(),
            closingBalance: z.number(),
            totalCredits: z.number(),
            totalDebits: z.number(),
            transactions: z.array(transactionSchema)
        })
    })
}

export { parseDocumentWithGemini }
