import type { TransactionCategory, TransactionType } from '~/types/eoy-finance'

export const categorizeTransaction = (
    desc: string,
    type: TransactionType
): TransactionCategory => {
    const lowerDesc = desc.toLowerCase()

    // IMPORTANT: Check for internal savings movements FIRST
    // These are Kuda-specific internal pocket/wallet transfers that shouldn't count as spending
    // The money stays within the same Kuda account
    const isInternalSavings =
        // Direct pattern matches for Kuda savings products
        lowerDesc.includes('save - credit') ||
        lowerDesc.includes('save -credit') ||
        lowerDesc.includes('spend and save') ||
        lowerDesc.includes('save withdrawal') ||
        lowerDesc.includes('savings withdrawal') ||
        // Kuda "As You Want" flexible savings
        lowerDesc.includes('as you want save') ||
        lowerDesc.includes('as you want') ||
        // Kuda "Spending Account" internal savings
        lowerDesc.includes('spending account save') ||
        lowerDesc.includes('spending account') ||
        // Kuda Fixed Savings / Fixed Deposit
        lowerDesc.includes('fixed savings') ||
        lowerDesc.includes('fixed deposit') ||
        // Kuda Flex wallet / Pocket movements
        lowerDesc.includes('flex wallet') ||
        lowerDesc.includes('pocket') ||
        lowerDesc.includes('wallet transfer') ||
        // Generic save patterns (money moving TO savings)
        (lowerDesc.includes('save') && lowerDesc.includes('credit')) ||
        // Description starting with "save" (but not outward transfers)
        (lowerDesc.startsWith('save') && !lowerDesc.includes('outward')) ||
        // Description ENDING with "save" (like "As You Want save", "spending account save")
        lowerDesc.endsWith(' save') ||
        // Internal credit patterns
        (lowerDesc.includes('internal') && lowerDesc.includes('transfer'))

    if (isInternalSavings) {
        return 'savings_internal'
    }

    if (type === 'credit') return 'transfers_in' // Default for credits

    if (lowerDesc.includes('airtime') || lowerDesc.includes('data'))
        return 'airtime'
    if (
        lowerDesc.includes('owealth') ||
        lowerDesc.includes('savings') ||
        lowerDesc.includes('cowrywise') ||
        lowerDesc.includes('piggyvest') ||
        lowerDesc.includes('fairmoney')
    )
        return 'savings'
    if (
        lowerDesc.includes('betting') ||
        lowerDesc.includes('sporty') ||
        lowerDesc.includes('bet9ja')
    )
        return 'betting'
    if (
        lowerDesc.includes('food') ||
        lowerDesc.includes('kitchen') ||
        lowerDesc.includes('mama') ||
        lowerDesc.includes('tasty') ||
        lowerDesc.includes('bakery')
    )
        return 'food_delivery'
    if (
        lowerDesc.includes('mtn') ||
        lowerDesc.includes('glo') ||
        lowerDesc.includes('airtel') ||
        lowerDesc.includes('9mobile')
    )
        return 'utilities'
    if (
        lowerDesc.includes('netflix') ||
        lowerDesc.includes('spotify') ||
        lowerDesc.includes('dstv')
    )
        return 'subscriptions'
    if (
        lowerDesc.includes('transfer to') ||
        lowerDesc.includes('send to') ||
        lowerDesc.includes('pos')
    )
        return 'transfers_out'
    if (
        lowerDesc.includes('fee') ||
        lowerDesc.includes('charge') ||
        lowerDesc.includes('levy')
    )
        return 'bank_charges'

    return 'other'
}
