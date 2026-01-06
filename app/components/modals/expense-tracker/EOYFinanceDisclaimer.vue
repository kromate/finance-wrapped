<template>
	<Modal no-close type="popup" :is-full-height="false" :show-header="false">
		<DisclaimerCard />
	</Modal>
</template>

<script setup lang="ts">
import Modal from '~/components/core/modal/Modal.vue';
import DisclaimerCard from '~/components/expense-tracker/bank-statement/DisclaimerCard.vue'
</script>

<style scoped></style>
