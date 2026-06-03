import { apiClient } from './client'
import type { Unit } from '../types'

export const getUnits = () =>
  apiClient.get<{ items: Unit[]; total: number }>('/units/')

export const createUnit = (name: string, code: string) =>
  apiClient.post<Unit>('/units/', { name, code })
