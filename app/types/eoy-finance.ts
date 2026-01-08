/**
 * EOY Finance Wrapped - Type Definitions
 * Types for bank statement parsing, AI analysis, and content generation
 */

// ============================================
// Bank Statement Types
// ============================================

export type TransactionType = 'credit' | 'debit'

export type TransactionCategory =
    | 'food_delivery'
    | 'transport'
    | 'utilities'
    | 'entertainment'
    | 'shopping'
    | 'transfers_out'
    | 'transfers_in'
    | 'bank_charges'
    | 'salary'
    | 'savings'
    | 'savings_internal' // Internal pocket movements (Kuda save, spend and save, etc.)
    | 'subscriptions'
    | 'airtime_data'
    | 'betting'
    | 'other'

export interface Transaction {
    date: Date
    type: TransactionType
    amount: number
    description: string
    category?: TransactionCategory
    balance?: number
    recipient?: string
    reference?: string
}

export interface BankStatement {
    accountHolder: string
    accountNumber?: string
    bank: string
    period: {
        start: Date | null
        end: Date | null
    }
    openingBalance: number
    closingBalance: number
    totalCredits: number
    totalDebits: number
    debitCount: number,
    creditCount: number,
    transactions: Transaction[]
}

// ============================================
// AI Analysis Types
// ============================================

export interface TopRecipient {
    name: string
    amount: number
    count: number
}

export interface TopCategory {
    category: TransactionCategory
    amount: number
    percentage: number
}

export interface MonthlySpend {
    month: string
    amount: number
    transactionCount: number
}

export interface BusiestDay {
    date: Date
    transactionCount: number
    totalAmount: number
}

export interface NightSpending {
    amount: number
    percentage: number
    transactionCount: number
}

export interface SpendingAnalysis {
    // Summary stats
    totalSpent: number
    totalReceived: number
    netFlow: number
    transactionCount: number

    // Key insights
    topRecipients: TopRecipient[]
    topCategories: TopCategory[]
    monthlyBreakdown: MonthlySpend[]

    // Specific insights for roasts
    busiestMonth: MonthlySpend
    cheapestMonth: MonthlySpend
    busiestDay: BusiestDay
    nightSpending: NightSpending
    bankCharges: number
    savingsAmount: number

    // AI-generated content
    insights: AnalysisInsight[]
    verdict: Verdict
}

// ============================================
// Content Generation Types
// ============================================

export interface AnalysisInsight {
    id: string
    title: string
    hint?: string
    summary: string
    description: string
    image: string
    bgColor: string
    fillColor: string
    ringColor: string
    textColor?: string
    isVerdict?: boolean
    isExplore?: boolean
}

export interface VerdictTag {
    title: string
    text: string
}

export interface Verdict {
    type: VerdictType
    title: string
    description: string
    summary: string
    image: string
    bgColor: string
    textColor: string
    tags: VerdictTag[]
}

export type VerdictType =
    | 'philanthropist'
    | 'weekend_millionaire'
    | 'soft_life'
    | 'payment_gateway'
    | 'foodie'
    | 'night_owl'
    | 'saver'
    | 'gambler'
    | 'subscription_king'

// ============================================
// Parser Types
// ============================================

export type SupportedBank =
    | 'kuda'
    | 'access'
    | 'gtbank'
    | 'zenith'
    | 'uba'
    | 'firstbank'
    | 'opay'
    | 'palmpay'
    | 'moniepoint'
    | 'fidelity'
    | 'fcmb'
    | 'stanbic_ibtc'
    | 'sterling'
    | 'union'
    | 'wema'
    | 'ecobank'
    | 'keystone'
    | 'polaris'
    | 'unknown'

export interface ParserResult {
    success: boolean
    bank: SupportedBank
    statement?: BankStatement
    error?: string
}

// ============================================
// Component Props Types
// ============================================

export interface AccountSummaryItem {
    label: string
    amount: number
    summary: string
    count: number
}

export interface VerdictCardProps {
    bgColor: string
    textColor: string
    title: string
    description: string
    tags: VerdictTag[]
    image: string
    cardClass?: string
}
