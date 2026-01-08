<template>
    <div id="disclaimer" class="space-y-2">
        <div class="flex items-center w-full justify-between">
            <img src="~/assets/img/favicon-primary.svg" class="my-6 block h-8" alt="goalmatic logo" />

            <button class="btn !bg-primary-900 rounded-full text-primary">
                <span class="mr-1 inline-block">Read our </span>
                <NuxtLink to="https://www.goalmatic.io/terms" external target="_blank" class="underline inline-block"> privacy policy </NuxtLink>
            </button>
        </div>
        <h2 class="text-lg font-semibold">Disclaimer: We do not store your data</h2>
        <p class="text-sm leading-[140%] space-y-2">
            <span class="block"> No Storage: Your PDF is processed in real-time and permanently deleted immediately after. </span>
            <span class="block"> No Snooping: We ignore account numbers and addresses — we only analyze transaction descriptions and amounts. </span>
            <span class="block"> No Selling: We roast, not resell. Your data is never shared with anyone. </span>
            <span class="block"> We do not guarantee 100% accuracy in data extraction from your bank statement. </span>
        </p>
        <button type="button" class="btn flex justify-center rounded-full h-12 w-full font-medium text-lg border-[0.5px] border-grey-300" @click="financeModal.closeEOYFinanceModal()">
            <span class="md:hidden block">Back to Finance Wrapped</span>
            <span class="hidden md:block">Okay, I’ve got it</span>
        </button>
    </div>
</template>

<script setup lang="ts">
import { useFinanceModal } from '~/composables/core/modals'

const financeModal = useFinanceModal()
</script>
