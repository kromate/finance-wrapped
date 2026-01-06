import { parseKudaStatement } from './kuda'
import { parseGenericStatement } from './generic'
import { parseOPayStatement } from './opay'
import { parseMoniepointStatement } from './moniepoint'
import { parseAccessStatement } from './access'
import { parseEcobankStatement } from './ecobank'
import { parseZenithStatement } from './zenith'

import { parsePalmPayStatement } from './palmpay'
import { parseGTBankStatement } from './gtbanks'
import { parseFirstBankStatement } from './firstbank'
import { parseUBAStatement } from './uba'
import { parseWemaStatement } from './wema'
import { parseFCMBStatement } from './fcmb'
import { parseSterlingStatement } from './sterling'
import type {
    ParserResult,
    BankStatement,
    SupportedBank
} from '~/types/eoy-finance'

/**
 * Extracts text from a PDF file using pdf.js
 * Note: Requires pdfjs-dist to be installed
 */
export async function extractTextFromPDF(
    file: File,
    password: string
): Promise<string> {
    // Dynamically import pdf.js to avoid SSR issues
    const pdfjsLib = await import('pdfjs-dist')

    // Use local worker to avoid CSP issues with CDN
    // The worker file is copied to public/pdf.worker.min.mjs during build
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer, password })
        .promise

    let fullText = ''

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const textContent = await page.getTextContent()
        const pageText = textContent.items
            .map((item: any) => item.str)
            .join(' ')
        fullText += pageText + '\n'
    }
    return fullText
}

/**
 * Main parser function - auto-detects bank and parses statement
 */
export async function parseBankStatement(
    file: File,
    bank: SupportedBank,
    password: string
): Promise<ParserResult> {
    try {
        const text = await extractTextFromPDF(file, password)

        if (!text || text.trim().length < 100) {
            return {
                success: false,
                bank: 'unknown',
                error: 'Could not extract text from PDF.'
            }
        }

        // 1. Define the map of functions
        const parsers: Record<
            Partial<string>,
            (text: string) => BankStatement | null
        > = {
            opay: parseOPayStatement,
            palmpay: parsePalmPayStatement,
            kuda: parseKudaStatement,
            access: parseAccessStatement,
            gtbank: parseGTBankStatement,
            zenith: parseZenithStatement,
            moniepoint: parseMoniepointStatement,
            firstbank: parseFirstBankStatement,
            uba: parseUBAStatement,
            wema: parseWemaStatement,
            fcmb: parseFCMBStatement,
            ecobank: parseEcobankStatement,
            sterling: parseSterlingStatement,

            //
            unknown: parseGenericStatement
        }

        const selectedParser = parsers[bank] || parsers.unknown

        const statement = selectedParser(text)

        // 3. Validation
        if (!statement || statement.transactions.length === 0) {
            return {
                success: false,
                bank,
                error: `Could not parse ${bank} statement format.`
            }
        }

        return {
            success: true,
            bank,
            statement
        }
    } catch (error) {
        console.error('Error parsing bank statement:', error)
        return {
            success: false,
            bank: 'unknown',
            error:
                error instanceof Error
                    ? error.message
                    : 'An unknown error occurred.'
        }
    }
}

/**
 * Parses text directly (useful for testing or when text is already extracted)
 */
// export function parseBankStatementFromText(text: string): ParserResult {
//     try {
//         const bank = detectBank(text)

//         let statement: BankStatement | null = null

//         if (isKudaStatement(text)) {
//             statement = parseKudaStatement(text)
//         } else {
//             statement = parseGenericStatement(text, bank)
//         }

//         if (!statement) {
//             return {
//                 success: false,
//                 bank,
//                 error: 'Could not parse statement text.',
//             }
//         }

//         return {
//             success: true,
//             bank,
//             statement,
//         }
//     } catch (error) {
//         return {
//             success: false,
//             bank: 'unknown',
//             error: error instanceof Error ? error.message : 'Parse error',
//         }
//     }
// }
