import {
  canSubmitOffer,
  canTransitionDemand,
  canTransitionInterest,
  compareDecimal,
  isAcceptingOffers,
  type InterestActor,
} from '../domain/demandRules.js'
import { findCityInState } from '../domain/cities.js'
import type { DemandRepository, InterestWithDemand } from '../repositories/demandRepository.js'
import type { ProductRepository } from '../repositories/productRepository.js'
import type {
  CreateDemandInput,
  CreateInterestInput,
  DemandSearchInput,
  UpdateDemandInput,
  UpdateInterestInput,
} from '../schemas/demand.js'
import type { AuthContext } from '../types/auth.js'
import type { Demand, DemandRecord, Interest, InterestRecord } from '../types/demand.js'
import type { Page } from '../types/product.js'
import { todayIso } from '../utils/date.js'
import { AppError, conflict, forbidden, notFound } from '../utils/errors.js'

const DEMAND_NOT_FOUND = 'Demanda não encontrada.'
const INTEREST_NOT_FOUND = 'Oferta não encontrada.'

function fieldError(path: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [
    { path, message },
  ])
}

/** Remove dados internos (comprador) e avalia o prazo. */
function toPublicDemand(record: DemandRecord, today: string): Demand {
  const { buyerId: _omit, ...rest } = record
  return { ...rest, expired: record.status === 'OPEN' && record.neededUntil < today }
}

function toPublicInterest(record: InterestRecord): Interest {
  const { producerId: _omit, ...rest } = record
  return rest
}

export interface DemandDetail {
  demand: Demand
  isOwner: boolean
  /** Oferta do produtor que está vendo (só ele vê a própria). */
  myInterest: Interest | null
  /** Todas as ofertas: só para o comprador dono da demanda. */
  interests?: Interest[]
}

/**
 * @param today relógio injetável (AAAA-MM-DD em Brasília) para testar prazos.
 */
export function createDemandService(
  demands: DemandRepository,
  products: ProductRepository,
  today: () => string = todayIso,
) {
  async function findDemandOr404(id: string): Promise<DemandRecord> {
    const demand = await demands.findById(id)
    if (!demand) throw notFound(DEMAND_NOT_FOUND)
    return demand
  }

  /** Demanda do próprio comprador; para os demais, 404 (não revela que existe). */
  async function findOwnedDemand(auth: AuthContext, id: string): Promise<DemandRecord> {
    const demand = await demands.findById(id)
    if (!demand || demand.buyerId !== auth.userId) throw notFound(DEMAND_NOT_FOUND)
    return demand
  }

  async function assertActiveCategory(categoryId: string | null | undefined): Promise<void> {
    if (categoryId && !(await products.findActiveCategory(categoryId))) {
      throw fieldError('categoryId', 'Categoria inexistente ou desativada.')
    }
  }

  /** Nome oficial (IBGE) da cidade: "sao paulo" e "São Paulo" viram a mesma. */
  function officialCity(state: string, city: string): string {
    const official = findCityInState(state, city)
    if (!official) throw fieldError('deliveryCity', 'Escolha uma cidade da UF selecionada.')
    return official
  }

  function assertNotPast(neededUntil: string | undefined): void {
    if (neededUntil && neededUntil < today()) {
      throw fieldError('neededUntil', 'A data limite não pode estar no passado.')
    }
  }

  /** Contato liberado só entre as partes, e só depois do aceite. */
  async function withContact(interest: Interest, otherPartyId: string): Promise<Interest> {
    if (interest.status !== 'ACCEPTED') return interest
    const contact = await demands.findContact(otherPartyId)
    return contact ? { ...interest, contact } : interest
  }

  return {
    // ----------------------------------------------------------------- demandas

    async create(auth: AuthContext, input: CreateDemandInput): Promise<Demand> {
      await assertActiveCategory(input.categoryId)
      assertNotPast(input.neededUntil)
      const record = await demands.create(auth.userId, {
        productName: input.productName,
        categoryId: input.categoryId ?? null,
        quantity: input.quantity,
        unit: input.unit,
        maxPrice: input.maxPrice ?? null,
        neededUntil: input.neededUntil,
        frequency: input.frequency,
        deliveryCity: officialCity(input.deliveryState, input.deliveryCity),
        deliveryState: input.deliveryState,
        notes: input.notes || null,
      })
      return toPublicDemand(record, today())
    },

    async search(filters: DemandSearchInput): Promise<Page<Demand>> {
      const now = today()
      const page = await demands.searchOpen(filters, now)
      return { ...page, items: page.items.map((d) => toPublicDemand(d, now)) }
    },

    async listMine(auth: AuthContext, page: number, pageSize: number): Promise<Page<Demand>> {
      const now = today()
      const result = await demands.listByBuyer(auth.userId, page, pageSize)
      return { ...result, items: result.items.map((d) => toPublicDemand(d, now)) }
    },

    async getDetail(auth: AuthContext, id: string): Promise<DemandDetail> {
      const demand = await findDemandOr404(id)
      const now = today()
      const isOwner = demand.buyerId === auth.userId
      const mine =
        auth.role === 'PRODUCER' ? await demands.findInterestFor(id, auth.userId) : null

      // Demanda encerrada ou vencida só aparece para o dono e para quem já ofertou.
      if (!isOwner && !mine && !isAcceptingOffers(demand, now)) throw notFound(DEMAND_NOT_FOUND)

      const detail: DemandDetail = {
        demand: toPublicDemand(demand, now),
        isOwner,
        myInterest: mine ? await withContact(toPublicInterest(mine), demand.buyerId) : null,
      }
      if (isOwner) {
        const all = await demands.listInterestsForDemand(id)
        detail.interests = await Promise.all(
          all.map((i) => withContact(toPublicInterest(i), i.producerId)),
        )
      }
      return detail
    },

    async update(auth: AuthContext, id: string, input: UpdateDemandInput): Promise<Demand> {
      const current = await findOwnedDemand(auth, id)
      const { status, ...fields } = input

      if (status) {
        if (Object.keys(fields).length > 0) {
          throw fieldError('status', 'Mude o status separadamente da edição dos dados.')
        }
        if (!canTransitionDemand(current.status, status) || !(await demands.closeIfOpen(id, status))) {
          throw conflict('Esta demanda já foi encerrada.')
        }
        return toPublicDemand(await findDemandOr404(id), today())
      }

      await assertActiveCategory(fields.categoryId)
      assertNotPast(fields.neededUntil)
      // Cidade e UF andam juntas: a cidade precisa ser da UF (nova ou atual).
      const { deliveryCity, deliveryState, ...rest } = fields
      const state = deliveryState ?? current.deliveryState
      const location =
        deliveryCity !== undefined || deliveryState !== undefined
          ? { deliveryState: state, deliveryCity: officialCity(state, deliveryCity ?? current.deliveryCity) }
          : {}
      const updated = await demands.updateIfOpen(id, {
        ...rest,
        ...location,
        ...(fields.notes !== undefined ? { notes: fields.notes || null } : {}),
      })
      if (!updated) throw conflict('Só é possível editar demandas abertas.')
      return toPublicDemand(updated, today())
    },

    /** "Excluir" cancela: preserva o histórico de ofertas. */
    async cancel(auth: AuthContext, id: string): Promise<Demand> {
      const current = await findOwnedDemand(auth, id)
      if (!canTransitionDemand(current.status, 'CANCELLED') || !(await demands.closeIfOpen(id, 'CANCELLED'))) {
        throw conflict('Esta demanda já foi encerrada.')
      }
      return toPublicDemand(await findDemandOr404(id), today())
    },

    // ------------------------------------------------------------------ ofertas

    async submitOffer(auth: AuthContext, demandId: string, input: CreateInterestInput): Promise<Interest> {
      const demand = await findDemandOr404(demandId)
      const existing = await demands.findInterestFor(demandId, auth.userId)

      const eligibility = canSubmitOffer({
        demand,
        producerId: auth.userId,
        existingStatus: existing?.status ?? null,
        existingId: existing?.id ?? null,
        today: today(),
      })
      if (!eligibility.ok) {
        switch (eligibility.reason) {
          case 'OWN_DEMAND':
            throw forbidden('Você não pode ofertar na própria demanda.')
          case 'DEMAND_CLOSED':
            throw conflict('Esta demanda não está recebendo ofertas.')
          case 'ALREADY_OFFERED':
            throw conflict('Você já enviou uma oferta para esta demanda. Edite a oferta existente.')
        }
      }

      if (compareDecimal(input.quantityOffered, demand.quantity) > 0) {
        throw fieldError('quantityOffered', 'A quantidade não pode passar do que o comprador pediu.')
      }
      if (input.productId) {
        const product = await products.findById(input.productId)
        if (!product || product.producer.id !== auth.userId || product.status !== 'ACTIVE') {
          throw fieldError('productId', 'Escolha um dos seus produtos ativos.')
        }
      }

      const data = {
        quantityOffered: input.quantityOffered,
        priceOffered: input.priceOffered,
        message: input.message || null,
        productId: input.productId ?? null,
      }
      if (eligibility.reuseInterestId) {
        const resubmitted = await demands.resubmitIfWithdrawn(eligibility.reuseInterestId, data)
        if (!resubmitted) throw conflict('Sua oferta mudou de status. Recarregue a página.')
        return toPublicInterest(resubmitted)
      }
      return toPublicInterest(await demands.createInterest(demandId, auth.userId, data))
    },

    async listOffersForDemand(auth: AuthContext, demandId: string): Promise<Interest[]> {
      await findOwnedDemand(auth, demandId)
      const all = await demands.listInterestsForDemand(demandId)
      return Promise.all(all.map((i) => withContact(toPublicInterest(i), i.producerId)))
    },

    async listMyOffers(
      auth: AuthContext,
      page: number,
      pageSize: number,
    ): Promise<Page<Interest & { demand: Demand }>> {
      const now = today()
      const result = await demands.listInterestsByProducer(auth.userId, page, pageSize)
      const items = await Promise.all(
        result.items.map(async ({ demand, ...interest }: InterestWithDemand) => ({
          ...(await withContact(toPublicInterest(interest), demand.buyerId)),
          demand: toPublicDemand(demand, now),
        })),
      )
      return { ...result, items }
    },

    async updateOffer(auth: AuthContext, interestId: string, input: UpdateInterestInput): Promise<Interest> {
      const interest = await demands.findInterest(interestId)
      if (!interest) throw notFound(INTEREST_NOT_FOUND)
      const demand = await findDemandOr404(interest.demandId)

      const actor: InterestActor | null =
        interest.producerId === auth.userId ? 'PRODUCER' : demand.buyerId === auth.userId ? 'BUYER' : null
      // Quem não é parte da oferta não descobre que ela existe.
      if (!actor) throw notFound(INTEREST_NOT_FOUND)

      const { status, expectedUpdatedAt, ...values } = input

      if (status) {
        const allowedForActor = actor === 'PRODUCER' ? ['WITHDRAWN'] : ['ACCEPTED', 'REJECTED']
        if (!allowedForActor.includes(status)) throw forbidden()
        if (!canTransitionInterest(actor, interest.status, status)) {
          throw conflict('Esta oferta não pode mais mudar para esse status.')
        }

        if (status === 'ACCEPTED') {
          if (!isAcceptingOffers(demand, today())) throw conflict('Esta demanda não está mais aberta.')
          const ok = await demands.acceptInterest(
            interestId,
            demand.id,
            expectedUpdatedAt ? new Date(expectedUpdatedAt) : undefined,
          )
          if (!ok) {
            throw conflict('A oferta ou a demanda mudou enquanto você decidia. Recarregue e confira os valores.')
          }
        } else if (!(await demands.transitionInterest(interestId, interest.status, status))) {
          throw conflict('Esta oferta mudou de status. Recarregue a página.')
        }

        const updated = await demands.findInterest(interestId)
        if (!updated) throw notFound(INTEREST_NOT_FOUND)
        return withContact(toPublicInterest(updated), actor === 'BUYER' ? updated.producerId : demand.buyerId)
      }

      // Edição de valores: só o produtor, com a oferta pendente e a demanda aberta.
      if (actor !== 'PRODUCER') throw forbidden()
      if (!isAcceptingOffers(demand, today())) throw conflict('Esta demanda não está mais aberta.')
      if (values.quantityOffered && compareDecimal(values.quantityOffered, demand.quantity) > 0) {
        throw fieldError('quantityOffered', 'A quantidade não pode passar do que o comprador pediu.')
      }
      const updated = await demands.updateIfPending(interestId, {
        ...values,
        ...(values.message !== undefined ? { message: values.message || null } : {}),
      })
      if (!updated) throw conflict('Só é possível editar ofertas pendentes.')
      return toPublicInterest(updated)
    },
  }
}

export type DemandService = ReturnType<typeof createDemandService>
