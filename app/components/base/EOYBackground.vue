<template>
	<div
		:style="{ backgroundColor: bgColor }"
		class="fixed top-0 left-0 h-dvh w-screen bg-cover  bg-no-repeat bg-[url('/expense-tracker/bank-statement/bg-mobile.svg')] md:bg-[url('/expense-tracker/bank-statement/bg-desktop.svg')]" />
</template>
<script setup lang="ts">
defineProps({
    bgColor: { type: String, default: '#7034EF' }
})
</script>

<style scoped></style>
