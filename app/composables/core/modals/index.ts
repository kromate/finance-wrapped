/**
 * Simplified Modals Composable for Finance Wrapped
 */

import { modal, modalType, closeModalType, closeAllExtremes } from '~/composables/core/modal'

type FinanceModalTypes = 'EOYFinanceModal'
const financeModal = modal.register<FinanceModalTypes>('Finance', {
  EOYFinanceModal: () => import('~/components/modals/expense-tracker/EOYFinanceDisclaimer.vue')
})

export const useFinanceModal = () => financeModal

export { modal, modalType, closeModalType, closeAllExtremes }
