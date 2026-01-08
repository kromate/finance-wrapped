<template>
    <div class="">
        <div v-if="reportIsReady" class="report-bg fixed top-0 left-0 h-screen w-screen bg-cover bg-center bg-no-repeat md:bg-[url('/expense-tracker/bank-statement/report-ready-desktop.png')]" />

        <div
            v-else-if="analysingData"
            class="fixed top-0 left-0 h-screen w-screen bg-cover bg-center bg-[#601DEDA8] bg-no-repeat bg-[url('/expense-tracker/bank-statement/bg-analysis-mobile.png')] md:bg-[url('/expense-tracker/bank-statement/bg-analysis-desktop.png')]" />

        <EOYBackground v-else />
        <div id="wrapped" class="flex relative w-full 2xl:max-w-[1640px] h-[100vh] max-h-[100dvh] min-[3839px]:h-fit mx-auto overflow-hidden flex-col items-center justify-center text-white">
            <RouterLink to="/" class="min-h-[10dvh] w-full flex justify-start p-4 items-center">
                <img v-if="reportIsReady" src="~/assets/img/logo-primary.svg" class="block h-8" alt="goalmatic logo" />
                <img v-else src="~/assets/img/logo-plain.svg" class="block h-8" alt="goalmatic logo" />
            </RouterLink>

            <div v-if="reportIsReady" class="flex flex-col flex-1 gap-y-4 h-full px-4 justify-center items-center text-center text-black">
                <div class="mb-5 w-full">
                    <h2 class="text-[clamp(32px,5vw,40px)] font-extrabold leading-[110%]">Your report is ready!</h2>
                    <h2 class="font-medium text-lg">Here’s how your 2025 went</h2>
                </div>
                <div class="w-full flex-col gap-y-4 justify-center items-center text-center">
                    <img
                        src="/expense-tracker/bank-statement/report-desktop.png"
                        alt=""
                        class="aspect-[342/374] block mx-auto object-cover rounded-[40px] w-full min-[300px]:max-w-[240px] max-w-[342px] lg:w-[200px] 2xl:w-[342px]" />

                    <button class="btn-primary mt-4 flex text-center w-full px-4 mx-auto text-lg lg:my-4 !rounded-3xl" @click="viewReportPage">
                        <span class="block flex-1 text-center"> View my report </span>
                        <div class="bg-[#4604D3] px-4 py-2 rounded-3xl !justify-self-end !ml-auto">
                            <ArrowRight class="w-4 h-4" />
                        </div>
                    </button>
                </div>
                <p class="text-white mt-11 mb-4 px-3 justify-self-end w-full">
                    Goalmatic will never sell or share your data. Read our
                    <RouterLink to="/terms" class="underline"> T&C </RouterLink>
                    here
                </p>
            </div>
            <div v-else-if="analysingData" class="md:max-w-[494px] lg:min-h-[500px] flex flex-1 flex-col gap-y-3 items-center justify-center text-center">
                <h1 class="text-[clamp(32px,5vw,46px)] font-black leading-[110%]">Analyzing your spending...</h1>

                <!-- Progress bar -->
                <Progressbar v-model="analysisProgress" bg-color="#ffffff80" :height="10" :current-stage="currentStage" current-stage-color="#ffffff" color="#601ded" class="max-w-[300px] my-4" />
                <div class="flex mx-auto w-fit items-center justify-start gap-x-2">
                    <IconsLogo v-for="(item, index) in loadingElements" :key="index" v-bind="item" />
                </div>
            </div>
            <div v-else class="w-full flex flex-col flex-1">
                <div class="max-w-[84vw] flex flex-1 flex-col items-center justify-center gap-y-3 mx-auto md:max-w-[494px] text-center">
                    <h1 class="text-[36px] md:text-[clamp(24px,5vw,36px)] font-extrabold leading-[110%]">
                        Your Spending <br />
                        Habits,
                        <span class="font-playfair font-normal">Roasted.</span>
                    </h1>
                    <p class="text-[clamp(14px,5vw,16px)] font-medium md:px-8">Stop lying to yourself. Upload your bank statement and let our AI tell you exactly who you are.</p>

                    <div class="justify-center w-full my-4 items-center flex flex-col">
                        <FileUpload
                            v-if="!startAnalysis"
                            accepted-type="application/pdf"
                            label="Show me my wrapped"
                            loading-color="#F993E9"
                            upload-description="Upload a PDF Statement"
                            @upload="processStatement"
                            @delete="resetAllState" />
                        <div v-if="!startAnalysis" class="cursor-pointer flex text-sm md:text-base my-3 gap-x-2 text-nowrap items-center justify-center" @click="financeModal.openEOYFinanceModal()">
                            <ArrowDownLeft />
                            Is this safe? Here’s what happens to your data.
                        </div>
                        <template v-if="!startAnalysis && fileLoaded">
                            <button v-if="fileLoaded" class="btn-primary flex text-center mb-4 w-full px-4 mx-auto text-lg !rounded-3xl" @click="initiateAnalysis">
                                <span class="block flex-1 text-center"> Proceed </span>
                                <div class="bg-[#4604D3] px-4 py-2 rounded-3xl !justify-self-end !ml-auto">
                                    <ArrowRight class="w-4 h-4" />
                                </div>
                            </button>
                        </template>

                        <div v-if="startAnalysis" class="mb-12 mt-6 space-y-5">
                            <div class="">
                                <h2 class="font-medium text-left text-nowrap">What Bank is this ?</h2>
                                <Select v-model="selectedBank" input-class="bg-transparent lg:min-w-[200px] text-white caret-white" :options="supportedBanks" />
                            </div>

                            <div class="">
                                <div class="flex items-center gap-x-2">
                                    <input v-model="hasPassword" type="checkbox" class="form-checkbox block" />
                                    <h2 class="font-medium text-left text-nowrap">Does it include a password</h2>
                                </div>
                                <input
                                    v-if="hasPassword"
                                    v-model="pdfPassword"
                                    placeholder="Enter password"
                                    class="input-field block bg-transparent text-white placeholder:text-white placeholder:opacity-80" />
                            </div>

                            <button
                                class="btn-primary flex text-center disabled:!bg-[#601ded40] disabled:!text-gray-400 w-full px-4 mx-auto text-lg !rounded-3xl"
                                :disabled="!selectedBank"
                                @click="analyzeFile">
                                <span class="block flex-1 text-center"> Start Analysis </span>
                                <div :class="selectedBank ? 'bg-[#4604D3]' : 'bg-[#4604D350]'" class="px-4 py-2 rounded-3xl !justify-self-end !ml-auto">
                                    <ArrowRight class="w-4 h-4" />
                                </div>
                            </button>
                            <div class="cursor-pointer flex text-sm md:text-base my-6 gap-x-2 text-nowrap items-center justify-center" @click="financeModal.openEOYFinanceModal()">
                                <ArrowDownLeft />
                                Is this safe? Here’s what happens to your data.
                            </div>
                        </div>
                    </div>
                </div>
                <div
                    v-if="!startAnalysis"
                    class="flex sticky w-screen lg:w-full bottom-0 lg:-bottom-10 h-[30vh] 2xl:h-fit md:px-20 items-end lg:items-baseline 2xl:items-end justify-center mx-auto overflow-hidden">
                    <div class="flex justify-center max-h-[180px] lg:max-h-[270px] pl-28">
                        <div
                            v-for="(verdict, index) in verdicts"
                            :key="verdict.title"
                            :ref="el => { if (el) cardRefs[index] = el as HTMLElement }"
                            style="opacity: 0"
                            :style="cardStyles[index]"
                            :class="verdict.cardClass">
                            <VerdictCard v-bind="verdict" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useAnimate } from 'motion-v'
import { ArrowDownLeft, ArrowRight } from 'lucide-vue-next'
import { useEoyFinance } from '~/composables/apps/eoy-finance/useEoyFinance'
import { useFinanceModal } from '~/composables/core/modals'
import type { SupportedBank } from '~/types/eoy-finance'
import VerdictCard from '~/components/base/VerdictCard.vue'
import EOYBackground from '~/components/base/EOYBackground.vue'
import FileUpload from '~/components/core/FileUpload.vue'
import Select from '~/components/core/Select.vue'
import Progressbar from '~/components/core/Progressbar.vue'
import IconsLogo from '~/assets/icons/Logo.vue'

const { isAnalyzing, analysisProgress, analysisError, currentStage, uploadAndAnalyze, hasAnalysisData } = useEoyFinance()

const router = useRouter()
const cardRefs = ref<HTMLElement[]>([])
const [scope, animate] = useAnimate()
const selectedBank = ref<SupportedBank>()
const financeModal = useFinanceModal()
const analysingData = isAnalyzing
const file = ref<File>()
const fileLoaded = ref(false)
const startAnalysis = ref(false)
const reportIsReady = ref(false)
const hasPassword = ref(false)
const pdfPassword = ref('')

const loadingElements = ref([{ isActive: true }, { isActive: false }, { isActive: false }, { isActive: false }])

const processStatement = async (bankStatmentPDF: File) => {
    file.value = bankStatmentPDF
    fileLoaded.value = true
}

const initiateAnalysis = () => {
    if (file.value) {
        startAnalysis.value = true
        fileLoaded.value = false
    }
}

const resetAllState = () => {
    fileLoaded.value = false
    reportIsReady.value = false
    hasPassword.value = false
    startAnalysis.value = false
    pdfPassword.value = ''
    file.value = undefined
    selectedBank.value = undefined

    // Reset card animations
    const duration = 1
    const staggerTime = 0.25
    cardRefs.value.forEach((element, index) => {
        const delay = index * staggerTime
        animate(
            element,
            // {opacity: [0, 0.5, 1],},
            { opacity: [0, 0.5, 1], y: 0, marginTop: [0, cardStyles.value[index]?.marginTop], rotate: [0, cardStyles.value[index]?.rotate], zIndex: cardStyles.value[index]?.zIndex },
            { duration, delay }
        )
    })
}

const analyzeFile = async () => {
    if (file.value) {
        const success = await uploadAndAnalyze(file.value, selectedBank.value, pdfPassword.value)
        if (success) {
            reportIsReady.value = true
        } else {
            fileLoaded.value = false
            reportIsReady.value = false
            hasPassword.value = false
            startAnalysis.value = false
            pdfPassword.value = ''
            file.value = undefined
        }
    } else {
        console.log('NO FIle', file.value)
        resetAllState()
    }
}

const viewReportPage = () => {
    router.push('/analysis')
    resetAllState()
}

const supportedBanks = ref<Array<{ label: string; value: SupportedBank }>>([
    { label: 'Access Bank', value: 'access' },
    { label: 'Ecobank Nigeria', value: 'ecobank' },
    { label: 'Fidelity Bank', value: 'fidelity' },
    { label: 'First Bank of Nigeria', value: 'firstbank' },
    { label: 'First City Monument Bank (FCMB)', value: 'fcmb' },
    { label: 'Guaranty Trust Bank (GTBank)', value: 'gtbank' },
    { label: 'Keystone Bank', value: 'keystone' },
    { label: 'Kuda Bank', value: 'kuda' },
    { label: 'Moniepoint', value: 'moniepoint' },
    { label: 'OPay', value: 'opay' },
    { label: 'PalmPay', value: 'palmpay' },
    { label: 'Polaris Bank', value: 'polaris' },
    { label: 'Stanbic IBTC Bank', value: 'stanbic_ibtc' },
    { label: 'Sterling Bank', value: 'sterling' },
    { label: 'Union Bank', value: 'union' },
    { label: 'United Bank for Africa (UBA)', value: 'uba' },
    { label: 'Wema Bank (ALAT)', value: 'wema' },
    { label: 'Zenith Bank', value: 'zenith' },
    { label: 'Others', value: 'unknown' },
])

const switchElements = () => {
    const items = loadingElements.value
    const arrayLength = items.length
    const currentIndex = items.findIndex((item) => item.isActive)

    if (currentIndex === -1 && items[0]) {
        items[0].isActive = true
        return
    }
    const nextIndex = (currentIndex + 1) % arrayLength
    if (items[currentIndex] && items[nextIndex]) {
        items[currentIndex].isActive = false
    }
}

const cardStyles = ref([
    {
        rotate: '-15.33deg',
        marginTop: '150px',
        zIndex: 1,
    },
    {
        rotate: '-8deg',
        marginTop: '50px',
        zIndex: 2,
    },
    {
        rotate: '0deg',
        marginTop: '0px',
        zIndex: 4,
    },
    {
        rotate: '5.69deg',
        marginTop: '25px',
        zIndex: 3,
    },
    {
        rotate: '8.21deg',
        marginTop: '70px',
        zIndex: 2,
    },
    {
        rotate: '16.21deg',
        marginTop: '150px',
        zIndex: 1,
    },
])

onMounted(() => {
    resetAllState()
    setInterval(() => switchElements(), 250)
})

const verdicts = ref([
    {
        bgColor: '#241E20',
        title: 'THE SECRET MILLIONAIRE',
        textColor: '#706065',
        image: 'spender.png',
        description: 'Never let them know your next move.',
        cardClass: '',
        tags: [
            { title: 'Chowdeck', text: 'Top Suspect' },
            { title: 'Self-transfers', text: 'Toxic Trait' },
        ],
    },

    {
        bgColor: '#BBBFC2',
        title: 'THE SOFT LIFE AMBASSADOR',
        textColor: '#241E20',
        image: 'soft-life.png',
        description: 'I enjoy therefore I am',
        cardClass: '',
        tags: [
            { title: 'Enjoyment', text: 'Top Suspect' },
            { title: 'Impulse Buyer', text: 'Treating every' }, // Partially obscured
        ],
    },
    {
        bgColor: '#FFFE51',
        title: 'THE PAYMENT GATEWAY',
        textColor: '#241E20',
        image: 'payment.png',
        description: 'Here for a good time, not a long time.',
        cardClass: '',
        tags: [
            { title: 'The Landlord', text: 'Top Suspect' },
            { title: 'Zero Balance', text: 'Toxic Trait' },
        ],
    },
    {
        bgColor: '#FFFFFF',
        title: 'MINISTER OF STOMACH AFFAIRS',
        textColor: '#241E20',
        image: 'foodie.png',
        description: 'Future savings? When there is shawarma',
        cardClass: '',
        tags: [
            { title: 'The Shawarma Guy', text: 'Top Suspect' },
            { title: 'YOLO', text: 'Toxic Trait' },
        ],
    },
    {
        bgColor: '#32DA2C',
        title: 'THE WEEKEND MILLIONAIRE',
        textColor: '#FFFFFF',
        image: 'partey.png',
        description: 'Broke on Monday. Baller on Tuesday.',
        cardClass: 'ml-[-40px]',
        tags: [
            { title: 'Chowdeck', text: 'Top Suspect' }, // Assuming common terms
            { title: 'Self...', text: 'Toxic Trait' },
        ],
    },
    {
        bgColor: '#EB5594',
        title: 'THE PHILANTHROPIST',
        textColor: '#FFFFFF',
        image: 'angel.png',
        description: 'Because you transfer money to everyone.',
        cardClass: 'ml-[-100px] hidden md:block',
        tags: [
            { title: 'Urgent 2k Requests', text: 'Top Suspect' }, // Assuming common terms
            { title: 'Cannot say No', text: 'Toxic Trait' },
        ],
    },
])
</script>
<style scoped>
.report-bg {
    @media (max-width: 768px) {
        background: linear-gradient(180deg, rgba(100, 169, 248, 0) 73.56%, rgba(100, 169, 248, 0.73) 88.94%, #64a9f8 98.08%);
    }
}
</style>
