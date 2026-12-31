import { describe, expect, it } from 'vitest'

import {
  allowedOrderTransitions,
  canTransitionOrder,
  everAllowedFor,
  multiplyMoney,
  producerCanCompleteAt,
  RECEIPT_DEADLINE_MS,
} from '../src/domain/orderRules.js'

describe('multiplyMoney', () => {
  it.each([
    ['10', '6.50', '65.00'],
    ['2.5', '4.20', '10.50'],
    ['0.001', '1.00', '0.00'], // 0.001 centavo arredonda para baixo
    ['2.345', '6.50', '15.24'], // 15.2425 → 15.24
    ['0.005', '1.00', '0.01'], // meio centavo arredonda para cima
    ['1.235', '1.00', '1.24'],
    ['999999999.999', '9999999999.99', '9999999999980000000.00'], // sem perda de precisão
    ['3', '0.10', '0.30'], // 0.1 * 3 em float daria 0.30000000000000004
  ])('%s × %s = %s', (quantity, price, expected) => {
    expect(multiplyMoney(quantity, price)).toBe(expected)
  })

  it('recusa entrada que não é decimal', () => {
    expect(() => multiplyMoney('1e3', '2.00')).toThrow()
    expect(() => multiplyMoney('-1', '2.00')).toThrow()
  })
})

describe('máquina de estados do pedido', () => {
  it('produtor aceita, recusa e prepara; comprador cancela e conclui', () => {
    expect(canTransitionOrder('PRODUCER', 'PENDING', 'ACCEPTED')).toBe(true)
    expect(canTransitionOrder('PRODUCER', 'PENDING', 'REJECTED')).toBe(true)
    expect(canTransitionOrder('PRODUCER', 'ACCEPTED', 'READY')).toBe(true)
    expect(canTransitionOrder('BUYER', 'PENDING', 'CANCELLED')).toBe(true)
    expect(canTransitionOrder('BUYER', 'READY', 'COMPLETED')).toBe(true)
  })

  it('pedido pronto: comprador conclui na hora; produtor, só 7 dias depois e sem aviso de não recebido', () => {
    const readyAt = new Date('2026-12-11T12:00:00Z')
    const deadline = new Date(readyAt.getTime() + RECEIPT_DEADLINE_MS)
    const order = { status: 'READY' as const, readyAt, notReceivedAt: null }
    expect(deadline.toISOString()).toBe('2026-12-18T12:00:00.000Z')
    expect(producerCanCompleteAt(order)).toEqual(deadline)

    expect(allowedOrderTransitions('BUYER', order, readyAt)).toEqual(['COMPLETED', 'CANCELLED'])
    expect(allowedOrderTransitions('PRODUCER', order, new Date(deadline.getTime() - 1))).toEqual(['CANCELLED'])
    expect(allowedOrderTransitions('PRODUCER', order, deadline)).toEqual(['COMPLETED', 'CANCELLED'])

    const reported = { ...order, notReceivedAt: readyAt }
    expect(allowedOrderTransitions('PRODUCER', reported, new Date('2027-12-11T12:00:00Z'))).toEqual(['CANCELLED'])
    expect(allowedOrderTransitions('BUYER', reported, deadline)).toEqual(['COMPLETED', 'CANCELLED'])
    // Sem a data em que ficou pronto não dá para contar o prazo: não libera.
    expect(allowedOrderTransitions('PRODUCER', { ...order, readyAt: null }, deadline)).toEqual(['CANCELLED'])
  })

  it('comprador não aceita nem prepara o próprio pedido', () => {
    expect(canTransitionOrder('BUYER', 'PENDING', 'ACCEPTED')).toBe(false)
    expect(canTransitionOrder('BUYER', 'ACCEPTED', 'READY')).toBe(false)
    expect(everAllowedFor('BUYER', 'ACCEPTED')).toBe(false)
    expect(everAllowedFor('BUYER', 'CANCELLED')).toBe(true)
  })

  it('produtor não cancela pedido ainda pendente (ele recusa)', () => {
    expect(canTransitionOrder('PRODUCER', 'PENDING', 'CANCELLED')).toBe(false)
  })

  it('não pula etapas nem volta atrás', () => {
    expect(canTransitionOrder('PRODUCER', 'PENDING', 'READY')).toBe(false)
    expect(canTransitionOrder('PRODUCER', 'ACCEPTED', 'COMPLETED')).toBe(false)
    expect(canTransitionOrder('PRODUCER', 'READY', 'ACCEPTED')).toBe(false)
  })

  it.each(['REJECTED', 'COMPLETED', 'CANCELLED'] as const)('%s é final para os dois', (status) => {
    const order = { status, readyAt: new Date(0), notReceivedAt: null }
    expect(allowedOrderTransitions('BUYER', order, new Date())).toEqual([])
    expect(allowedOrderTransitions('PRODUCER', order, new Date())).toEqual([])
  })
})
