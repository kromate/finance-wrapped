<template>
	<div
		v-if="isExplore"
		class="space-y-4 text-black md:space-y-2 text-center px-4 lg:min-w-[420px] lg:max-w-[600px] justify-center items-center flex flex-col mx-auto">
		<h2 class="uppercase text-[17px] lg:text-xl font-medium">
			Like what you see?
		</h2>
		<h2
			class="text-[34px] md:text-[clamp(28px,4vw,32px)] lg:max-w-[70%] font-bold leading-[110%]">
			This is just 5% of what Goalmatic can do.
		</h2>
		<p class="font-medium lg:max-w-[70%]">
			Get AI-powered budgeting, spending alerts, and personalized
			money breakdowns—all year round.
		</p>
		<img
			src="/expense-tracker/bank-statement/explore.png"
			alt=""
			class="block w-[266px] h-[200px]">

			<a href='https://www.goalmatic.io/bundles/expense-tracker' target='_blank' class="btn-primary px-4 py-3 block mb-2">
				Get Goalmatic today
			</a>

	</div>
	<div
		v-else-if="isVerdict"
		:style="{ color: textColor }"
		class="space-y-4 md:space-y-2 text-center  relative px-4 lg:min-w-[420px] lg:max-w-[600px] justify-center items-center flex flex-col mx-auto">
		<h2 class="uppercase text-xl font-medium">
			Our Verdict
		</h2>
		<h2 class="text-[34px] md:text-[clamp(28px,4vw,32px)] font-bold leading-[110%]">
			{{ title }}
		</h2>
		<h2 class="font-semibold text-lg">
			{{ summary }}
		</h2>
		<div class="relative flex items-center justify-center w-full">
			<div class="hidden absolute inset-0 md:flex items-end justify-center pointer-events-none">
				<FinalVerdict class="flex-none" :fill-color="bgColor" />
			</div>

			<div class="relative z-10 w-full flex justify-center">
				<VerdictCard v-bind="$props" class="!-ml-0" is-veridict />
			</div>
		</div>

		<p class="text-[clamp(14px,5vw,16px)] md:max-w-[65%] lg:max-w-[95%] font-medium relative">
			{{ description }}
		</p>
	</div>

	<div
		v-else
		class="space-y-3 text-center bottom-6 relative px-4 lg:min-w-[420px] lg:max-w-[600px] justify-center items-center flex flex-col mx-auto text-white">
		<div v-if="id === 'step-1'" class="max-w-[96dvw] space-y-4 overflow-x-hidden">
			<h2
				class="text-[36px] lg:text-[34px] text-center font-bold px-4 leading-[110%]">
				This year you spent
				<span
					class="text-[#FFFE51] my-2 block underline"
					style="
                        text-underline-offset: 20%;
                        text-decoration-thickness: 10.5%;
                    ">
					{{ convertToCurrency(accountSummary?.[1]?.amount ?? 0) }}
				</span>
			</h2>
			<h2 class="font-semibold text-xl max-w-1/2">
				{{ summary }}
			</h2>
			<div class="p-4 space-y-2">
				<h2 class="text-left">
					Summary
				</h2>
				<div
					v-for="data in accountSummary"
					:key="data.label"
					class="flex w-full justify-between">
					<h2 class="">
						{{ data.label }}
					</h2>
					<h2 class="text-xl font-semibold">
						{{
							data.type === 'currency'
								? convertToCurrency(data.amount ?? 1)
								: data.count
						}}
					</h2>
				</div>
			</div>
		</div>

		<template v-else>
			<h2
				class="space-y-4 md:space-y-1 text-[34px] md:text-[clamp(28px,4vw,32px)] text-center font-bold px-5 lg:px-12 leading-[110%]">
				<span class="lg:text-nowrap">
					{{ title }}
				</span>
				<span v-if="hint" class="text-[#F8F32B] block w-full">
					{{ hint }}
				</span>
			</h2>
			<h2 class="font-semibold text-lg mb-12">
				{{ summary }}
			</h2>
			<div class="flex items-center w-full justify-center relative">
				<AnalysisImage
					:image="image"
					:ring-color="ringColor"
					:fill-color="fillColor" />
			</div>
			<p class="text-[clamp(14px,5vw,16px)] md:max-w-[65%] lg:max-w-[95%] top-12 font-medium relative">
				{{ description }}
			</p>
		</template>
	</div>
</template>

<script setup lang="ts">
import AnalysisImage from './AnalysisImage.vue'
import VerdictCard from './VerdictCard.vue'
import FinalVerdict from './FinalVerdict.vue'
import { convertToCurrency } from '~/composables/utils/currency'

const props = withDefaults(
    defineProps<{
        id: string
        title: string
        hint?: string
        summary: string
        description: string
        image: string
        isVerdict?: boolean
        isExplore?: boolean
        bgClass?: string
        textColor?: string
        bgColor?: string
        fillColor?: string
        ringColor?: string
        accountSummary?: Array<{
            label: string
            amount: number
            summary: string
            count: number
            type: 'currency' | 'number'
        }>
        verdictSummary?: Array<{
            title: string
            text: string
        }>
    }>(),
    {
        id: 'step-0',
        title: 'THE PAYMENT GATEWAY',
        hint: undefined,
        isVerdict: false,
        isExplore: false,
        image: 'yellow-card.png',
        bgClass: 'bg-center h-[303px]',
        textColor: '#000000',
        bgColor: '#FF6333',
        fillColor: '#FF6333',
        ringColor: '#FF6333',
        description: 'Here for a good time, not a long time. ',
        accountSummary: () => [
            {
                label: 'Income',
                amount: 150000,
                summary: 'Total credits',
                count: 20,
                type: 'currency'
            },
            {
                label: 'Expenses',
                amount: 1930000,
                summary: 'Total debits',
                count: 38,
                type: 'currency'
            },
            {
                label: 'Total Transactions',
                amount: 142900,
                summary: 'Net',
                count: 3398,
                type: 'number'
            }
        ],
        verdictSummary: () => [
            {
                title: 'Urgent 2k Requests',
                text: 'Top Suspect'
            },
            { title: 'The Inability to Say No', text: 'Toxic Trait' }
        ]
    }
)

const data = ref({
    summary: 'Broke on Monday, balling on Friday. The cycle continues.',
    id: 'verdict',
    title: 'THE WEEKEND MILLIONAIRE',
    hint: 'The Verdict',
    description: 'Broke on Monday, balling on Friday. The cycle continues.',
    image: 'spender.png',
    isVerdict: true,
    isExplore: false,
    bgClass: 'bg-center h-[409px]',
    accountSummary: [
        { label: 'Total In', amount: 0, summary: 'Credits', count: 1 },
        { label: 'Total Out', amount: 70, summary: 'Debits', count: 1 },
        { label: 'Net Flow', amount: -70, summary: 'Negative', count: 1 },
        { label: 'Bank Charges', amount: 0, summary: 'Fees paid', count: 1 }
    ],
    verdictSummary: [
        { title: 'WEEKEND MILLIONAIRE', text: 'Your Finance Personality' },
        { title: 'utilities', text: 'Top Suspect' },
        { title: 'Everything is urgent', text: 'Toxic Trait' }
    ]
})
</script>

<style scoped></style>
