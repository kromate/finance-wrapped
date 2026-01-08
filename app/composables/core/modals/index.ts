/**
 * Simplified Modals Composable for Finance Wrapped
 */

import { modal, modalType, closeModalType, closeAllExtremes } from '~/composables/core/modal'

type FinanceModalTypes = 'EOYFinanceModal'

type ExpenseTrackerModalHelpers = {
  openEOYFinanceModal: (payload?: any) => Promise<void>
  closeEOYFinanceModal: () => Promise<void>
  toggleEOYFinanceModal: (payload?: any) => Promise<void>
  closeAll: () => Promise<void>
}

const financeModal = modal.register<FinanceModalTypes>('Finance', {
  EOYFinanceModal: () => import('~/components/modals/EOYFinanceDisclaimer.vue')
})

export const useFinanceModal = (): ExpenseTrackerModalHelpers => financeModal

export { modal, modalType, closeModalType, closeAllExtremes }
export type { FinanceModalTypes, ExpenseTrackerModalHelpers }