import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'

export default [
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    ...pluginVue.configs['flat/essential'],
    {
        files: ['**/*.{js,ts,vue}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parser: vueParser,
            parserOptions: {
                parser: tseslint.parser,
            },
            globals: {
                // Browser globals
                window: 'readonly',
                document: 'readonly',
                navigator: 'readonly',
                console: 'readonly',
                fetch: 'readonly',
                URL: 'readonly',
                FileReader: 'readonly',
                Blob: 'readonly',
                setTimeout: 'readonly',
                clearTimeout: 'readonly',
                setInterval: 'readonly',
                clearInterval: 'readonly',
                HTMLElement: 'readonly',
                HTMLIFrameElement: 'readonly',
                HTMLTextAreaElement: 'readonly',
                Event: 'readonly',
                // Node globals
                process: 'readonly',
                module: 'readonly',
                require: 'readonly',
                __dirname: 'readonly',
                // Nuxt auto-imports
                defineEventHandler: 'readonly',
                getQuery: 'readonly',
                createError: 'readonly',
                navigateTo: 'readonly',
                useRoute: 'readonly',
                useRouter: 'readonly',
                ref: 'readonly',
                computed: 'readonly',
                watch: 'readonly',
                onMounted: 'readonly',
                nextTick: 'readonly',
                defineProps: 'readonly',
                defineEmits: 'readonly',
                withDefaults: 'readonly',
                definePageMeta: 'readonly',
                useFetch: 'readonly',
                useAsyncData: 'readonly',
                useHead: 'readonly',
                useSeoMeta: 'readonly',
            }
        },
        rules: {
            // TypeScript
            '@typescript-eslint/no-var-requires': 'off',
            '@typescript-eslint/no-empty-function': 'off',
            '@typescript-eslint/ban-ts-comment': 'off',
            '@typescript-eslint/no-non-null-assertion': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unused-vars': 'off',

            // Vue
            'vue/no-v-html': 'off',
            'vue/one-component-per-file': 'off',
            'vue/require-v-for-key': 'off',
            'vue/no-v-for-template-key': 'off',
            'vue/max-attributes-per-line': 'off',
            'vue/first-attribute-linebreak': 'off',
            'vue/html-closing-bracket-newline': 'off',
            'vue/no-v-model-argument': 'off',
            'vue/no-multiple-template-root': 'off',
            'vue/no-template-shadow': 'off',
            'vue/multi-word-component-names': 'off',
            'vue/no-mutating-props': 'off',

            // General
            'no-console': 'off',
            'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
            'no-tabs': 'off',
            'no-unused-expressions': 'off',
            'no-unused-vars': 'off',
            'no-prototype-builtins': 'off',
            'no-var': 'error',
            'no-mixed-spaces-and-tabs': ['error', 'smart-tabs'],
            'semi': ['error', 'never'],
            'prefer-const': 'error',
            'arrow-parens': ['error', 'always'],
            'no-return-assign': 'off',
            'curly': 'off',
            'require-await': 'off',
        }
    },
    {
        ignores: [
            'node_modules/**',
            '.nuxt/**',
            '.output/**',
            'dist/**',
        ]
    }
]
