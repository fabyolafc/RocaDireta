import { describe, expect, it } from 'vitest'

import {
  canSubmitOffer,
  canTransitionDemand,
  canTransitionInterest,
  compareDecimal,
  isAcceptingOffers,
} from '../src/domain/demandRules.js'
import { buildOpenDemandsWhere } from '../src/repositories/demandRepository.js'
import { demandSearchSchema } from '../src/schemas/demand.js'
import { todayIso } from '../src/utils/date.js'

describe('máquina de estados da demanda', () => {
  it.each([
    ['OPEN', 'CLOSED', true],
    ['OPEN', 'CANCELLED', true],
    ['CLOSED', 'OPEN', false],
    ['CLOSED', 'CANCELLED', false],
    ['CANCELLED', 'OPEN', false],
    ['CANCELLED', 'CLOSED', false],
    ['OPEN', 'OPEN', false],
  ] as const)('%s → %s: %s', (from, to, expected) => {
    expect(canTransitionDemand(from, to)).toBe(expected)
  })
})

describe('máquina de estados da oferta', () => {
  it.each([
    ['PRODUCER', 'PENDING', 'WITHDRAWN', true],
    ['PRODUCER', 'PENDING', 'ACCEPTED', false],
    ['PRODUCER', 'PENDING', 'REJECTED', false],
    ['BUYER', 'PENDING', 'ACCEPTED', true],
    ['BUYER', 'PENDING', 'REJECTED', true],
    ['BUYER', 'PENDING', 'WITHDRAWN', false],
    ['BUYER', 'REJECTED', 'ACCEPTED', false],
    ['BUYER', 'ACCEPTED', 'REJECTED', false],
    ['PRODUCER', 'ACCEPTED', 'WITHDRAWN', false],
    ['BUYER', 'WITHDRAWN', 'ACCEPTED', false],
  ] as const)('%s: %s → %s = %s', (actor, from, to, expected) => {
    expect(canTransitionInterest(actor, from, to)).toBe(expected)
  })
})

describe('isAcceptingOffers', () => {
  it('aceita no último dia do prazo e recusa no dia seguinte', () => {
    expect(isAcceptingOffers({ status: 'OPEN', neededUntil: '2026-12-11' }, '2026-12-11')).toBe(true)
    expect(isAcceptingOffers({ status: 'OPEN', neededUntil: '2026-12-11' }, '2026-12-12')).toBe(false)
  })

  it('recusa demanda encerrada mesmo dentro do prazo', () => {
    expect(isAcceptingOffers({ status: 'CLOSED', neededUntil: '2099-01-01' }, '2026-12-11')).toBe(false)
  })
})

describe('canSubmitOffer', () => {
  const demand = { status: 'OPEN', neededUntil: '2026-12-20', buyerId: 'comprador' } as const
  const base = { demand, producerId: 'produtor', existingStatus: null, existingId: null, today: '2026-12-11' }

  it('permite primeira oferta', () => {
    expect(canSubmitOffer(base)).toEqual({ ok: true })
  })

  it('recusa ofertar na própria demanda', () => {
    expect(canSubmitOffer({ ...base, producerId: 'comprador' })).toEqual({ ok: false, reason: 'OWN_DEMAND' })
  })

  it('recusa demanda vencida ou encerrada', () => {
    expect(canSubmitOffer({ ...base, today: '2026-12-21' })).toMatchObject({ reason: 'DEMAND_CLOSED' })
    expect(canSubmitOffer({ ...base, demand: { ...demand, status: 'CANCELLED' } })).toMatchObject({
      reason: 'DEMAND_CLOSED',
    })
  })

  it.each(['PENDING', 'ACCEPTED', 'REJECTED'] as const)('recusa duplicar oferta %s', (status) => {
    expect(canSubmitOffer({ ...base, existingStatus: status, existingId: 'i1' })).toEqual({
      ok: false,
      reason: 'ALREADY_OFFERED',
    })
  })

  it('permite reenviar oferta retirada reaproveitando o registro', () => {
    expect(canSubmitOffer({ ...base, existingStatus: 'WITHDRAWN', existingId: 'i1' })).toEqual({
      ok: true,
      reuseInterestId: 'i1',
    })
  })
})

describe('compareDecimal', () => {
  it.each([
    ['12.5', '12.500', 0],
    ['10', '9.999', 1],
    ['0.1', '0.10', 0],
    ['100', '1000', -1],
    ['0.001', '0', 1],
  ] as const)('%s vs %s = %s', (a, b, expected) => {
    expect(compareDecimal(a, b)).toBe(expected)
  })
})

describe('buildOpenDemandsWhere', () => {
  it('sempre exige demanda aberta e dentro do prazo', () => {
    const where = buildOpenDemandsWhere(demandSearchSchema.parse({ state: 'sp', q: 'tomate' }), '2026-12-11')

    expect(where).toEqual({
      status: 'OPEN',
      neededUntil: { gte: new Date('2026-12-11T00:00:00.000Z') },
      productName: { contains: 'tomate', mode: 'insensitive' },
      deliveryState: 'SP',
    })
  })
})

describe('todayIso (fuso de Brasília)', () => {
  it('às 22h30 de Brasília ainda é o mesmo dia, embora em UTC já seja o seguinte', () => {
    expect(todayIso(new Date('2026-12-12T01:30:00Z'))).toBe('2026-12-11')
  })
})
