import { getApps, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, inMemoryPersistence, setPersistence } from 'firebase/auth'

let configured = false

export async function firebaseAuth() {
  const config = useRuntimeConfig().public
  const { firebaseApiKey, firebaseAuthDomain, firebaseProjectId, firebaseAppId, firebaseAuthEmulatorUrl } = config
  if (!firebaseApiKey || !firebaseAuthDomain || !firebaseProjectId || !firebaseAppId) {
    throw new Error('Firebase não configurado. Confira as variáveis públicas do projeto.')
  }
  const app = getApps().find((item) => item.name === 'cardapio-client') || initializeApp({
    apiKey: firebaseApiKey, authDomain: firebaseAuthDomain, projectId: firebaseProjectId, appId: firebaseAppId,
  }, 'cardapio-client')
  const auth = getAuth(app)
  if (!configured) {
    if (firebaseAuthEmulatorUrl) connectAuthEmulator(auth, firebaseAuthEmulatorUrl, { disableWarnings: true })
    await setPersistence(auth, inMemoryPersistence)
    configured = true
  }
  return auth
}
