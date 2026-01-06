import { ref, shallowReactive } from 'vue'

export const modalType = ref()
export const closeModalType = () => {
    modalType.value = null
    payloads.value = {}
    try {
        if (stack.value.length === 0) {
            document.documentElement.style.overflow = ''
            document.body.style.overflow = ''
            document.body.style.touchAction = ''
        }
    } catch {}
}

const capitalize = (text: string) => (text[0] ?? '').toUpperCase() + text.slice(1)
const merge = (type: string, key: string) => type + key

function spreadModals<T>(type: string, modals: Record<string, T>) {
    return Object.fromEntries(Object.entries(modals).map(([key, val]) => [merge(type, key), val]))
}
const stack = ref<string[]>([])
const payloads = ref<Record<string, any>>({})

export const closeAllExtremes = () => {
    stack.value = []
    payloads.value = {}
    modalType.value = null
    try {
        document.documentElement.style.overflow = ''
        document.body.style.overflow = ''
        document.body.style.touchAction = ''
    } catch {}
}

export const useModal = () => {
    const modals = shallowReactive({})

    const open = (id: string, payload: any = null) => {
        close(id)
        if (Object.keys(modals).includes(id)) {
            stack.value.push(id)
            try {
                // lock background scroll when any modal opens
                document.documentElement.style.overflow = 'hidden'
                document.body.style.overflow = 'hidden'
                document.body.style.touchAction = 'none'
            } catch {}
            if (payload !== null) {
                payloads.value[id] = payload
            }
        } else {
            console.warn(`Modal with id "${id}" not registered.`)
        }
    }

    const close = (id: string) => {
        const index = stack.value.findIndex((i) => i === id)
        if (index > -1) {
            stack.value.splice(index, 1)
            delete payloads.value[id]
            try {
                // restore scroll if no more modals open
                if (stack.value.length === 0) {
                    document.documentElement.style.overflow = ''
                    document.body.style.overflow = ''
                    document.body.style.touchAction = ''
                }
            } catch {}
        }
    }

    const toggle = (id: string, payload: any = null) => {
        if (stack.value.includes(id)) {
            close(id)
            closeModalType()
        } else {
            open(id, payload)
        }
    }

    function register<Key extends string>(type: string, modalObject: Record<Key, () => Promise<any>>) {
        // For dynamic imports, we need to handle the promises
        const resolvedModals = {} as Record<string, any>

        const helpers = Object.fromEntries(
            Object.keys(modalObject)
                .map((key) => ({ capitalizedKey: capitalize(key), originalKey: key }))
                .flatMap(({ capitalizedKey, originalKey }) => [
                    [`open${capitalizedKey}`, async (payload: any = null) => {
                        const fullId = merge(type, originalKey)
                        // Load the component if not already loaded
                        if (!resolvedModals[fullId]) {
                            try {
                                const componentModule = await modalObject[originalKey as Key]()
                                resolvedModals[fullId] = componentModule.default || componentModule
                            } catch (error) {
                                console.error(`Failed to load modal component ${fullId}:`, error)
                                return
                            }
                        }
                        Object.assign(modals, { [fullId]: resolvedModals[fullId] })
                        open(fullId, payload)
                    }],
                    [`close${capitalizedKey}`, () => close(merge(type, originalKey))],
                    [`toggle${capitalizedKey}`, async (payload: any = null) => {
                        const fullId = merge(type, originalKey)
                        if (stack.value.includes(fullId)) {
                            close(fullId)
                            closeModalType()
                        } else {
                            const capitalizedKey = capitalize(originalKey)
                            const openFn = helpers[`open${capitalizedKey}` as keyof typeof helpers] as (payload?: any) => Promise<void>
                            await openFn(payload)
                        }
                    }]
                ])
        ) as Record<`open${Capitalize<Key>}` | `close${Capitalize<Key>}` | `toggle${Capitalize<Key>}`, (payload?: any) => void | Promise<void>>

        const closeAll = () => {
            Object.keys(modalObject).forEach((key) => {
                const fullId = merge(type, key)
                close(fullId)
            })
        }
        return { ...helpers, closeAll }
    }

    return { stack, modals, open, close, register, closeAllExtremes, payloads }
}

export const modal = useModal()
