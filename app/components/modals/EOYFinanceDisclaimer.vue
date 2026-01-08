<template>
	<Modal no-close type="popup" :is-full-height="false" :show-header="false">
		<DisclaimerCard />
	</Modal>
</template>

<script setup lang="ts">
import DisclaimerCard from '~/components/base/DisclaimerCard.vue'
</script>

<style scoped></style>
