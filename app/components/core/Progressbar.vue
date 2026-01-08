<template>
	<div class="w-full">
		<ProgressRoot
			v-model="progress"
			:style="{backgroundColor: bgColor || hexToRgba(color, 0.27) , height: `${height}px`}"
			class="relative overflow-hidden  rounded-full w-full"
			style="transform: translateZ(0)"
		>
			<ProgressIndicator
				class=" rounded-full w-full h-full transition-transform duration-[660ms] ease-[cubic-bezier(0.65, 0, 0.35, 1)]"
				:style="{backgroundColor: hexToRgba(color), transform: `translateX(-${100 - progress}%)`}"
			/>
		</ProgressRoot>
		<p v-if="currentStage" class="text-sm mt-2 text-center w-full" :style="{color: currentStageColor}">
			{{ currentStage }}
		</p>
	</div>
</template>

<script setup lang="ts">
import { ProgressIndicator, ProgressRoot } from 'radix-vue'

const progress = defineModel<number>({ default: 10, required: true })
defineProps({
	color: {
		type: String,
		default: '#601ded'
	},
	 height: {
		type: [Number, String],
		default: 5
	},
	bgColor: { type: String, default: '' },
	currentStage: { type: String, default: '' },
	currentStageColor: {
		type: String,
		default: '#000000'
	}
})

function hexToRgba(hex: string, alpha = 1) {
  // Remove the hash at the start if it's there
  hex = hex.replace(/^#/, '')

  if (hex.length === 3) {
    hex = hex.split('').map((char: string) => char + char).join('')
  }

  const r = parseInt(hex.substring(0, 2), 16)
  const g = parseInt(hex.substring(2, 4), 16)
  const b = parseInt(hex.substring(4, 6), 16)

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
</script>
