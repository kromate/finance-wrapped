/**
 * EOY Finance Composable
 * Main state management for the Finance Wrapped feature
 */

import { parseBankStatement } from '~/lib/eoy-finance/parsers'
import { analyzeStatement } from '~/lib/eoy-finance/analysis'
import {
  generateAnalysisSteps,
  generateVerdictCards,
  generateAccountSummary,
  generateVerdictSummary
} from '~/lib/eoy-finance/content'
import type { SpendingAnalysis, BankStatement, AnalysisInsight, SupportedBank } from '~/types/eoy-finance'
import { useAlert } from '~/composables/core/notification'
// State
const analysisData = ref<SpendingAnalysis | null>(null)
const statementData = ref<BankStatement | null>(null)
const isAnalyzing = ref(false)
const analysisProgress = ref(0)
const analysisError = ref<string | null>(null)
const analysisStages = ref<string[]>([])

/**
 * Main composable for EOY Finance feature
 */
export const useEoyFinance = () => {
  const router = useRouter()

  /**
   * Uploads and analyzes a bank statement PDF
   */
  const uploadAndAnalyze = async (file: File, bank: SupportedBank = 'opay', password : string): Promise<boolean> => {
    if (!file) {
      analysisError.value = 'No file provided'
      return false
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      analysisError.value = 'Please upload a PDF file'
      return false
    }

    // Reset state
    isAnalyzing.value = true
    analysisProgress.value = 0
    analysisError.value = null
    analysisStages.value = []

    try {
      // Stage 1: Parse PDF
      updateProgress(10, 'Reading your bank statement...')

      const parseResult = await parseBankStatement(file, bank, password)

      if (!parseResult.success || !parseResult.statement) {
        throw new Error(parseResult.error || 'Failed to parse bank statement')
      }

      statementData.value = parseResult.statement

      updateProgress(40, 'Analyzing your transactions...')

      // Stage 2: Analyze with AI
      updateProgress(50, 'Generating insights...')

      const analysis = await analyzeStatement(parseResult.statement)
      analysisData.value = analysis

      updateProgress(80, 'Creating your Finance Wrapped...')

      // Stage 3: Complete
      updateProgress(100, 'Ready!')

      // Small delay before navigation for UX
      await new Promise((resolve) => setTimeout(resolve, 500))

      return true
    } catch (error) {
      console.error('Analysis error:', error)
      analysisError.value = error instanceof Error ? error.message : 'Analysis failed'

      useAlert().openAlert({
        type: 'ERROR',
        msg: analysisError.value
      })
      return false
    } finally {
      isAnalyzing.value = false
    }
  }

  /**
   * Updates progress with stage message
   */
  const updateProgress = (progress: number, stage: string) => {
    analysisProgress.value = progress
    analysisStages.value.push(stage)
  }

  /**
   * Gets analysis steps for the slideshow
   */
  const getAnalysisSteps = (): AnalysisInsight[] => {
    if (!analysisData.value) return []
    return generateAnalysisSteps(analysisData.value)
  }

  /**
   * Gets verdict cards for the landing page
   */
  const getVerdictCards = () => {
    if (!analysisData.value) return []
    return generateVerdictCards(analysisData.value)
  }

  /**
   * Gets account summary for AnalysisCard
   */
  const getAccountSummary = () => {
    if (!analysisData.value) return []
    return generateAccountSummary(analysisData.value)
  }

  /**
   * Gets verdict summary for AnalysisCard
   */
  const getVerdictSummary = () => {
    if (!analysisData.value) return []
    return generateVerdictSummary(analysisData.value)
  }

  /**
   * Checks if analysis data is available
   */
  const hasAnalysisData = computed(() => !!analysisData.value)

  /**
   * Gets the verdict type
   */
  const verdictType = computed(() => analysisData.value?.verdict.type || null)

  /**
   * Gets the current stage message
   */
  const currentStage = computed(() =>
    analysisStages.value[analysisStages.value.length - 1] || ''
  )

  /**
   * Clears all analysis data
   */
  const clearAnalysis = () => {
    analysisData.value = null
    statementData.value = null
    isAnalyzing.value = false
    analysisProgress.value = 0
    analysisError.value = null
    analysisStages.value = []
  }

  /**
   * Navigates to the analysis page
   */
  const goToAnalysis = () => {
    if (hasAnalysisData.value) {
      router.push('/analysis')
    }
  }

  /**
   * Gets formatted totals
   */
  const formattedTotals = computed(() => {
    if (!analysisData.value) {
      return { totalIn: '₦0', totalOut: '₦0', netFlow: '₦0' }
    }

    const format = (amount: number) =>
      `₦${Math.abs(amount).toLocaleString('en-NG', { minimumFractionDigits: 0 })}`

    return {
      totalIn: format(analysisData.value.totalReceived),
      totalOut: format(analysisData.value.totalSpent),
      netFlow: (analysisData.value.netFlow >= 0 ? '+' : '-') + format(analysisData.value.netFlow)
    }
  })

  return {
    // State
    analysisData: readonly(analysisData),
    statementData: readonly(statementData),
    isAnalyzing: readonly(isAnalyzing),
    analysisProgress: readonly(analysisProgress),
    analysisError: readonly(analysisError),
    currentStage,

    // Computed
    hasAnalysisData,
    verdictType,
    formattedTotals,

    // Methods
    uploadAndAnalyze,
    getAnalysisSteps,
    getVerdictCards,
    getAccountSummary,
    getVerdictSummary,
    clearAnalysis,
    goToAnalysis
  }
}
