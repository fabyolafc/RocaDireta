import { compareDecimal } from '../domain/demandRules.js'
import {
  allowedOrderTransitions,
  canTransitionOrder,
  everAllowedFor,
  multiplyMoney,
  producerCanCompleteAt,
  type OrderActor,
} from '../domain/orderRules.js'
import type { DemandRepository } from '../repositories/demandRepository.js'
import type { MessageRepository } from '../repositories/messageRepository.js'
import type { OrderRepository, StockEffect } from '../repositories/orderRepository.js'
import type { ProductRepository } from '../repositories/productRepository.js'
import type { CreateOrderInput, NotReceivedInput, OrderListInput, UpdateOrderStatusInput } from '../schemas/order.js'
import type { AuthContext } from '../types/auth.js'
import type { Order, OrderDetail, OrderRecord, OrderStatus } from '../types/order.js'
import type { Page } from '../types/product.js'
import { AppError, conflict, forbidden, notFound } from '../utils/errors.js'

const ORDER_NOT_FOUND = 'Pedido não encontrado.'

function fieldError(path: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [
    { path, message },
  ])
}

function actorOf(order: OrderRecord, userId: string): OrderActor | null {
  if (order.buyerId === userId) return 'BUYER'
  if (order.producerId === userId) return 'PRODUCER'
  return null
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

/** Por que o produtor ainda não pode concluir um pedido pronto. */
function cannotCompleteMessage(order: OrderRecord): string {
  if (order.notReceivedAt) {
    return 'O comprador avisou que não recebeu o pedido. Combinem pela conversa: agora só ele pode confirmar o recebimento.'
  }
  const since = producerCanCompleteAt(order)
  const wait = since ? ` Se ele não responder, você pode concluir a partir de ${dateTime.format(since)}.` : ''
  return `O comprador precisa confirmar que recebeu.${wait}`
}

function toPublicOrder(order: OrderRecord, actor: OrderActor, now: Date): Order {
  const { buyerId: _b, producerId: _p, stockReserved: _s, readyAt: _r, ...rest } = order
  return {
    ...rest,
    myRole: actor,
    producerCanCompleteAt: producerCanCompleteAt(order),
    allowedTransitions: allowedOrderTransitions(actor, order, now),
  }
}

/** Total válido para o banco: maior que zero e com até 12 dígitos inteiros. */
function checkedTotal(quantity: string, unitPrice: string): string {
  const total = multiplyMoney(quantity, unitPrice)
  if (compareDecimal(total, '0.01') < 0) {
    throw fieldError('quantity', 'Quantidade pequena demais: o total precisa ser de pelo menos R$ 0,01.')
  }
  if (compareDecimal(total, '999999999999.99') > 0) {
    throw fieldError('quantity', 'O total do pedido passa do limite permitido.')
  }
  return total
}

/** Efeito no estoque: só pedidos do catálogo mexem no estoque do produto. */
function stockEffect(order: OrderRecord, to: OrderStatus): StockEffect {
  if (order.productId === null || order.interestId !== null) return 'none'
  if (order.status === 'PENDING' && to === 'ACCEPTED') return 'reserve'
  if (to === 'CANCELLED') return 'release'
  return 'none'
}

export function createOrderService(
  orders: OrderRepository,
  products: ProductRepository,
  demands: DemandRepository,
  messages: MessageRepository,
  now: () => Date = () => new Date(),
) {
  /** Pedido de quem participa; para os demais, 404 (não revela que existe). */
  async function findForParty(auth: AuthContext, id: string): Promise<{ order: OrderRecord; actor: OrderActor }> {
    const order = await orders.findById(id)
    const actor = order ? actorOf(order, auth.userId) : null
    if (!order || !actor) throw notFound(ORDER_NOT_FOUND)
    return { order, actor }
  }

  async function detail(order: OrderRecord, actor: OrderActor): Promise<OrderDetail> {
    const events = await orders.listEvents(order.id)
    const result: OrderDetail = {
      ...toPublicOrder(order, actor, now()),
      events: events.map((e) => ({
        status: e.status,
        actor: e.actorId === order.buyerId ? 'BUYER' : 'PRODUCER',
        note: e.note,
        notReceived: e.notReceived,
        createdAt: e.createdAt,
      })),
    }
    // Contato da outra parte só depois que o produtor aceitou o pedido.
    if (events.some((e) => e.status === 'ACCEPTED')) {
      const contact = await demands.findContact(actor === 'BUYER' ? order.producerId : order.buyerId)
      if (contact) result.contact = contact
    }
    return result
  }

  return {
    async create(auth: AuthContext, input: CreateOrderInput): Promise<OrderDetail> {
      if ('productId' in input) {
        const product = await products.findById(input.productId)
        if (!product || product.status !== 'ACTIVE') throw notFound('Produto não encontrado.')
        if (product.producer.id === auth.userId) throw forbidden('Você não pode pedir o próprio produto.')
        if (input.deliveryMethod === 'DELIVERY' && !product.deliveryAvailable) {
          throw fieldError('deliveryMethod', 'Este produtor não faz entrega deste produto.')
        }
        if (input.deliveryMethod === 'PICKUP' && !product.pickupAvailable) {
          throw fieldError('deliveryMethod', 'Este produto não está disponível para retirada.')
        }
        if (compareDecimal(input.quantity, product.quantity) > 0) {
          throw fieldError('quantity', `A quantidade passa do disponível (${product.quantity}).`)
        }
        const order = await orders.create({
          buyerId: auth.userId,
          producerId: product.producer.id,
          productId: product.id,
          interestId: null,
          productName: product.name,
          unit: product.unit,
          quantity: input.quantity,
          // Preço e total vêm do servidor, nunca do cliente.
          unitPrice: product.price,
          totalPrice: checkedTotal(input.quantity, product.price),
          deliveryMethod: input.deliveryMethod,
          notes: input.notes || null,
          status: 'PENDING',
        })
        return detail(order, 'BUYER')
      }

      // A partir de uma oferta aceita: só o comprador dono da demanda.
      const interest = await demands.findInterest(input.interestId)
      const demand = interest ? await demands.findById(interest.demandId) : null
      if (!interest || !demand || demand.buyerId !== auth.userId) throw notFound('Oferta não encontrada.')
      if (interest.status !== 'ACCEPTED') throw conflict('Só uma oferta aceita pode virar pedido.')

      const order = await orders.create({
        buyerId: auth.userId,
        producerId: interest.producerId,
        productId: interest.product?.id ?? null,
        interestId: interest.id,
        productName: interest.product?.name ?? demand.productName,
        unit: demand.unit,
        quantity: interest.quantityOffered,
        unitPrice: interest.priceOffered,
        totalPrice: checkedTotal(interest.quantityOffered, interest.priceOffered),
        deliveryMethod: input.deliveryMethod,
        notes: input.notes || null,
        // Preço e quantidade já foram aceitos pelas duas partes na oferta.
        status: 'ACCEPTED',
      })
      return detail(order, 'BUYER')
    },

    async list(auth: AuthContext, filters: OrderListInput): Promise<Page<Order & { unreadMessages: number }>> {
      const role = auth.role === 'PRODUCER' ? 'PRODUCER' : 'BUYER'
      const page = await orders.listForUser(auth.userId, role, filters)
      const unread = await messages.countUnread(
        page.items.map((o) => o.id),
        auth.userId,
      )
      return {
        ...page,
        items: page.items.map((o) => ({ ...toPublicOrder(o, role, now()), unreadMessages: unread.get(o.id) ?? 0 })),
      }
    },

    async get(auth: AuthContext, id: string): Promise<OrderDetail> {
      const { order, actor } = await findForParty(auth, id)
      return detail(order, actor)
    },

    async updateStatus(auth: AuthContext, id: string, input: UpdateOrderStatusInput): Promise<OrderDetail> {
      const { order, actor } = await findForParty(auth, id)
      if (!everAllowedFor(actor, input.status)) {
        throw forbidden(actor === 'BUYER' ? 'Só o produtor pode fazer isso.' : 'Só o comprador pode fazer isso.')
      }
      if (!canTransitionOrder(actor, order.status, input.status)) {
        throw conflict('Este pedido não pode mudar para esse status agora.')
      }

      const at = now()
      const producerCompletes = actor === 'PRODUCER' && input.status === 'COMPLETED'
      if (producerCompletes && !allowedOrderTransitions(actor, order, at).includes('COMPLETED')) {
        throw conflict(cannotCompleteMessage(order))
      }

      const result = await orders.transition({
        id,
        from: order.status,
        to: input.status,
        actorId: auth.userId,
        note: input.note || null,
        stock: stockEffect(order, input.status),
        at,
        // O aviso pode chegar entre a conferência acima e a gravação.
        unlessNotReceived: producerCompletes,
      })
      if (result === 'NO_STOCK') {
        throw conflict('Estoque insuficiente para aceitar este pedido. Atualize o estoque ou recuse o pedido.')
      }
      if (result === 'STATUS_CHANGED') throw conflict('O pedido mudou de status. Recarregue a página.')

      const updated = await orders.findById(id)
      if (!updated) throw notFound(ORDER_NOT_FOUND)
      return detail(updated, actor)
    },

    /** O pedido continua pronto, mas o produtor deixa de poder concluir sozinho. */
    async reportNotReceived(auth: AuthContext, id: string, input: NotReceivedInput): Promise<OrderDetail> {
      const { order, actor } = await findForParty(auth, id)
      if (actor !== 'BUYER') throw forbidden('Só o comprador pode fazer isso.')
      if (order.notReceivedAt) throw conflict('Você já avisou que não recebeu este pedido.')
      if (order.status !== 'READY') throw conflict('Só é possível avisar quando o pedido está pronto.')
      if (!(await orders.reportNotReceived({ id, actorId: auth.userId, note: input.note || null, at: now() }))) {
        throw conflict('O pedido mudou de status. Recarregue a página.')
      }
      const updated = await orders.findById(id)
      if (!updated) throw notFound(ORDER_NOT_FOUND)
      return detail(updated, actor)
    },
  }
}

export type OrderService = ReturnType<typeof createOrderService>
