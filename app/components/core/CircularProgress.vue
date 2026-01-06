<script setup lang="ts">

const props = withDefaults(
  defineProps<{
    value?: number;
    size?: number;
    strokeWidth?: number;
    bgCircleClass?: string;
    progressCircleClass?: string;
    textClass?: string;
  }>(),
  {
    value: 40,
    size: 120,
    strokeWidth: 5,
    bgCircleClass: 'text-primary-1000',
    progressCircleClass: 'text-primary rounded-4xl',
    textClass: 'text-sm font-semibold font-lato'
  }
)

const viewBoxComputed = computed(() => `0 0 ${props.size} ${props.size} `)
const radiusComputed = computed(() => props.size / 2 - props.strokeWidth)
const dashArrayComputed = computed(() => radiusComputed.value * Math.PI * 2)
const dashOffsetComputed = computed(
  () => dashArrayComputed.value - (dashArrayComputed.value * props.value) / 100
)
</script>

<template>
	<div class="relative w-fit">
		<svg
			class="h-full w-full"
			:width="size"
			:height="size"
			:viewBox="viewBoxComputed"
			xmlns="http://www.w3.org/2000/svg"
		>
			<!-- Background Circle -->
			<circle
				:cx="size / 2"
				:cy="size / 2"
				:r="radiusComputed"
				fill="none"
				class="stroke-current"
				:class="bgCircleClass"
				:stroke-width="strokeWidth"
			/>
			<!-- Progress Circle inside a group with rotation -->
			<g class="origin-center -rotate-90 transform">
				<circle
					:cx="size / 2"
					:cy="size / 2"
					:r="radiusComputed"
					fill="none"
					class="stroke-current"
					:class="progressCircleClass"
					:stroke-width="strokeWidth"
					:stroke-dasharray="dashArrayComputed"
					stroke-radius="20"
					:stroke-dashoffset="dashOffsetComputed"
				/>
			</g>
		</svg>
		<div
			class="absolute start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transform"
		>
			<slot
			>
				<span class="text-center" :class="textClass">{{ value }}%</span>
			</slot
			>
		</div>
	</div>
</template>
