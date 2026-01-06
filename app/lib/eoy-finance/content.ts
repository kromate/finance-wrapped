/**
 * Content Generation Module
 * Transforms AI analysis into animated slideshow content
 */

import type {
    SpendingAnalysis,
    AnalysisInsight,
    Verdict,
    VerdictType,
    VerdictTag
} from '~/types/eoy-finance'

/**
 ** Generates analysis steps for the animated slideshow
 **/

export function generateAnalysisSteps(
    analysis: SpendingAnalysis
): AnalysisInsight[] {
    // Start with AI-generated insights
    const baseInsights = analysis.insights || []

    // Add intro step at the beginning
    // const introStep: AnalysisInsight = {
    //     id: 'intro',
    //     title: 'Your 2025 Finance Wrapped is ready...',
    //     summary: "Let's see how you did this year.",
    //     description: 'Warning: This might hurt. But you asked for it.',
    //     image: 'wallet.png',
    //     bgClass: 'bg-center h-[303px]'
    // }

    // Add verdict as final step
    const verdictStep: AnalysisInsight = {
        id: 'verdict',
        title: analysis.verdict.title,
        hint: 'The Verdict',
        summary: analysis.verdict.summary,
        description: analysis.verdict.description,
        image: analysis.verdict.image,
        textColor: getVerdictStyling(analysis.verdict.type).textColor,
        bgColor: getVerdictStyling(analysis.verdict.type).bgColor,
        ringColor: getVerdictStyling(analysis.verdict.type).bgColor,
        fillColor: getVerdictStyling(analysis.verdict.type).bgColor,
        isVerdict: true
    }

    // Add explore step
    const exploreStep: AnalysisInsight = {
        id: 'explore',
        title: 'Explore Your Data',
        summary: 'Dive deeper into your spending patterns',
        description:
            'See detailed breakdowns of your spending by category, recipient, and month.',
        image: 'decision.png',
        bgColor: '#EFE8FD',
        ringColor: '#EFE8FD',
        fillColor: '#EFE8FD',
        isExplore: true
    }

    return [...baseInsights, verdictStep, exploreStep]
}

/**
 * Generates verdict for the analysis
 */
export function generateVerdict(analysis: SpendingAnalysis): Verdict {
    return analysis.verdict
}

/**
 * Gets styling for a specific verdict type
 */
export function getVerdictStyling(type: VerdictType): {
    bgColor: string
    textColor: string
    image: string
    gradient: string
} {
    const styles: Record<
        VerdictType,
        {
            bgColor: string
            textColor: string
            image: string
            gradient: string
        }
    > = {
        philanthropist: {
            bgColor: '#EB5594',
            textColor: '#FFFFFF',
            image: 'angel.png',
            gradient: 'linear-gradient(135deg, #EB5594 0%, #E91E63 100%)'
        },
        weekend_millionaire: {
            bgColor: '#241E20',
            textColor: '#EDE6E8',
            image: 'spender.png',
            gradient: 'linear-gradient(135deg, #241E20 0%, #3D3539 100%)'
        },
        soft_life: {
            bgColor: '#BBBFC2',
            textColor: '#241E20',
            image: 'soft-life.png',
            gradient: 'linear-gradient(135deg, #BBBFC2 0%, #CFD8DC 100%)'
        },
        payment_gateway: {
            bgColor: '#FFFE51',
            textColor: '#241E20',
            image: 'payment.png',
            gradient: 'linear-gradient(135deg, #FFFE51 0%, #FFEB3B 100%)'
        },
        foodie: {
            bgColor: '#FFFFFF',
            textColor: '#241E20',
            image: 'foodie.png',
            gradient: 'linear-gradient(135deg, #FFFFFF 0%, #F5F5F5 100%)'
        },
        night_owl: {
            bgColor: '#32DA2C',
            textColor: '#FFFFFF',
            image: 'partey.png',
            gradient: 'linear-gradient(135deg, #32DA2C 0%, #4CAF50 100%)'
        },
        saver: {
            bgColor: '#4CAF50',
            textColor: '#FFFFFF',
            image: 'decision.png',
            gradient: 'linear-gradient(135deg, #4CAF50 0%, #8BC34A 100%)'
        },
        gambler: {
            bgColor: '#FF5722',
            textColor: '#FFFFFF',
            image: 'skrrr.png',
            gradient: 'linear-gradient(135deg, #FF5722 0%, #FF9800 100%)'
        },
        subscription_king: {
            bgColor: '#9C27B0',
            textColor: '#FFFFFF',
            image: 'wallet.png',
            gradient: 'linear-gradient(135deg, #9C27B0 0%, #673AB7 100%)'
        }
    }

    return styles[type] || styles.philanthropist
}

/**
 * Generates verdict cards for the initial landing page
 */
export function generateVerdictCards(analysis: SpendingAnalysis): {
    bgColor: string
    textColor: string
    title: string
    description: string
    tags: VerdictTag[]
    image: string
}[] {
    const verdict = analysis.verdict
    const styling = getVerdictStyling(verdict.type)

    // Create a set of preview cards
    return [
        {
            bgColor: styling.bgColor,
            textColor: styling.textColor,
            title: verdict.title,
            description: verdict.description,
            tags: verdict.tags,
            image: verdict.image
        },
        {
            bgColor: '#241E20',
            textColor: '#FFFFFF',
            title: 'Your Top Spend',
            description: `${
                analysis.topCategories[0]?.category || 'Unknown'
            } took ${
                analysis.topCategories[0]?.percentage?.toFixed(1) || 0
            }% of your money`,
            tags: [
                {
                    title: formatCurrency(
                        analysis.topCategories[0]?.amount || 0
                    ),
                    text: 'Amount'
                }
            ],
            image: 'spender.png'
        },
        {
            bgColor: '#32DA2C',
            textColor: '#FFFFFF',
            title: 'Transactions',
            description: `${analysis.transactionCount} transactions this year`,
            tags: [
                {
                    title: `₦${formatNumber(analysis.totalSpent)}`,
                    text: 'Total Out'
                },
                {
                    title: `₦${formatNumber(analysis.totalReceived)}`,
                    text: 'Total In'
                }
            ],
            image: 'wallet.png'
        }
    ]
}

/**
 * Generates account summary data for AnalysisCard
 */
export function generateAccountSummary(analysis: SpendingAnalysis): {
    label: string
    amount: number
    summary: string
    count: number
    type: 'currency' | 'number'
}[] {
    return [
        {
            label: 'Income',
            amount: analysis.totalReceived,
            summary: 'Credits',
            count: analysis.transactionCount,
             type: 'currency'
        },
        {
            label: 'Expenses',
            amount: analysis.totalSpent,
            summary: 'Debits',
            count: analysis.transactionCount,
             type: 'currency'
        },
        {
            label: 'Total Transactions',
            amount: analysis.netFlow,
            summary: analysis.netFlow >= 0 ? 'Positive' : 'Negative',
            count: analysis.transactionCount,
             type: 'number'
        }
        // {
        //     label: 'Bank Charges',
        //     amount: analysis.bankCharges,
        //     summary: 'Fees paid',
        //     count: analysis.transactionCount
        // }
    ]
}

/**
 * Generates verdict summary for AnalysisCard
 */
export function generateVerdictSummary(analysis: SpendingAnalysis): {
    title: string
    text: string
}[] {
    const verdict = analysis.verdict

    return [
        // /* === only the summary is needed not the verdict itself === */
        // {
        //   title: verdict.type.replace(/_/g, ' ').toUpperCase(),
        //   text: 'Your Finance Personality'
        // },
        ...verdict.tags.map((tag) => ({
            title: tag.title,
            text: tag.text
        }))
    ]
}

// Helper functions
function formatCurrency(amount: number): string {
    return `₦${amount.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`
}

function formatNumber(amount: number): string {
    if (amount >= 1000000) {
        return `${(amount / 1000000).toFixed(1)}M`
    }
    if (amount >= 1000) {
        return `${(amount / 1000).toFixed(1)}K`
    }
    return amount.toLocaleString()
}

/**
 * Gets category display name
 */
export function getCategoryDisplayName(category: string): string {
    const names: Record<string, string> = {
        food_delivery: 'Food & Delivery',
        transport: 'Transport',
        utilities: 'Utilities',
        entertainment: 'Entertainment',
        shopping: 'Shopping',
        transfers_out: 'Transfers Out',
        transfers_in: 'Transfers In',
        bank_charges: 'Bank Charges',
        salary: 'Salary',
        savings: 'Savings',
        subscriptions: 'Subscriptions',
        airtime: 'Airtime & Data',
        betting: 'Betting',
        other: 'Other'
    }
    return names[category] || category
}

/**
 * Gets category icon
 */
export function getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
        food_delivery: '🍔',
        transport: '🚗',
        utilities: '💡',
        entertainment: '🎬',
        shopping: '🛒',
        transfers_out: '📤',
        transfers_in: '📥',
        bank_charges: '🏦',
        salary: '💰',
        savings: '🐷',
        subscriptions: '📺',
        airtime: '📱',
        betting: '🎰',
        other: '📦'
    }
    return icons[category] || '📦'
}
