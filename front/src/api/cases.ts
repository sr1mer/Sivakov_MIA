import { apiClient } from './client'
import type { CaseDetail, CaseSummary, PaginatedResponse } from '../types'

export interface CaseFilters {
  status?: string
  unit_id?: string
  search?: string
  page?: number
  page_size?: number
}

export const getCases = (params: CaseFilters) =>
  apiClient.get<PaginatedResponse<CaseSummary>>('/cases/', { params })

export const getCase = (id: string) =>
  apiClient.get<CaseDetail>(`/cases/${id}`)

export const createCase = (data: Record<string, unknown>) =>
  apiClient.post<CaseDetail>('/cases/', data)

export const updateCase = (id: string, data: Record<string, unknown>) =>
  apiClient.patch<CaseDetail>(`/cases/${id}`, data)

export const updateCaseStatus = (
  id: string,
  new_status: string,
  comment?: string,
  is_public = false,
) =>
  apiClient.patch(`/cases/${id}/status`, { new_status, comment, is_public })

export const addFamilyMember = (case_id: string, data: Record<string, unknown>) =>
  apiClient.post(`/cases/${case_id}/family-members`, data)

export const getCaseFamilyUploads = (caseId: string) =>
  apiClient.get(`/cases/${caseId}/family-uploads`)

export const downloadCaseFamilyUpload = (caseId: string, uploadId: string) =>
  apiClient.get(`/cases/${caseId}/family-uploads/${uploadId}/download`, { responseType: 'blob' })
