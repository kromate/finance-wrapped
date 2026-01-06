<template>
	<transition name="fade" appear>
		<div
			:close="closeModal"
			:class="[
				type == 'popup' ? 'bg-modal' : 'bg-sidebar',
				'transition-all modal-background',
			]"
			style="z-index: 1990;"
			@click.self="autoClose ? close($el) : null"
		>
			<transition name="modal" appear @after-leave="handleAfterLeave">
				<div v-if="type == 'popup' && show" :class="[isFullHeight? `isFullHeight`:'isNotFullHeight',`${computedWidth} modal`]" style="z-index: 2000;">
					<header v-if="showHeader" class="modal-title flex justify-between w-full items-start">
						<slot name="header">
							<div v-if="image || description" class="flex items-center gap-3 flex-1">
								<img v-if="image" :src="image" :alt="imageAlt || title" class="w-10 h-10 flex-shrink-0">
								<div class="flex-1">
									<h3 class="font-bold text-headline text-lg">
										{{ title }}
									</h3>
									<p v-if="description" class="text-sm text-grey_four">
										{{ description }}
									</p>
								</div>
							</div>
							<span v-else :class="[noClose?'text-center w-full':'text-start font-semibold']">{{ title }}</span>
							<X
								v-if="!noClose"
								name="close"
								class="text-black w-5 cursor-pointer rounded-md flex-shrink-0"
								@click="closeModal"
							/>
						</slot>
					</header>
					<div :class="[modalContentClass, 'w-full relative']">
						<slot />
					</div>
				</div>
			</transition>

			<transition name="slide" appear @after-leave="handleAfterLeave">
				<aside v-if="type == 'sidebar' && show" class="sidebar" style="z-index: 2000;">
					<div class="sidebar-content">
						<header class="modal-title flex justify-between w-full items-start">
							<slot name="header">
								<div v-if="image || description" class="flex items-center gap-3 flex-1">
									<img v-if="image" :src="image" :alt="imageAlt || title" class="w-10 h-10 flex-shrink-0">
									<div class="flex-1">
										<h3 class="font-bold text-headline text-lg">
											{{ title }}
										</h3>
										<p v-if="description" class="text-sm text-grey_four">
											{{ description }}
										</p>
									</div>
								</div>
								<span v-else :class="[noClose?'text-center w-full':'text-start font-semibold']">{{ title }}</span>
								<X
									v-if="!noClose"
									name="close"
									class="text-black w-5 cursor-pointer rounded-md flex-shrink-0"
									@click="closeModal"
								/>
							</slot>
						</header>
						<slot />
					</div>
				</aside>
			</transition>
			<transition name="glide_up" appear @after-leave="handleAfterLeave">
				<div v-if="type == 'bottom_bar' && show" class="bottombar">
					<slot />
				</div>
			</transition>
		</div>
	</transition>
</template>

<script lang="ts" setup>

import { watch, computed, ref } from 'vue'
import type { PropType } from 'vue'
import { X } from 'lucide-vue-next'
import { modal, modalType, closeModalType, closeAllExtremes } from '~/composables/core/modal'


watch(() => useRoute().path, (from, to) => {
	closeAllExtremes()
})
const emit = defineEmits(['close'])
type modalTypes = 'popup' | 'sidebar' | 'bottom_bar';
type sizeTypes = 'sm' | 'md' | 'lg' | 'xl' | 'xxl'| 'full';

const computedWidth = computed(() => {
	switch (props.size) {
		case 'sm':
			return 'modal-sm'
		case 'md':
			return 'modal-md'
		case 'lg':
			return 'modal-lg'
		case 'xl':
			return 'modal-xl'
		case 'xxl':
			return 'modal-xxl'
		case 'full':
			return 'modal-full'
		default:
			return 'modal-md'
	}
})



const props = defineProps({
	size: {
		default: 'md',
		type: String as PropType<sizeTypes>,
		required: false
	},
	noClose: {
		default: false,
		type: Boolean,
		required: false
	},
	autoClose: {
		default: true,
		type: Boolean,
		required: false
	},
	propsModal: {
		default: '',
		type: String,
		required: false
	},
	title: {
		default: 'Default Title',
		type: String,
		required: false
	},
	isFullHeight: {
		default: true,
		type: Boolean,
		required: false
	},
	modalContentClass: {
		default: 'p-5',
		type: String,
		required: false
	},
	type: {
		default: 'popup',
		type: String as PropType<modalTypes>,
		required: false
	},
	image: {
		default: '',
		type: String,
		required: false
	},
	imageAlt: {
		default: '',
		type: String,
		required: false
	},
	description: {
		default: '',
		type: String,
		required: false
	},
	showHeader: {
		default: true,
		type: Boolean,
		required: false
	}
})

const show = ref(true)

const close = (e:any) => {
	if (
		typeof e.className === 'string' &&
		e.className.includes('modal-background')
	) {
		show.value = false
	}
}

const closeModal = () => {
	show.value = false
}

const handleAfterLeave = () => {
	emit('close')
	if (props?.propsModal) {
		modal.close(props.propsModal)
	} else {
		console.warn('Modal closed without a propsModal ID.')
	}
}

</script>

<style scoped lang="scss">

.sidebar{
	@apply p-4 w-[448px] max-w-[90vw] h-screen fixed right-0 ;

	@media screen and (max-width: 640px) {
		@apply w-full max-w-full p-0 bottom-0 right-0 left-0 h-auto;
	}

	.sidebar-content{
		@apply bg-white h-full overflow-y-auto p-4 pb-32 rounded-xl;
		padding-bottom: calc(8rem + env(safe-area-inset-bottom));

		@media screen and (max-width: 640px) {
			@apply rounded-t-2xl rounded-b-none h-auto;
			max-height: 90dvh;
			padding-bottom: calc(2rem + env(safe-area-inset-bottom));
		}

		header{
			@apply p-0;
		}
	}
}
    .bottombar {
        @apply bg-white rounded-t-2xl flex flex-col gap-2 sm:hidden fixed inset-x-0 bottom-0 w-full border border-black p-4 pb-0 pt-6;
        bottom: env(safe-area-inset-bottom);
        padding-bottom: calc(env(safe-area-inset-bottom));
    }
.generator_tw{
	@apply sm:w-[700px]
}
.isFullHeight {
	@apply h-dvh sm:h-auto;
	padding-bottom: env(safe-area-inset-bottom);
}
.isNotFullHeight{
	@apply h-auto w-full sm:w-[470px] rounded-b-none md:rounded-b-2xl bottom-0 md:bottom-auto absolute md:relative;
	height: auto !important;
    padding-bottom: calc(1rem + env(safe-area-inset-bottom));
}

.bg-sidebar {
	position: fixed;
	top: 0;
	left: 0;
	background-color: rgba(0, 0, 0, 0.4);
	width: 100vw;
	max-width: 100vw;
	min-height: 100dvh;
	padding-bottom: env(safe-area-inset-bottom);
	z-index: 30;
	backdrop-filter: blur(1.5px);
}

.bg-modal {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background-color: rgba(0, 0, 0, 0.4);
	width: 100vw;
	max-width: 100vw;
	min-height: 100dvh;
	padding-bottom: env(safe-area-inset-bottom);
	z-index: 30;
	backdrop-filter: blur(1.5px);
	display: flex;
	align-items: center;
	justify-content: center;
}

.modal-enter-active,
.modal-leave-active {
	transition: all 0.23s linear;
}
.modal-enter-from,
.modal-leave-to {
	opacity: 0;
	@media screen and (max-width: 640px) {
		transform: translateY(500px);
	}
}
.slide-enter-active,
.slide-leave-active {
	transition: all 0.25s ease;
}
.slide-enter-from,
.slide-leave-to {
	transform: translateX(500px);
	@media screen and (max-width: 640px) {
		transform: translateY(800px);
	}
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

.fade-enter-active, .fade-leave-active {
  transition: 0.125s opacity ease-out;
}
.glide_up-enter-active,
.glide_up-leave-active {
	transition: all 0.25s linear;
}
.glide_up-enter-from,
.glide_up-leave-to {
	opacity: 0;
	transform: translateY(500px);
}

/* Modal size classes */
.modal-sm {
	width: 300px;
}
.modal-md {
	width: 470px;
}
.modal-lg {
	width: 560px;
}
.modal-xl {
	width: 800px;
}
.modal-xxl {
	width: 1024px;
}
.modal-full {
	width: 100%;
}
</style>
