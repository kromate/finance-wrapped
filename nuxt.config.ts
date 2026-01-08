// https://nuxt.com/docs/api/configuration/nuxt-config
import appMetaConfig from './app.meta.config'

export default defineNuxtConfig({
  app: appMetaConfig,
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  
  // Nuxt 4 uses the app directory by default
  future: {
    compatibilityVersion: 4
  },
  
  // Enable auto-imports
  imports: {
    dirs: ['app/composables/**']
  },
  
  // Modules
  modules: [
    '@nuxtjs/tailwindcss'
  ],
  
  // Tailwind CSS
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
    configPath: 'tailwind.config.js'
  }
})
