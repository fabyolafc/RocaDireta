import type { AuthResponse, RegisterPayload, UpdateMePayload, User } from '../types/auth'
import { httpClient } from './httpClient'

export const authService = {
  register: (payload: RegisterPayload) => httpClient.post<AuthResponse>('/auth/register', payload),
  login: (email: string, password: string) =>
    httpClient.post<AuthResponse>('/auth/login', { email, password }),
  me: () => httpClient.get<{ user: User }>('/users/me'),
  updateMe: (payload: UpdateMePayload) => httpClient.patch<{ user: User }>('/users/me', payload),
}
