import { apiClient } from './client'
import type { StatisticsResponse } from '../types'

export const getStatistics = () =>
  apiClient.get<StatisticsResponse>('/admin/statistics')

// ── Document Templates ──────────────────────────────────────────────────────

export const listDocTemplates = () =>
  apiClient.get('/admin/doc-templates')

export const createDocTemplate = (data: { title: string; description: string; sort_order: number; is_active: boolean }) =>
  apiClient.post('/admin/doc-templates', data)

export const updateDocTemplate = (id: string, data: Partial<{ title: string; description: string; sort_order: number; is_active: boolean }>) =>
  apiClient.patch(`/admin/doc-templates/${id}`, data)

export const deleteDocTemplate = (id: string) =>
  apiClient.delete(`/admin/doc-templates/${id}`)

export const addDocTemplatePage = (templateId: string, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return apiClient.post(`/admin/doc-templates/${templateId}/pages`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const deleteDocTemplatePage = (templateId: string, pageId: string) =>
  apiClient.delete(`/admin/doc-templates/${templateId}/pages/${pageId}`)

// ── Legislation Links ───────────────────────────────────────────────────────

export const listLegislation = () =>
  apiClient.get('/admin/legislation')

export const createLegislation = (data: { title: string; description: string; url: string; sort_order: number; is_active: boolean }) =>
  apiClient.post('/admin/legislation', data)

export const updateLegislation = (id: string, data: Partial<{ title: string; description: string; url: string; sort_order: number; is_active: boolean }>) =>
  apiClient.patch(`/admin/legislation/${id}`, data)

export const deleteLegislation = (id: string) =>
  apiClient.delete(`/admin/legislation/${id}`)
