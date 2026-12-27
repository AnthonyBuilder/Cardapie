export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  typescript: { strict: true, typeCheck: false },

  runtimeConfig: {
    firebaseProjectId: '',
    firebaseClientEmail: '',
    firebasePrivateKey: '',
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
    '/entrar': { ssr: false },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'Cardápio Digital',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#e63946' },
      ],
    },
  },
})
