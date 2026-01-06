<template>
	<div ref="screenshotRef" class="relative">
		<EOYBackground :bg-color="analysisSteps[currentStep]?.bgColor" />
		<audio ref="audio" class="hidden" src="/audio/eoy-finance.mp3" loop />
		<div
			class="relative w-full 2xl:max-w-[1640px] overflow-hidden h-[100dvh] flex flex-col min-[3839px]:h-fit mx-auto">
			<div
				class="h-[10dvh] w-full flex justify-between px-4 items-center">
				<RouterLink to="/">
					<img
						src="~/assets/img/logo-plain.svg"
						class="h-8 block"
						alt="goalmatic logo">
				</RouterLink>
				<div
					class="mx-auto md:w-fit -left-12 w-full px-4 lg:px-0 relative hidden md:flex justify-between gap-x-2">
					<template
						v-for="(step, index) in analysisSteps"
						:key="index">
						<button
							:class="
								index <= currentStep
									? 'bg-[#333333]'
									: 'bg-[#C2C2C0]'
							"
							class="h-2 flex-1 lg:flex-none md:w-5 lg:w-7 block rounded-lg"
							@click="currentStep = index" />
					</template>
				</div>

				<div class="text-white flex gap-x-2">
					<VolumeOff
						v-if="audioMuted"
						class="size-5 cursor-pointer"
						@click="playAudio" />
					<Volume2
						v-else
						class="size-5 cursor-pointer"
						@click="muteAudio" />
					<Share2
						:class="[
							'size-5',
							isProcessing
								? 'animate-pulse opacity-50'
								: 'cursor-pointer',
						]"
						@click="shareScreenshot" />
				</div>
			</div>

			<div
				class="mx-auto w-full px-4 relative flex md:hidden justify-between gap-x-2">
				<button
					v-for="(step, index) in analysisSteps"
					:key="index"
					:class="
						index <= currentStep
							? 'bg-[#333333]'
							: 'bg-[#C2C2C0]'
					"
					class="h-2 flex-1 lg:flex-none md:w-7 block rounded-lg"
					@click="currentStep = index" />
			</div>
			<!-- Analysis Content -->
			<div
				class="relative z-10 gap-x-6 flex-1 h-auto w-full flex flex-col flex-center justify-center">
				<div @mouseover="pauseProgress" @mouseout="startProgress">
					<template
						v-for="(analysis, index) in analysisSteps"
						:key="analysis.id">
						<AnimatePresence
							v-if="index === currentStep"
							mode="wait">
							<motion.div
								:key="currentStep"
								:initial="{ y: 10, opacity: 0 }"
								:animate="{ y: 0, opacity: 1 }"
								:exit="{ y: -10, opacity: 0 }"
								:transition="{ duration: 0.5 }"
								class="icon">
								<AnalysisCard
									v-bind="analysis"
									:account-summary="getAccountSummary()"
									:verdict-summary="getVerdictSummary()" />
							</motion.div>
						</AnimatePresence>
					</template>
				</div>
			</div>

			<div
				class="flex sticky w-full z-0 bottom-0 h-[10vh] items-center justify-center overflow-hidden">
				<div
					class="flex-1 grid grid-cols-2 gap-x-[2px] text-white rounded-xl">
					<button class="h-20 w-full btn ctrl-btn disabled:text-gray-400" :disabled="currentStep ===0 " @click="prevStep">
						<ArrowLeft /> Previous
					</button>
					<button class="h-20 w-full btn ctrl-btn disabled:text-gray-400" :disabled="currentStep >= analysisSteps.length - 1" @click="nextStep">
						Next
						<ArrowRight />
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {
    Share2,
    ArrowLeft,
    ArrowRight,
    Volume2,
    VolumeOff
} from 'lucide-vue-next'
import { motion, AnimatePresence } from 'motion-v'
import { useMediaControls, useDocumentVisibility } from '@vueuse/core'
import { onMounted, useTemplateRef } from 'vue'
import { toBlob } from 'html-to-image'
import AnalysisCard from '~/components/expense-tracker/bank-statement/AnalysisCard.vue'
import { useEoyFinance } from '~/composables/apps/eoy-finance/useEoyFinance'
import EOYBackground from '~/components/expense-tracker/bank-statement/EOYBackground.vue'

const screenshotRef = ref<HTMLElement | null>(null)
const isProcessing = ref(false)
const router = useRouter()
const currentStep = ref(0)
const progressDuration = ref(10000)
const audioMuted = ref(false)

const audio = useTemplateRef('audio')
const { playing, currentTime, duration, volume } = useMediaControls(audio, {
    src: '/audio/eoy-finance.mp3'
})

const visibility = useDocumentVisibility()

watch(visibility, () => {
    if (visibility.value === 'hidden') {
        pauseProgress()
        if (audio.value) {
            audio.value.pause()
        }
    } else {
        startProgress()
        if (audio.value && !audioMuted.value) {
            audio.value.play()
        }
    }
})

const muteAudio = () => {
    volume.value = 0
    audioMuted.value = true
}

const playAudio = () => {
    volume.value = 0.5
    audioMuted.value = false
}

// Get analysis data from composable
const {
    hasAnalysisData,
    getAnalysisSteps,
    getAccountSummary,
    getVerdictSummary,
    analysisData
} = useEoyFinance()

// Generate dynamic analysis steps
const analysisSteps = computed(() => {
    if (!hasAnalysisData.value) return []
    return getAnalysisSteps()
})

// Redirect to upload page if no data
onMounted(async () => {
    if (!hasAnalysisData.value) {
        router.push('/')
        return
    }
    startProgress()
    if (audio.value) {
        try {
            audio.value.volume = 0.5
            await audio.value.play()
        } catch (err) {
            console.error(
                'Playback failed. User interaction might be required.',
                err
            )
        }
    }
    playing.value = true
})

onUnmounted(() => {
    pauseProgress()
    if (audio.value) {
        audio.value.pause()
    }
})

const intervalId = ref()

const prevStep = () => {
    if (currentStep.value >= 1) {
        currentStep.value = currentStep.value - 1
        startProgress()
    }
}
const nextStep = () => {
    if (currentStep.value < analysisSteps.value.length - 1) {
        currentStep.value = currentStep.value + 1
        startProgress()
    }
}
const startProgress = () => {
    if (intervalId.value !== null) {
        clearInterval(intervalId.value)
        intervalId.value = null
    }
    if (currentStep.value < analysisSteps.value.length) {
        const id = setInterval(() => {
            if (currentStep.value < analysisSteps.value.length - 1) {
                currentStep.value = currentStep.value + 1
            }

            if (currentStep.value >= analysisSteps.value.length) {
                clearInterval(id)
                intervalId.value = null
            }
        }, progressDuration.value)

        intervalId.value = id
    }
}

const pauseProgress = () => {
    if (intervalId.value !== null) {
        clearInterval(intervalId.value)
        intervalId.value = null
    }
}

watch(currentStep, () => {
    startProgress()
})

const shareScreenshot = async () => {
    if (!screenshotRef.value || isProcessing.value) return

    isProcessing.value = true
    pauseProgress()

    try {
        // Generate the Blob from the full page view
        const blob = await toBlob(screenshotRef.value, {
            cacheBust: true,
            pixelRatio: 2,
            includeQueryParams: true,
            skipAutoScale: true,
            backgroundColor:
                analysisSteps.value[currentStep.value]?.bgColor || '#601ded'
        })

        if (!blob) throw new Error('Failed to generate screenshot')

        // Convert Blob to File
        const file = new File([blob], 'goalmatic-finance-wrapped.png', {
            type: 'image/png'
        })

        // Use Web Share API if available
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
                title: 'My Goalmatic Finance Wrapped',
                text: 'Check out my financial personality from Goalmatic!',
                files: [file]
            })
        } else {
            // Fallback: Download the image
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'goalmatic-finance-wrapped.png'
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            URL.revokeObjectURL(url)
        }
    } catch (error) {
        console.error('Sharing failed:', error)
    } finally {
        isProcessing.value = false
        startProgress()
    }
}

</script>

<style scoped>
.ctrl-btn {
    background: linear-gradient(
        0,
        rgba(246, 245, 255, 0.162) 9.52%,
        rgba(255, 255, 255, 0) 148.23%
    );
    backdrop-filter: blur(36px);
}
</style>
