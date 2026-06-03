import axios from 'axios'
import { familyClient } from './client'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const familyLogin = (email: string, password: string) =>
  axios.post<{ access_token: string }>(`${API_URL}/family/login`, { email, password })

export const getMyCase = () => familyClient.get('/family/my-case')

export const getFamilyHistory = () => familyClient.get('/family/status-history')

export const getFamilyDocuments = () => familyClient.get('/family/documents')

export const uploadFamilyFile = (file: File) => {
  const form = new FormData()
  form.append('file', file)
  return familyClient.post('/family/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const listFamilyUploads = () => familyClient.get('/family/uploads')

export const downloadFamilyUpload = (uploadId: string) =>
  familyClient.get(`/family/uploads/${uploadId}/download`, { responseType: 'blob' })

export const deleteFamilyUpload = (uploadId: string) =>
  familyClient.delete(`/family/uploads/${uploadId}`)

export const sampleDocUrl = (filename: string) =>
  `${API_URL}/static/documents/${filename}`
