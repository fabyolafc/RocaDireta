#!/usr/bin/env node
// Valida a primeira linha da mensagem de commit no padrão Conventional Commits.
// Uso: node scripts/check-commit-msg.mjs <arquivo-da-mensagem> (chamado pelo Husky).
import { readFileSync } from 'node:fs'

const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert']
const PATTERN = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.{0,99}$`)

const file = process.argv[2]
if (!file) {
  console.error('Uso: node scripts/check-commit-msg.mjs <arquivo>')
  process.exit(2)
}

const firstLine = readFileSync(file, 'utf8').split(/\r?\n/)[0] ?? ''

// Commits gerados pelo próprio git (merge, revert automático, fixup) passam.
if (/^(Merge |Revert "|fixup! |squash! )/.test(firstLine)) process.exit(0)

if (!PATTERN.test(firstLine)) {
  console.error(`Mensagem fora do padrão Conventional Commits:\n  "${firstLine}"\n`)
  console.error('Formato: tipo(escopo): descrição  — até 100 caracteres na descrição')
  console.error(`Tipos aceitos: ${TYPES.join(', ')}`)
  console.error('Exemplos: feat(demands): permite encerrar demanda | fix(ai): corrige limite de iterações')
  process.exit(1)
}
