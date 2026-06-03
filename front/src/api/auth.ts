import { apiClient } from './client'
import type { LoginResponse, TwoFASetupResponse, User } from '../types'

export const login = (email: string, password: string) =>
  apiClient.post<LoginResponse>('/auth/login', { email, password })

export const verify2fa = (temp_token: string, totp_code: string) =>
  apiClient.post<{ access_token: string; refresh_token: string }>(
    '/auth/2fa/verify', { temp_token, totp_code }
  )

export const setup2fa = () =>
  apiClient.post<TwoFASetupResponse>('/auth/2fa/setup', {})

export const enable2fa = (totp_code: string) =>
  apiClient.post<{ enabled: boolean; message: string }>('/auth/2fa/enable', { totp_code })

export const disable2fa = (password: string) =>
  apiClient.post<{ enabled: boolean }>('/auth/2fa/disable', { password })

export const getMe = () => apiClient.get<User>('/auth/me')
