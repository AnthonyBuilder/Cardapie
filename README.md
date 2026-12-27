# cardapio-saas
Cardapio online

## Firebase

A configuração do app web está em `.env` (não versionado) e no `.env.example`; ela aponta para o projeto `cardapie-a6e64`. O `.firebaserc` também seleciona esse projeto para comandos da Firebase CLI.

Para operações do servidor com Firebase Admin, configure Application Default Credentials no ambiente ou defina `NUXT_FIREBASE_CLIENT_EMAIL` e `NUXT_FIREBASE_PRIVATE_KEY` com uma conta de serviço do mesmo projeto. Não use credenciais de conta de serviço no navegador nem as versione.
