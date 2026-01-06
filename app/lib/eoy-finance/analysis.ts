/**
 * AI Analysis Module
 * Uses Google Gemini to analyze bank statement data and generate insights
 */

import { generateText } from 'ai'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import type {
    BankStatement,
    SpendingAnalysis,
    Transaction,
    AnalysisInsight,
    Verdict,
    VerdictType,
    TopRecipient,
    TopCategory,
    MonthlySpend,
    TransactionCategory
} from '~/types/eoy-finance'

/**
 * Analyzes a bank statement using AI and returns spending insights
 */
export async function analyzeStatement(
    statement: BankStatement
): Promise<SpendingAnalysis> {
    // First compute basic statistics
    const stats = computeStatistics(statement)

    // Generate AI-powered insights and verdict
    const aiInsights = await generateAIInsights(statement, stats)

    return {
        ...stats,
        insights: aiInsights.insights,
        verdict: aiInsights.verdict
    }
}

/**
 * Computes basic statistics from the bank statement
 */
function computeStatistics(
    statement: BankStatement
): Omit<SpendingAnalysis, 'insights' | 'verdict'> {
    const transactions = statement.transactions
    const debits = transactions.filter((t) => t.type === 'debit')
    const credits = transactions.filter((t) => t.type === 'credit')

    // IMPORTANT: Filter out internal savings movements for spending calculations
    // These are Kuda's internal pocket transfers (save - credit, spend and save, etc.)
    // that don't represent actual spending
    const actualSpendingDebits = debits.filter(
        (t) => t.category !== 'savings_internal'
    )

    // Total spent and received - use statement totals if available (they're more accurate)
    const totalSpent = statement.totalDebits ?? actualSpendingDebits.reduce((sum, t) => sum + t.amount, 0)
    const totalReceived = statement.totalCredits ?? credits.reduce((sum, t) => sum + t.amount, 0)

    // Top recipients - only from actual spending
    const topRecipients = computeTopRecipients(actualSpendingDebits)

    // Top categories - only from actual spending
    const topCategories = computeTopCategories(actualSpendingDebits, totalSpent)

    // Monthly breakdown - only from actual spending
    const monthlyBreakdown = computeMonthlyBreakdown(actualSpendingDebits)

    // Busiest and cheapest months
    const sortedMonths = [...monthlyBreakdown].sort(
        (a, b) => b.amount - a.amount
    )
    const busiestMonth = sortedMonths[0] || {
        month: 'N/A',
        amount: 0,
        transactionCount: 0
    }
    const cheapestMonth = sortedMonths[sortedMonths.length - 1] || busiestMonth

    // Busiest day
    const busiestDay = computeBusiestDay(transactions)

    // Night spending (11 PM - 4 AM) - only actual spending
    const nightSpending = computeNightSpending(actualSpendingDebits, totalSpent)

    // Bank charges - from actual debits (these are real charges)
    const bankCharges = actualSpendingDebits
        .filter((t) => t.category === 'bank_charges')
        .reduce((sum, t) => sum + t.amount, 0)

    // Savings - this includes both external savings (Cowrywise etc.) and internal
    // For tracking purposes, we show all savings movements
    const savingsAmount = debits
        .filter((t) => t.category === 'savings' || t.category === 'savings_internal')
        .reduce((sum, t) => sum + t.amount, 0)

    return {
        totalSpent,
        totalReceived,
        netFlow: totalReceived - totalSpent,
        transactionCount: transactions.length,
        topRecipients,
        topCategories,
        monthlyBreakdown,
        busiestMonth,
        cheapestMonth,
        busiestDay,
        nightSpending,
        bankCharges,
        savingsAmount
    }
}

function computeTopRecipients(debits: Transaction[]): TopRecipient[] {
    const recipientMap = new Map<string, { amount: number; count: number }>()

    for (const t of debits) {
        const name = t.recipient || extractNameFromDescription(t.description)
        if (name && name !== 'Unknown') {
            const existing = recipientMap.get(name) || { amount: 0, count: 0 }
            recipientMap.set(name, {
                amount: existing.amount + t.amount,
                count: existing.count + 1
            })
        }
    }

    return Array.from(recipientMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
}

function extractNameFromDescription(description: string): string {
    // Try to extract a name from transfer descriptions
    const patterns = [
        /to\s+([A-Za-z]+\s+[A-Za-z]+)/i,
        /([A-Z][a-z]+\s+[A-Z][a-z]+)/
    ]

    for (const pattern of patterns) {
        const match = description.match(pattern)
        if (match && match[1]) {
            return match[1]
        }
    }

    return 'Unknown'
}

function computeTopCategories(
    debits: Transaction[],
    totalSpent: number
): TopCategory[] {
    const categoryMap = new Map<TransactionCategory, number>()

    for (const t of debits) {
        const category = t.category || 'other'
        const existing = categoryMap.get(category) || 0
        categoryMap.set(category, existing + t.amount)
    }

    return Array.from(categoryMap.entries())
        .map(([category, amount]) => ({
            category,
            amount,
            percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
}

function computeMonthlyBreakdown(debits: Transaction[]): MonthlySpend[] {
    const monthMap = new Map<string, { amount: number; count: number }>()

    const monthNames = [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December'
    ]

    for (const t of debits) {
        const month = monthNames[t.date.getMonth()]
        const existing = monthMap.get(month) || { amount: 0, count: 0 }
        monthMap.set(month, {
            amount: existing.amount + t.amount,
            count: existing.count + 1
        })
    }

    return Array.from(monthMap.entries()).map(([month, data]) => ({
        month,
        amount: data.amount,
        transactionCount: data.count
    }))
}

function computeBusiestDay(transactions: Transaction[]): {
    date: Date
    transactionCount: number
    totalAmount: number
} {
    const dayMap = new Map<
        string,
        { date: Date; count: number; amount: number }
    >()

    for (const t of transactions) {
        const key = t.date.toISOString().split('T')[0]
        const existing = dayMap.get(key) || {
            date: t.date,
            count: 0,
            amount: 0
        }
        dayMap.set(key, {
            date: t.date,
            count: existing.count + 1,
            amount: existing.amount + t.amount
        })
    }

    const entries = Array.from(dayMap.values())
    const busiest = entries.sort((a, b) => b.count - a.count)[0]

    return busiest
        ? {
              date: busiest.date,
              transactionCount: busiest.count,
              totalAmount: busiest.amount
          }
        : {
              date: new Date(),
              transactionCount: 0,
              totalAmount: 0
          }
}

function computeNightSpending(
    debits: Transaction[],
    totalSpent: number
): {
    amount: number
    percentage: number
    transactionCount: number
} {
    // Note: Most bank statements don't include time, so this is an approximation
    // based on transaction descriptions mentioning late-night venues
    const nightKeywords = ['club', 'bar', 'lounge', 'night', 'midnight', 'late']

    const nightTransactions = debits.filter((t) =>
        nightKeywords.some((keyword) =>
            t.description.toLowerCase().includes(keyword)
        )
    )

    const amount = nightTransactions.reduce((sum, t) => sum + t.amount, 0)

    return {
        amount,
        percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        transactionCount: nightTransactions.length
    }
}

/**
 * Custom fetch that routes Gemini API calls through our server proxy
 * This keeps the API key secure on the server side
 */
const createProxiedFetch = () => {
    return async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const urlString = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url

        // Check if this is a Gemini API call
        if (urlString.includes('generativelanguage.googleapis.com')) {
            // Extract model from URL (e.g., models/gemini-3-flash-preview:generateContent)
            const modelMatch = urlString.match(/models\/([^:?]+)/)
            const model = modelMatch ? modelMatch[1] : 'gemini-3-flash-preview'

            // Parse the request body
            const body = init?.body ? JSON.parse(init.body as string) : {}

            // Send to our server proxy instead
            const proxyResponse = await fetch(`/api/eoy-finance-ai?model=${encodeURIComponent(model)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            })

            return proxyResponse
        }

        // For non-Gemini calls, use normal fetch
        return fetch(url, init)
    }
}

/**
 * Generates AI-powered insights using Gemini
 */
async function generateAIInsights(
    statement: BankStatement,
    stats: Omit<SpendingAnalysis, 'insights' | 'verdict'>
): Promise<{ insights: AnalysisInsight[]; verdict: Verdict }> {
    try {
        const prompt = buildAnalysisPrompt(statement, stats)

        // Use custom fetch that routes through our server proxy
        // API key is handled server-side, so we use a dummy key here
        const google = createGoogleGenerativeAI({
            apiKey: 'PROXIED', // Dummy key - actual key is on the server
            fetch: createProxiedFetch()
        })

        const { text } = await generateText({
            model: google('gemini-3-flash-preview'),
            prompt
            // maxTokens: 2000
        })

        return parseAIResponse(text, statement, stats)
    } catch (error) {
        console.error('AI generation failed:', error)
        return generateDefaultInsights(statement, stats)
    }
}

function buildAnalysisPrompt(
    statement: BankStatement,
    stats: Omit<SpendingAnalysis, 'insights' | 'verdict'>
): string {
    const formatMoney = (amount: number) =>
        `₦${amount.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`

    return `You are a witty financial analyst creating a "Finance Wrapped" experience (like Spotify Wrapped but for spending).

Analyze this Nigerian bank statement and generate personalized, humorous roasts and insights.

ACCOUNT HOLDER: ${statement.accountHolder}
PERIOD: ${statement.period?.start?.toLocaleDateString()} - ${statement.period?.end?.toLocaleDateString()}

### KEY  CONSIDERATIONS
1. For OPAY: OWealth Withdrawal or Wealth Withdrawal or OWealth  isnt a recepient, note transfers to other receipient should be used as top recepient and OWealth Withdrawal shouldn't as it is an auto save feature on OPAY
2. Dates should be of format 24th Jan 2025 - READABLE
3. Hints should not be vague and should not include ordinary date use real words as hints if you need to add hints
4. Title should be catchy and short
5. OWealth Withdrawal or Wealth Withdrawal or OWealth  should be ignored as top receipient
6. OWealth Withdrawal or Wealth Withdrawal or OWealth  should be ignored as part of title, hint, summary or description
7. Avoid mentioning "bank statement" in the insights
8. Avoid generic terms like "Account Name" or "Other" as top recipients - find real names or descriptions
9. Avoid repetitive insights - each insight must be unique
10. Avoid using other commercial banks name in the insights for title, summary, hint or description.
11. Use Nigerian slang and humor
12. Be personal and specific to the user's data
13. Use the statistics below to inform your insights
14. Be concise - adhere to character limits for each field
15. Ensure the JSON structure is strictly followed
16. Use Nigerian Naira format for all monetary values
17. Focus on spending behavior, not just amounts
18. Be playful but not mean-spirited

KEY STATS:
- Total Spent: ${formatMoney(stats.totalSpent)}
- Total Received: ${formatMoney(stats.totalReceived)}
- Net Flow: ${formatMoney(stats.netFlow)}
- Transaction Count: ${stats.transactionCount}

TOP SPENDING CATEGORIES:
${stats.topCategories
    .map(
        (c) =>
            `- ${c.category}: ${formatMoney(c.amount)} (${c.percentage.toFixed(
                1
            )}%)`
    )
    .join('\n')}

TOP RECIPIENTS:
${stats.topRecipients
    .map((r) => `- ${r.name}: ${formatMoney(r.amount)} (${r.count} times)`)
    .join('\n')}

BUSIEST MONTH: ${stats.busiestMonth.month} - ${formatMoney(
        stats.busiestMonth.amount
    )}
CHEAPEST MONTH: ${stats.cheapestMonth.month} - ${formatMoney(
        stats.cheapestMonth.amount
    )}
BUSIEST DAY: ${stats.busiestDay.date.toLocaleDateString()} - ${
        stats.busiestDay.transactionCount
    } transactions
BANK CHARGES: ${formatMoney(stats.bankCharges)}
SAVINGS: ${formatMoney(stats.savingsAmount)}

Generate a JSON response with this EXACT structure:
{
  "insights": [
    {
      "title": "Short catchy title  NOT MORE THAN 42 CHARACTERS OR 60 CHARACTERS IF HINT IS NOT GENERATED",
      "hint": "Optional title hint text e.g "Relationship Status: Married to Ayomide." where 'Relationship Status' is the title while 'Married to Ayomide' is the hint so only 'Married to ayomide would be generated here. Highlighting top receipient or most visisted places. This would be used like an highlighted part of the title so it should be a part of the title if generated. ##NOT MORE THAN 15 CHARACTERS **HINT ARE NOT ALWAYS NECESSARY FOR MANY INSIGHTS**",
      "summary": "Key statistic or finding related to the title NOT MORE THAN 100 CHARACTERS",
      "description": "Witty, personalized roast (2-3 sentences, Nigerian humor) related to the title NOT MORE THAN 150 CHARACTERS"
    }
  ],
  "verdict": {
    "type": "one of: philanthropist, weekend_millionaire, soft_life, payment_gateway, foodie, night_owl, saver, gambler, subscription_king",
    "title": "one of: The Philanthropist | The Weekend Millionaire | The Soft Life Ambassador | The Payment Gateway | Minister Of Stomach Affairs | The Night Owl | The Wise One | The Risk Taker | The Subscription King", 
    "summary": "Key statistic or finding why the verdict applies to them  NOT MORE THAN 70 CHARACTERS",
    "description": "Brief explanation on why this verdict fits them  NOT MORE THAN 150 CHARACTERS AND DIFFERENT FROM SUMMARY THOUGH SIMILAR IN SENSE",
    "topSuspect": "What they spend on most NIgerian Style e.g \"Urgent 2k’s\"  NOT MORE THAN 12 CHARACTERS",
    "toxicTrait": "Their biggest financial flaw e.g \"Doesn't Say No\"  NOT MORE THAN 12 CHARACTERS"
  }
}

Generate exactly 9 insights covering:
    1. Overall spending summary
    2. Top recipient relationship roast ensure Generics like Account Name,Other, isnt used find something in place.
    3. Small purchases adding up like food/drinks treat
    4. Bank charges roast
    5. Night/late spending total amount spent between 11 PM - 4 AM
    6. Busiest month roast
    7. Cheapest month observation broke stage
    8. Busiest day chaos 
    9. Overall financial decision made a short-ended remarks on probably a good decision like saving. 

Be funny, use Nigerian slang where appropriate, and make it personal. Keep it roast-like but not mean.
`
}

function parseAIResponse(
    text: string,
    statement: BankStatement,
    stats: Omit<SpendingAnalysis, 'insights' | 'verdict'>
): { insights: AnalysisInsight[]; verdict: Verdict } {
    try {
        // Extract JSON from the response
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (!jsonMatch) {
            throw new Error('No JSON found in response')
        }

        const data = JSON.parse(jsonMatch[0])

        // Transform insights
        const insights: AnalysisInsight[] = data.insights.map(
            (insight: any, index: number) => ({
                id: `step-${index + 1}`,
                title: insight.title,
                hint: insight.hint || undefined,
                summary: insight.summary,
                description: insight.description,
                image: getImageForInsight(index),
                ...generateInsightStyling(index)
            })
        )

        // Transform verdict
        const verdict = transformVerdict(data.verdict)

        return { insights, verdict }
    } catch (error) {
        console.error('Failed to parse AI response:', error)
        return generateDefaultInsights(statement, stats)
    }
}

function getImageForInsight(index: number): string {
    const images = [
        'wallet.png',
        'married.png',
        'wallet.png',
        'send-cash.png',
        'night.png',
        'spender.png',
        'sapa.png',
        'skrrr.png',
        'decision.png'
    ]
    return images[index] || 'wallet.png'
}


const generateInsightStyling = (index: number) => {
    const styles = [
        { bgColor: '#8AA9F9', ringColor: '#8AA9F9', fillColor: '#8AA9F9' },
        { bgColor: '#FD272E', ringColor: '#FF8080', fillColor: '#FF0000' },
        { bgColor: '#601DED', ringColor: '#601DED', fillColor: '#601DED' },
        { bgColor: '#FF7A00', ringColor: '#D46600', fillColor: '#D46600' },
        { bgColor: '#000008', ringColor: '#8AA9F9', fillColor: '#C4D1FC' },
        { bgColor: '#43E93F', ringColor: '#5FAD56', fillColor: '#5FAD56' },
        { bgColor: '#FF784F', ringColor: '#FF784F', fillColor: '#FF784F' },
        { bgColor: '#FF7A00', ringColor: '#FF7A00', fillColor: '#FF7A00' },
        { bgColor: '#F993E9', ringColor: '#F63BDF', fillColor: '#F63BDF' },
        { bgColor: '#FFFE51', ringColor: '#FFFE51', fillColor: '#FFFE51' },
        { bgColor: '#EFE8FD', ringColor: '#EFE8FD', fillColor: '#EFE8FD' }
    ]
    return styles[index] || styles[2]
}


function transformVerdict(verdictData: any): Verdict {
    const verdictType = (verdictData.type as VerdictType) || 'philanthropist'
    const styling = getVerdictStyling(verdictType)

    return {
        type: verdictType,
        title: verdictData.title || 'The Philanthropist',
        description:
            verdictData.description || 'You transfer money to everyone.',
        summary:
            verdictData.summary ||
            'Because you transfer money to everyone.',
        image: styling.image,
        bgColor: styling.bgColor,
        textColor: styling.textColor,
        tags: [
            {
                title: verdictData.topSuspect || 'Transfers',
                text: 'Top Suspect'
            },
            {
                title: verdictData.toxicTrait || 'Cannot Say No',
                text: 'Toxic Trait'
            }
        ]
    }
}

function getVerdictStyling(type: VerdictType): {
    bgColor: string
    textColor: string
    image: string
} {
    const styles: Record<
        VerdictType,
        { bgColor: string; textColor: string; image: string }
    > = {
        philanthropist: {
            bgColor: '#EB5594',
            textColor: '#FFFFFF',
            image: 'angel.png'
        },
        weekend_millionaire: {
            bgColor: '#241E20',
            textColor: '#706065',
            image: 'spender.png'
        },
        soft_life: {
            bgColor: '#BBBFC2',
            textColor: '#241E20',
            image: 'soft-life.png'
        },
        payment_gateway: {
            bgColor: '#FFFE51',
            textColor: '#241E20',
            image: 'payment.png'
        },
        foodie: {
            bgColor: '#FFFFFF',
            textColor: '#241E20',
            image: 'foodie.png'
        },
        night_owl: {
            bgColor: '#32DA2C',
            textColor: '#FFFFFF',
            image: 'partey.png'
        },
        saver: {
            bgColor: '#4CAF50',
            textColor: '#FFFFFF',
            image: 'decision.png'
        },
        gambler: {
            bgColor: '#FF5722',
            textColor: '#FFFFFF',
            image: 'skrrr.png'
        },
        subscription_king: {
            bgColor: '#9C27B0',
            textColor: '#FFFFFF',
            image: 'wallet.png'
        }
    }

    return styles[type] || styles.philanthropist
}

/**
 * Fallback insights when AI is unavailable
 */
function generateDefaultInsights(
    statement: BankStatement,
    stats: Omit<SpendingAnalysis, 'insights' | 'verdict'>
): { insights: AnalysisInsight[]; verdict: Verdict } {
    const formatMoney = (amount: number) =>
        `₦${amount.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`

    const insights: AnalysisInsight[] = [
        {
            id: 'step-1',
            title: 'We looked at your bank statement and honestly?',
            hint: 'We need to talk.',
            summary: `You spent ${formatMoney(stats.totalSpent)} this year.`,
            description: `That's a lot of money moving around. You received ${formatMoney(
                stats.totalReceived
            )} and spent ${formatMoney(
                stats.totalSpent
            )}. The math is not mathing.`,
            image: 'wallet.png',
            ...generateInsightStyling(0)
        },
        {
            id: 'step-2',
            title: 'Your Top Recipient',
            hint: stats.topRecipients[0]?.name || 'Someone special',
            summary: `You sent money to ${
                stats.topRecipients[0]?.name || 'someone'
            } ${stats.topRecipients[0]?.count || 0} times.`,
            description:
                'At this point, are you their employer? Their sponsor? We have questions.',
            image: 'married.png',
                ...generateInsightStyling(1)
        },
        {
            id: 'step-3',
            title: '"It\'s not that expensive, it\'s fine."',
            summary: `Your ${
                stats.topCategories[0]?.category || 'spending'
            } added up to ${formatMoney(stats.topCategories[0]?.amount || 0)}.`,
            description:
                'Those "little treats" are adding up to big treats. Your wallet is crying.',
            image: 'wallet.png',
                ...generateInsightStyling(2)
        },
        {
            id: 'step-4',
            title: 'When You Press Send, They Press Collect',
            summary: `Bank charges ate ${formatMoney(
                stats.bankCharges
            )} this year.`,
            description:
                'You effectively bought your bank manager a new phone. Congratulations on your donation.',
            image: 'send-cash.png',
                ...generateInsightStyling(3)
        },
        {
            id: 'step-5',
            title: 'What happened after 11 p.m?',
            summary: `You spent ${
              formatMoney(stats.nightSpending.amount)
            } betweeen 11 PM and 4 AM.`,
            description:
                'Party after partey? Your bank dey feel am too.',
            image: 'night.png',
                ...generateInsightStyling(4)
        },
        {
            id: 'step-6',
            title: 'Month of Maximum Spending',
            summary: `${
                stats.busiestMonth.month
            } was your most expensive month at ${formatMoney(
                stats.busiestMonth.amount
            )}.`,
            description:
                'Were you feeling generous or just reckless? Your bank account wants to know.',
            image: 'spender.png',
                ...generateInsightStyling(5)
        },
        {
            id: 'step-7',
            title: 'The Disciplined Month',
            summary: `${
                stats.cheapestMonth.month
            } was your cheapest month at ${formatMoney(
                stats.cheapestMonth.amount
            )}.`,
            description:
                'Was it discipline or were you just broke? Either way, we respect it.',
            image: 'sapa.png',
                ...generateInsightStyling(6)
        },
        {
            id: 'step-8',
            title: 'Your Busiest Day',
            summary: `${stats.busiestDay.date.toLocaleDateString()} had ${
                stats.busiestDay.transactionCount
            } transactions.`,
            description:
                'Your fingers must have been tired from all that tapping. Your bank thought your card was stolen.',
            image: 'skrrr.png',
                ...generateInsightStyling(7)
        },
        {
            id: 'step-9',
            title:
                stats.savingsAmount > 0
                    ? 'Wait... a good decision?'
                    : 'About those savings...',
            summary:
                stats.savingsAmount > 0
                    ? `You saved ${formatMoney(stats.savingsAmount)} this year.`
                    : 'We looked for savings. We found dust.',
            description:
                stats.savingsAmount > 0
                    ? "We're legitimately proud. Are you planning to Japa or just hiding money from yourself?"
                    : 'Maybe next year? We believe in you. Kind of.',
            image: 'decision.png',
                ...generateInsightStyling(8)
        }
    ]


    // Determine verdict based on spending patterns
    const verdictType = determineVerdictType(stats)
    const verdictStyling = getVerdictStyling(verdictType)

    const verdict: Verdict = {
        type: verdictType,
        title: getVerdictTitle(verdictType),
        description: getVerdictDescription(verdictType),
        summary: getVerdictDescription(verdictType),
        image: verdictStyling.image,
        bgColor: verdictStyling.bgColor,
        textColor: verdictStyling.textColor,
        tags: [
            {
                title: stats.topCategories[0]?.category || 'Spending',
                text: 'Top Suspect'
            },
            { title: 'Everything is urgent', text: 'Toxic Trait' }
        ]
    }

    return { insights, verdict }
}

function determineVerdictType(
    stats: Omit<SpendingAnalysis, 'insights' | 'verdict'>
): VerdictType {
    // Check top category to determine verdict
    const topCategory = stats.topCategories[0]?.category

    if (topCategory === 'transfers_out' && stats.topRecipients.length > 3) {
        return 'philanthropist'
    }

    if (topCategory === 'food_delivery') {
        return 'foodie'
    }

    if (topCategory === 'betting') {
        return 'gambler'
    }

    if (topCategory === 'entertainment' || topCategory === 'subscriptions') {
        return 'subscription_king'
    }

    if (stats.savingsAmount > stats.totalSpent * 0.1) {
        return 'saver'
    }

    if (stats.nightSpending.percentage > 20) {
        return 'night_owl'
    }

    if (stats.busiestMonth.amount > stats.totalSpent * 0.3) {
        return 'weekend_millionaire'
    }

    return 'soft_life'
}

function getVerdictTitle(type: VerdictType): string {
    const titles: Record<VerdictType, string> = {
        philanthropist: 'THE PHILANTHROPIST',
        weekend_millionaire: 'THE WEEKEND MILLIONAIRE',
        soft_life: 'THE SOFT LIFE AMBASSADOR',
        payment_gateway: 'THE PAYMENT GATEWAY',
        foodie: 'MINISTER OF STOMACH AFFAIRS',
        night_owl: 'THE NIGHT OWL',
        saver: 'THE WISE ONE',
        gambler: 'THE RISK TAKER',
        subscription_king: 'THE SUBSCRIPTION KING'
    }
    return titles[type]
}

function getVerdictDescription(type: VerdictType): string {
    const descriptions: Record<VerdictType, string> = {
        philanthropist:
            'You transfer money to everyone. Your love language is credit alerts.',
        weekend_millionaire:
            'Broke on Monday, balling on Friday. The cycle continues.',
        soft_life: 'You enjoy, therefore you are. Future savings is a myth.',
        payment_gateway:
            'Here for a good time, not a long time. Zero balance is your vibe.',
        foodie: 'Future savings? When there is shawarma to be eaten.',
        night_owl: 'What happens after 11 PM stays in your bank statement.',
        saver: "Against all odds, you actually save money. We're impressed.",
        gambler: 'Just one more bet... said no one successfully.',
        subscription_king:
            'You subscribe to everything. Do you even use them all?'
    }
    return descriptions[type]
}
