import type { ConversationRepository } from '../repositories/conversationRepository.js'
import type { MessageRepository } from '../repositories/messageRepository.js'
import { firstName, type ProductRepository } from '../repositories/productRepository.js'
import type { AuthContext } from '../types/auth.js'
import type { Conversation, ConversationRecord, ConversationSummary } from '../types/conversation.js'
import type { Conversation as Thread, Message } from '../types/message.js'
import type { Page } from '../types/product.js'
import { notFound } from '../utils/errors.js'
import { MESSAGE_NOT_FOUND, toPublicMessage } from './messageService.js'

const PREVIEW_LENGTH = 80

/**
 * Conversas sobre produto antes do pedido: o comprador tira dúvidas com o
 * produtor. Só as duas partes acessam (404 para os demais).
 */
export function createConversationService(
  conversations: ConversationRepository,
  products: ProductRepository,
  messages: MessageRepository,
  now: () => Date = () => new Date(),
) {
  function toPublic(record: ConversationRecord, userId: string): Conversation {
    const isBuyer = record.buyerId === userId
    return {
      id: record.id,
      myRole: isBuyer ? 'BUYER' : 'PRODUCER',
      product: { id: record.productId, name: record.productName, coverImageId: record.productCoverId },
      // O produtor vê o primeiro nome e a cidade do comprador; o comprador vê o
      // primeiro nome e a propriedade do produtor. Nada de e-mail ou telefone.
      other: isBuyer
        ? { firstName: firstName(record.producerName), farmName: record.farmName, city: null, state: null }
        : { firstName: firstName(record.buyerName), farmName: null, city: record.buyerCity, state: record.buyerState },
      updatedAt: record.updatedAt,
    }
  }

  async function findForParty(auth: AuthContext, id: string): Promise<ConversationRecord> {
    const record = await conversations.findById(id)
    if (!record || (record.buyerId !== auth.userId && record.producerId !== auth.userId)) {
      throw notFound('Conversa não encontrada.')
    }
    return record
  }

  return {
    /** Comprador abre (ou retoma) a conversa sobre um produto ativo. */
    async open(auth: AuthContext, productId: string): Promise<Conversation> {
      const product = await products.findById(productId)
      if (!product || product.status !== 'ACTIVE') throw notFound('Produto não encontrado.')
      const record = await conversations.findOrCreate(productId, auth.userId, product.producer.id)
      return toPublic(record, auth.userId)
    },

    async list(auth: AuthContext, page: number, pageSize: number): Promise<Page<ConversationSummary>> {
      const result = await conversations.listForUser(auth.userId, page, pageSize)
      const unread = await messages.countUnreadInConversations(
        result.items.map((r) => r.id),
        auth.userId,
      )
      const items = result.items.map((r) => ({
        ...toPublic(r, auth.userId),
        lastMessage: r.lastMessage
          ? {
              preview:
                r.lastMessage.content.length > PREVIEW_LENGTH
                  ? `${r.lastMessage.content.slice(0, PREVIEW_LENGTH)}…`
                  : r.lastMessage.content,
              fromMe: r.lastMessage.senderId === auth.userId,
              createdAt: r.lastMessage.createdAt,
            }
          : null,
        unreadMessages: unread.get(r.id) ?? 0,
      }))
      return { ...result, items }
    },

    async get(auth: AuthContext, id: string): Promise<Conversation> {
      return toPublic(await findForParty(auth, id), auth.userId)
    },

    /** Abre as mensagens e marca as recebidas como lidas. */
    async messages(auth: AuthContext, id: string): Promise<Thread> {
      const record = await findForParty(auth, id)
      await messages.markRead({ conversationId: id }, auth.userId, now())
      const items = await messages.list({ conversationId: id })
      return { items: items.map((m) => toPublicMessage(m, record.buyerId, auth.userId)), canSend: true }
    },

    async send(auth: AuthContext, id: string, content: string): Promise<Message> {
      const record = await findForParty(auth, id)
      const message = await messages.create({ conversationId: id }, auth.userId, content)
      await conversations.touch(id)
      return toPublicMessage(message, record.buyerId, auth.userId)
    },

    /** Só o autor edita ou apaga; a conversa não sobe na lista por isso. */
    async editMessage(auth: AuthContext, id: string, messageId: string, content: string): Promise<Message> {
      const record = await findForParty(auth, id)
      const message = await messages.edit({ conversationId: id }, messageId, auth.userId, content, now())
      if (!message) throw notFound(MESSAGE_NOT_FOUND)
      return toPublicMessage(message, record.buyerId, auth.userId)
    },

    async removeMessage(auth: AuthContext, id: string, messageId: string): Promise<Message> {
      const record = await findForParty(auth, id)
      const message = await messages.remove({ conversationId: id }, messageId, auth.userId, now())
      if (!message) throw notFound(MESSAGE_NOT_FOUND)
      return toPublicMessage(message, record.buyerId, auth.userId)
    },

    unreadTotal: (auth: AuthContext) => messages.countAllUnreadInConversations(auth.userId),
  }
}

export type ConversationService = ReturnType<typeof createConversationService>
