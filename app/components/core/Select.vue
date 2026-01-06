<template>
	<select
		:value="modelValue"
		class="input-field"
		:class="inputClass"
		@input="(e) => emit('update:modelValue', (e.target as HTMLSelectElement).value)"
	>
		<option value="" disabled>
			{{ placeholder ?? 'Select an option...' }}
		</option>
		<option
			v-for="option in options"
			:key="option.value"
			:value="option.value"
			class="text-gray-600"
		>
			{{ option.label }}
		</option>
	</select>
</template>

<script setup lang="ts">
interface Props {
	modelValue: string | undefined
	options: Array<{
		label: string
		value: string
	}>
	placeholder?: string
	inputClass?: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
	'update:modelValue': [value: string]
}>()
</script>
