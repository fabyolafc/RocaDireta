import type { AuthResponse, RegisterPayload, UpdateMePayload, User } from '../types/auth'
import { httpClient } from './httpClient'

export const authService = {
  register: (payload: RegisterPayload) => httpClient.post<AuthResponse>('/auth/register', payload),
  login: (email: string, password: string) =>
    httpClient.post<AuthResponse>('/auth/login', { email, password }),
  me: () => httpClient.get<{ user: User }>('/users/me'),
  updateMe: (payload: UpdateMePayload) => httpClient.patch<{ user: User }>('/users/me', payload),
  forgotPassword: (email: string) => httpClient.post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    httpClient.post<{ message: string }>('/auth/reset-password', { token, password }),
  changePassword: (currentPassword: string, newPassword: string) =>
    httpClient.patch<null>('/users/me/password', { currentPassword, newPassword }),
}
