import { describe, expect, it } from 'vitest'

import { hashPassword, verifyPassword } from '../src/utils/password.js'

describe('hash de senha', () => {
  it('confere a senha correta e recusa a errada', async () => {
    const hash = await hashPassword('minha-senha-123')

    expect(await verifyPassword('minha-senha-123', hash)).toBe(true)
    expect(await verifyPassword('minha-senha-124', hash)).toBe(false)
  })

  it('gera hashes diferentes para a mesma senha (salt aleatório)', async () => {
    const [a, b] = await Promise.all([hashPassword('igual'), hashPassword('igual')])

    expect(a).not.toBe(b)
  })

  it('recusa hash em formato desconhecido sem lançar erro', async () => {
    expect(await verifyPassword('x', 'texto-puro')).toBe(false)
    expect(await verifyPassword('x', 'scrypt$1$2$3$abc$def')).toBe(false)
  })
})
