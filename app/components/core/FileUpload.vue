<template>
	<div class="min-w-[280px] max-w-[320px]">
		<div v-if="fileUploaded && file" class="space-y-4 ">
			<div
				class="flex items-center py-3 pr-2 gap-x-5 bg-black rounded-2xl justify-start relative w-full border border-primary-1000">
				<div class="p-3 rounded-xl">
					<FileText class="h-10 w-10 text-[#601DED]" />
				</div>
				<div class="text-left space-y-2 flex-1">
					<h2
						class="text-sm break-all font-semibold text-wrapped">
						{{ shortenFilename(file.name) }}
					</h2>
					<p class="text-xs mb-1">
						{{ (file.size / (maxFileSize / 10)).toFixed(1) }} MB
					</p>
				</div>
				<Trash class="mr-auto size-4 text-gray-400" @click="deleteFile" />
			</div>
		</div>
		<div
			v-else-if="uploading"
			class="flex items-center gap-x-5 bg-black  rounded-2xl justify-start relative w-full border border-primary-1000 py-2 px-6">
			<CircularProgress :value="uploadProgress" :size="60" progress-circle-class="text-[#F993E9] rounded-4xl" />
			<div class="text-left space-y-2 flex-1">
				<h2 class="text-lg font-semibold">
					Uploading file
				</h2>
				<p class="text-xs mb-1">
					Please wait while your file is being uploaded.
				</p>
				<Progressbar v-model="uploadProgress" :height="10" class="w-full" />
			</div>
		</div>
		<div
			v-else
			ref="dropZone"
			:class="{ 'bg-primary-800 bg-opacity-50': isOverDropZone }"
			class="flex items-center rounded-lg py-6 lg:py-2 2xl:py-4 px-[69.5px] space-y-4 justify-center relative w-full md:min-w-[342px] flex-col border border-primary-900 bg-[linear-gradient(113.62deg,_rgba(246,245,255,0.162)_9.52%,_rgba(255,255,255,0)_148.23%)]">
			<button
				class="btn-primary !font-normal block px-4 py-2 text-sm border border-gray-400"
				@click="open()">
				Upload File
			</button>
			<div class="md:text-base text-sm  font-medium justify-self-end">
				<h2 v-if="isOverDropZone" class="">
					Drop File Here
				</h2>
				<h2 v-else class="">
					or drag and drop file here
				</h2>
				<h2 class="text-xs font-normal">
					{{ uploadDescription }}
				</h2>
			</div>

			<h2 v-if="maxFileExceeded" class="text-danger">
				You can only upload a maximum of 10MB file
			</h2>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref } from 'vue' // Import ref explicitly
import { useDropZone, useFileDialog } from '@vueuse/core'
import { ArrowRight, FileText, Trash } from 'lucide-vue-next'
import CircularProgress from '~/components/core/CircularProgress.vue'
import Progressbar from '~/components/core/Progressbar.vue'

const props = withDefaults(
    defineProps<{
        label?: string
        acceptedType?: string
        uploadDescription?: string
    }>(),
    {
        label: 'Analyze Data',
        acceptedType: undefined,
        uploadDescription: 'PDF,PNG. Max 10MB'
    }
)

const emits = defineEmits(['upload', 'delete'])
const { open, onChange, reset, files } = useFileDialog({
    accept: props.acceptedType ? props.acceptedType : 'image/*,application/pdf',
    multiple: false
})

const uploading = ref(false)
const fileUploaded = ref(false)
const uploadProgress = ref(90)
const dropZone = ref<HTMLElement | undefined>() // Ref is now optional
const maxFileExceeded = ref(false)
const file = ref<File>()
const maxFileSize = 1024 * 1024 * 10 // 10MB

function onDrop(filesData: FileList | File[] | null) {
    if (filesData !== null) {
        const data = filesData[0]
        if (data && data?.size > maxFileSize) {
            maxFileExceeded.value = true
        } else {
            file.value = data
            maxFileExceeded.value = false
            uploading.value = true
            increaseProgress()
        }
    }
}

onChange((fileList) => {
    if (fileList) {
        onDrop(fileList)
    }
})

// Setup the drop zone functionality
const { isOverDropZone } = useDropZone(dropZone, {
    onDrop,
    dataTypes: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
})

const deleteFile = () => {
    uploading.value = false
    fileUploaded.value = false
    uploadProgress.value = 85
    file.value = undefined
	reset()
	emits('delete')
}
const intervalId = ref()
const increaseProgress = () => {
    if (intervalId.value !== null) {
        clearInterval(intervalId.value)
        intervalId.value = null
    }
    if (uploadProgress.value < 100) {
        const id = setInterval(() => {
            if (uploadProgress.value < 100) {
                uploadProgress.value = uploadProgress.value + 1
            }

            if (uploadProgress.value >= 100) {
                clearInterval(id)
                intervalId.value = null
                fileUploaded.value = true
				  emits('upload', file.value)
            }
        }, 100)

        intervalId.value = id
    }
}

const shortenFilename = (file: string, maxLength = 24) => {
    const lastDot = file.lastIndexOf('.')
    const ext = file.substring(lastDot)
    const name = file.substring(0, lastDot)
    return name.substring(0, maxLength) + ext
}
</script>
