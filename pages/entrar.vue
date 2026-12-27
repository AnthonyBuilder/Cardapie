<script setup lang="ts">
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth'
import { firebaseAuth } from '../utils/firebase-client'
import { LEGAL_VERSION } from '../utils/legal'

useHead({ title: 'Entrar — Cardapie' })

const route = useRoute()
const mode = ref<'login' | 'cadastro'>(route.query.modo === 'cadastro' ? 'cadastro' : 'login')
const form = reactive({ name: '', email: '', password: '' })
const error = ref('')
const loading = ref(true)
const onboarding = ref(false)
const acceptedTerms = ref(false)

function errorMessage(e: unknown): string {
  if (typeof e === 'object' && e && 'code' in e) {
    switch (e.code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password': return 'E-mail ou senha incorretos.'
      case 'auth/email-already-in-use': return 'Este e-mail já possui uma conta. Tente entrar.'
      case 'auth/invalid-email': return 'Informe um e-mail válido.'
      case 'auth/weak-password': return 'A senha não atende aos requisitos do Firebase.'
      case 'auth/popup-closed-by-user': return 'A janela do Google foi fechada antes de concluir o login.'
      case 'auth/popup-blocked': return 'Permita janelas pop-up para entrar com o Google.'
      case 'auth/account-exists-with-different-credential': return 'Já existe uma conta com este e-mail usando outro método de login.'
      case 'auth/unauthorized-domain': return 'Este domínio não está autorizado no Firebase Authentication.'
      case 'auth/operation-not-allowed': return 'Este método de login não está ativado no Firebase Authentication.'
      case 'auth/too-many-requests': return 'Muitas tentativas. Tente novamente mais tarde.'
      case 'auth/network-request-failed': return 'Não foi possível conectar ao Firebase. Verifique sua conexão.'
    }
  }
  if (typeof e === 'object' && e && 'data' in e) {
    const data = e.data
    if (typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string') return data.statusMessage
  }
  return e instanceof Error ? e.message : 'Não foi possível continuar. Tente de novo.'
}

async function finishOnboarding() {
  await $fetch('/api/auth/restaurant', { method: 'POST', body: { name: form.name, acceptedTerms: acceptedTerms.value, legalVersion: LEGAL_VERSION } })
  await navigateTo('/painel')
}

async function submit() {
  error.value = ''
  if ((onboarding.value || mode.value === 'cadastro') && !acceptedTerms.value) {
    error.value = 'Leia e aceite os termos e a política de privacidade para continuar.'
    return
  }
  loading.value = true
  try {
    if (onboarding.value) {
      await finishOnboarding()
      return
    }
    const auth = await firebaseAuth()
    const credential = mode.value === 'cadastro'
      ? await createUserWithEmailAndPassword(auth, form.email.trim(), form.password)
      : await signInWithEmailAndPassword(auth, form.email.trim(), form.password)
    const idToken = await credential.user.getIdToken()
    await signOut(auth)
    const result = await $fetch<{ needsRestaurant: boolean }>('/api/auth/session', { method: 'POST', body: { idToken } })
    if (result.needsRestaurant) {
      onboarding.value = true
      if (mode.value === 'cadastro') await finishOnboarding()
    } else await navigateTo('/painel')
  } catch (e: unknown) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

async function googleLogin() {
  error.value = ''
  loading.value = true
  try {
    const auth = await firebaseAuth()
    const credential = await signInWithPopup(auth, new GoogleAuthProvider())
    const idToken = await credential.user.getIdToken()
    await signOut(auth)
    const result = await $fetch<{ needsRestaurant: boolean }>('/api/auth/session', { method: 'POST', body: { idToken } })
    if (result.needsRestaurant) onboarding.value = true
    else await navigateTo('/painel')
  } catch (e: unknown) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

async function switchAccount() {
  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    onboarding.value = false
    form.name = ''
    form.password = ''
  } catch (e: unknown) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  try {
    const session = await $fetch<{ user: { email: string } | null; needsRestaurant: boolean }>('/api/auth/me')
    if (session.needsRestaurant) onboarding.value = true
  } catch (e: unknown) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="auth-page">
    <aside class="auth-story">
      <NuxtLink to="/" class="brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink>
      <div class="auth-story-content">
        <span class="section-kicker">SEU RESTAURANTE, MAIS PERTO</span>
        <h2>Uma boa comida merece um <em>ótimo cardápio.</em></h2>
        <p>Seu espaço para compartilhar sabores e receber pedidos de um jeito simples.</p>
        <div class="auth-decoration" aria-hidden="true"><span><AppIcon name="sparkle" /></span><span>feito para<br>dar gosto.</span></div>
      </div>
      <small>Feito para quem coloca amor à mesa.</small>
    </aside>
    <div class="auth-main">
      <NuxtLink to="/" class="brand auth-mobile-brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink>
      <form class="auth-form" @submit.prevent="submit">
      <span class="section-kicker">{{ onboarding || mode === 'cadastro' ? 'VAMOS COMEÇAR?' : 'QUE BOM TER VOCÊ DE VOLTA' }}</span>
      <h1>{{ onboarding ? 'Seu restaurante.' : mode === 'cadastro' ? 'Crie seu espaço.' : 'Bem-vindo de volta.' }}</h1>
      <p class="auth-subtitle">{{ onboarding ? 'Para terminar, conte como se chama seu restaurante.' : mode === 'cadastro' ? 'Seu cardápio digital começa aqui.' : 'Entre para cuidar do seu cardápio.' }}</p>

      <label v-if="onboarding || mode === 'cadastro'">
        Nome do restaurante
        <input v-model="form.name" type="text" required maxlength="80" autocomplete="organization" placeholder="Ex.: Pizzaria do Zé">
      </label>
      <label v-if="!onboarding">
        E-mail
        <input v-model="form.email" type="email" required autocomplete="email" placeholder="voce@exemplo.com">
      </label>
      <label v-if="!onboarding">
        Senha
        <input v-model="form.password" type="password" required minlength="8" maxlength="128"
               :autocomplete="mode === 'cadastro' ? 'new-password' : 'current-password'" placeholder="Mínimo de 8 caracteres">
      </label>

      <label v-if="onboarding || mode === 'cadastro'" class="auth-legal">
        <input v-model="acceptedTerms" type="checkbox" required>
        <span>Li e aceito os <NuxtLink to="/termos" target="_blank" rel="noopener">Termos de Uso</NuxtLink> e a <NuxtLink to="/privacidade" target="_blank" rel="noopener">Política de Privacidade</NuxtLink>.</span>
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button class="btn primary block" :disabled="loading">
        {{ loading ? 'Aguarde…' : onboarding ? 'Criar meu cardápio' : mode === 'cadastro' ? 'Criar conta' : 'Entrar' }}
      </button>

      <div v-if="!onboarding" class="auth-divider"><span>ou</span></div>
      <button v-if="!onboarding" type="button" class="btn block google-login" :disabled="loading" @click="googleLogin"><span class="google-mark" aria-hidden="true">G</span> Continuar com Google</button>
      <button v-else type="button" class="btn link block" :disabled="loading" @click="switchAccount">Sair e usar outra conta</button>

      <p v-if="!onboarding" class="muted center">
        <template v-if="mode === 'login'">Ainda não tem conta? <a href="#" @click.prevent="mode = 'cadastro'">Criar grátis</a></template>
        <template v-else>Já tem conta? <a href="#" @click.prevent="mode = 'login'">Entrar</a></template>
      </p>
      <p class="auth-legal-links"><NuxtLink to="/termos" target="_blank" rel="noopener">Termos de Uso</NuxtLink> · <NuxtLink to="/privacidade" target="_blank" rel="noopener">Privacidade</NuxtLink></p>
    </form>
    </div>
  </main>
</template>
