<template>
	<div
		:style="{ backgroundColor: bgColor, color: textColor }"
		:class="`${
			(cardClass ? cardClass : '',
				isVerdict ? 'w-[180px] h-[244px]' : 'w-[146px] h-[201px]')
		}`"
		class="verdict-card w-[146px] h-[201px] md:h-[272.79px] md:w-[203.59px] -ml-9 flex flex-col justify-between border border-gray-50/50 rounded-lg p-2 overflow-hidden">
		<div class="flex-none text-left">
			<h2
				:class="isVerdict ? 'text-[7.5px]' : 'text-[5.4px]'"
				class="uppercase font-bold w-full text-[5.4px] md:text-[9px]">
				Verdict
			</h2>
			<h2 :class="isVerdict ? 'text-lg' : 'text-xs'"
				class="text-xs md:text-lg my-1.5 leading-[120%] font-bold">
				{{ title }}
			</h2>
			<p :class="isVerdict ? 'text-[8px]' : 'text-[5.04px]'"
				class="text-[5.04px] md:text-[7px] mb-[8.04px] font-medium">
				{{ summary }}
			</p>
			<div class="flex gap-x-3 mb-[9.04px] items-center justify-between">
				<div
					v-for="(tag, index) in verdictSummary"
					:key="index"
					class="max-w-1/2 even:text-right">
					<h2
						:class="isVerdict ? 'text-xs' : 'text-[8.64px]'"
						class="text-[8.64px]  md:text-xs font-bold text-ellipsis">
						{{ tag.title }}
					</h2>
					<p :class="isVerdict ? 'text-[8px]' : 'text-[5.04px]'"
						class="text-[5.04px] md:text-[8px] font-medium">
						{{ tag.text }}
					</p>
				</div>
			</div>
		</div>

		<img
			:src="`/expense-tracker/bank-statement/${image}`"
			:alt="title"
			class="w-full flex-1 min-h-0 object-cover block mt-auto rounded-sm">
	</div>
</template>

<script setup lang="ts">
withDefaults(
    defineProps<{
        bgColor?: string
        textColor?: string
        title?: string
        description?: string
        summary?: string
        verdictSummary?: Array<{ title: string; text: string }>
        image?: string
        cardClass?: string
        isVerdict?: boolean
    }>(),
    {
        bgColor: '#FFFE51',
        title: 'THE PAYMENT GATEWAY',
        textColor: '#002',
        image: 'yellow-card.png',
        summary: 'Here for a good time, not a long time. ',
        description: 'Here for a good time, not a long time. ',
        cardClass: '',
        isVerdict: false,
        verdictSummary: () => [
            { title: 'The Landlord', text: 'Top Suspsect' },
            { title: 'Zero Balance', text: 'Toxic Traits' }
        ]
    }
)
</script>

<style scoped>
.verdict-card {
    border: 1px solid #00000017;
    box-shadow: 0px 0px 1.01px 0px #0000001a;
    box-shadow: 0px 0px 3.02px 0px #00000017;
    box-shadow: 0px 0px 4.02px 0px #0000000d;
    box-shadow: 0px 0px 4.02px 0px #00000003;
    box-shadow: 0px 0px 5.03px 0px #00000000;
}
</style>
