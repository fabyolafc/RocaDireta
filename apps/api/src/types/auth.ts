// Tipos de domínio da autenticação. Espelham os enums do schema Prisma,
// mas ficam independentes dele para que serviços e testes não dependam
// do client gerado.

export type Role = 'PRODUCER' | 'BUYER' | 'ADMIN'

export interface ProducerProfileData {
  farmName: string
  description: string | null
  productionType: string | null
}

/** Usuário como a API o expõe ao próprio dono: nunca inclui o hash da senha. */
export interface PublicUser {
  id: string
  name: string
  email: string
  phone: string | null
  role: Role
  city: string
  state: string
  producerProfile: ProducerProfileData | null
  createdAt: Date
}

export interface UserWithPassword extends PublicUser {
  passwordHash: string
}

export interface AuthContext {
  userId: string
  role: Role
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Preenchido pelo middleware authenticate. */
      auth?: AuthContext
    }
  }
}
