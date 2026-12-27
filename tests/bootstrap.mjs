// Permite importar "../utils/menu" (sem extensão), como o Nitro faz, ao rodar os testes direto no Node.
import { register } from 'node:module'
register('./loader.mjs', import.meta.url)
