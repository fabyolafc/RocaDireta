#!/usr/bin/env node
// Copia .agents/agents e .agents/skills para .claude/, onde o Claude Code procura.
//
// A fonte de verdade é .agents/. As cópias em .claude/ são geradas e ficam no
// .gitignore. Copia item por item para não apagar o que já vive só em .claude/
// (ex.: .claude/skills/validar-codigo).
// Uso (na raiz): npm run agents:sync — rode de novo após editar .agents/.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

for (const pasta of ['agents', 'skills']) {
  const origem = path.join(raiz, '.agents', pasta)
  const destino = path.join(raiz, '.claude', pasta)
  if (!existsSync(origem)) continue

  mkdirSync(destino, { recursive: true })

  for (const item of readdirSync(origem)) {
    const alvo = path.join(destino, item)
    rmSync(alvo, { recursive: true, force: true })
    cpSync(path.join(origem, item), alvo, { recursive: true })
    console.log(`.claude/${pasta}/${item} <- .agents/${pasta}/${item}`)
  }
}
