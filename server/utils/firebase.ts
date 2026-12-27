import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

function firebaseAdmin() {
  const existing = getApps().find((app) => app.name === 'cardapio')
  if (existing) return existing

  const config = useRuntimeConfig()
  const projectId = config.firebaseProjectId || config.public.firebaseProjectId
  if (!projectId) throw createError({ statusCode: 500, statusMessage: 'Projeto Firebase não configurado.' })
  if (config.firebaseProjectId && config.public.firebaseProjectId && config.firebaseProjectId !== config.public.firebaseProjectId) {
    throw createError({ statusCode: 500, statusMessage: 'Os projetos Firebase do servidor e do navegador não coincidem.' })
  }
  const email = config.firebaseClientEmail
  const key = config.firebasePrivateKey
  if (!!email !== !!key) throw createError({ statusCode: 500, statusMessage: 'Credenciais Firebase incompletas.' })

  const credential = email && key
    ? cert({ projectId, clientEmail: email, privateKey: key.replace(/\\n/g, '\n') })
    : applicationDefault()
  return initializeApp({ projectId, credential }, 'cardapio')
}

export const getAdminAuth = () => getAuth(firebaseAdmin())
export const getAdminFirestore = () => getFirestore(firebaseAdmin())
