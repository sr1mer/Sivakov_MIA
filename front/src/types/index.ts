export type UserRole = 'unit_officer' | 'search_officer'

export type CaseStatus =
  | 'missing'
  | 'searching'
  | 'prisoner'
  | 'found_alive'
  | 'confirmed_dead'
  | 'returned'
  | 'closed'

export const STATUS_LABELS: Record<CaseStatus, string> = {
  missing:        'Зник безвісти',
  searching:      'В розшуку',
  prisoner:       'У полоні',
  found_alive:    'Знайдений живим',
  confirmed_dead: 'Підтверджено загибель',
  returned:       'Повернувся',
  closed:         'Справу закрито',
}

export const STATUS_COLORS: Record<CaseStatus, string> = {
  missing:        'red',
  searching:      'orange',
  prisoner:       'purple',
  found_alive:    'cyan',
  confirmed_dead: 'default',
  returned:       'green',
  closed:         'default',
}

export const ALLOWED_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  missing:        ['searching', 'prisoner', 'found_alive', 'confirmed_dead'],
  searching:      ['prisoner', 'found_alive', 'confirmed_dead'],
  prisoner:       ['returned', 'confirmed_dead'],
  found_alive:    ['returned'],
  confirmed_dead: ['closed'],
  returned:       ['closed'],
  closed:         [],
}

export interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  unit_id: string | null
  is_active: boolean
  totp_enabled: boolean
}

export interface LoginResponse {
  access_token?: string
  refresh_token?: string
  token_type: string
  expires_in: number
  requires_2fa: boolean
  temp_token?: string
}

export interface TwoFASetupResponse {
  secret: string
  qr_uri: string
}

export interface Unit {
  id: string
  name: string
  code: string
  created_at: string
}

export interface FamilyMemberBrief {
  id: string
  full_name: string
  relation: string
  email: string
  notify_email: boolean
}

export interface StatusHistoryEntry {
  id: string
  old_status: CaseStatus
  new_status: CaseStatus
  comment: string | null
  is_public: boolean
  changed_by_name: string
  changed_at: string
}

export interface CaseSummary {
  id: string
  case_number: string
  person_full_name: string
  person_rank: string
  unit_id: string
  unit_name: string
  status: CaseStatus
  disappeared_at: string
  updated_at: string
}

export interface CaseDetail extends CaseSummary {
  created_by: string
  person_dob: string | null
  person_call_sign: string | null
  disappeared_place: string
  circumstances: string
  last_contact_info: string | null
  documents_notes: string | null
  notes: string | null
  created_at: string
  status_history: StatusHistoryEntry[]
  family_members: FamilyMemberBrief[]
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages?: number
}

export interface UnitStats {
  unit_id: string
  unit_name: string
  total: number
  active: number
  closed: number
}

export interface MonthlyTrend {
  month: string
  created: number
  closed: number
}

export interface StatisticsResponse {
  total_cases: number
  cases_by_status: Record<CaseStatus, number>
  cases_by_unit: UnitStats[]
  monthly_trend: MonthlyTrend[]
  total_family_members: number
  cases_without_family: number
  avg_days_open: number
}
