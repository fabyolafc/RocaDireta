/**
 * Dados dos Termos de uso e da Política de privacidade, num lugar só.
 * TERMS_VERSION precisa ser igual a CURRENT_TERMS_VERSION da API
 * (apps/api/src/domain/legal.ts): é a versão gravada no aceite do cadastro.
 */
export const TERMS_VERSION = '2026-12-23'

/** Responsável (controladora) pelos dados pessoais. */
export const CONTROLLER_NAME = 'Fabyola Campos'

/** Canal para pedidos sobre dados pessoais e dúvidas sobre os termos. */
export const CONTACT_EMAIL = 'fabyolacampos.dev@gmail.com'

const versionFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })

export const TERMS_VERSION_LABEL = versionFormat.format(new Date(`${TERMS_VERSION}T00:00:00Z`))
