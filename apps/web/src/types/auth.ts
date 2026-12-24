export type Role = 'PRODUCER' | 'BUYER' | 'ADMIN'

export interface User {
  id: string
  name: string
  email: string
  phone: string | null
  role: Role
  city: string
  state: string
  createdAt: string
  /** Foto de perfil (GET /avatars/:id); null sem foto. */
  avatarId: string | null
  producerProfile: {
    farmName: string
    description: string | null
    productionType: string | null
    /** Frase curta exibida junto ao nome da propriedade. */
    slogan: string | null
  } | null
}

export interface AuthResponse {
  token: string
  user: User
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
  phone?: string
  city: string
  state: string
  role: 'PRODUCER' | 'BUYER'
  producerProfile?: {
    farmName: string
    productionType?: string
    slogan?: string
  }
  /** Concordância com os Termos de uso e a Política de privacidade (a API exige true). */
  acceptTerms: true
}

/** Limite do slogan do produtor (o mesmo da API). */
export const MAX_SLOGAN_LENGTH = 80

export const ROLE_LABELS: Record<Role, string> = {
  PRODUCER: 'Produtor',
  BUYER: 'Comprador',
  ADMIN: 'Administrador',
}

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const

/** Edição dos próprios dados (e-mail, senha e tipo de conta não mudam aqui). */
export interface UpdateMePayload {
  name?: string
  /** Vazio apaga o telefone. */
  phone?: string
  city?: string
  state?: string
  producerProfile?: { farmName?: string; description?: string; productionType?: string; slogan?: string }
}
