import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Os prompts ficam versionados em apps/api/prompts. Este arquivo está em
// src/ai (ou dist/ai após o build): dois níveis acima é apps/api.
const PROMPTS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../prompts')

/** Trocar a versão é uma mudança de comportamento: rode os evals antes. */
export const ASSISTANT_PROMPT_VERSION = 'assistente.v1'

export interface Prompt {
  version: string
  text: string
}

export function loadAssistantPrompt(version: string = ASSISTANT_PROMPT_VERSION): Prompt {
  return { version, text: readFileSync(resolve(PROMPTS_DIR, `${version}.md`), 'utf8') }
}
