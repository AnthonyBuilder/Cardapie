export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  typescript: { strict: true, typeCheck: false },

  runtimeConfig: {
    firebaseProjectId: '',
    firebaseClientEmail: '',
    firebasePrivateKey: '',
    mercadoPagoAccessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN || process.env.NUXT_MERCADO_PAGO_ACCESS_TOKEN || '',
    mercadoPagoPublicKey: process.env.MERCADO_PAGO_PUBLIC_KEY || process.env.NUXT_MERCADO_PAGO_PUBLIC_KEY || '',
    mercadoPagoWebhookKey: process.env.MERCADO_PAGO_WEBHOOK_KEY || process.env.NUXT_MERCADO_PAGO_WEBHOOK_KEY || '',
    public: {
      firebaseApiKey: '',
      firebaseAuthDomain: '',
      firebaseProjectId: '',
      firebaseAppId: '',
      firebaseAuthEmulatorUrl: '',
    },
  },

  // o painel é só para quem está logado: renderiza no navegador
  routeRules: {
    '/painel': { ssr: false },
    '/painel/**': { ssr: false },
    '/entrar': { ssr: false },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'Cardápie',
      link: [{ rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon.png' }],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#e63946' },
      ],
    },
  },
})
