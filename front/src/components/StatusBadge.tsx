import type { CaseStatus } from '../types'
import { STATUS_LABELS } from '../types'

const DOT_COLORS: Record<CaseStatus, string> = {
  missing:        '#ef4444',
  searching:      '#f59e0b',
  prisoner:       '#8b5cf6',
  found_alive:    '#06b6d4',
  confirmed_dead: '#94a3b8',
  returned:       '#10b981',
  closed:         '#cbd5e1',
}

const BG_COLORS: Record<CaseStatus, string> = {
  missing:        'rgba(239,68,68,.1)',
  searching:      'rgba(245,158,11,.1)',
  prisoner:       'rgba(139,92,246,.1)',
  found_alive:    'rgba(6,182,212,.1)',
  confirmed_dead: 'rgba(148,163,184,.12)',
  returned:       'rgba(16,185,129,.1)',
  closed:         'rgba(203,213,225,.2)',
}

const TEXT_COLORS: Record<CaseStatus, string> = {
  missing:        '#dc2626',
  searching:      '#d97706',
  prisoner:       '#7c3aed',
  found_alive:    '#0891b2',
  confirmed_dead: '#64748b',
  returned:       '#059669',
  closed:         '#94a3b8',
}

interface Props {
  status: CaseStatus
  size?: 'small' | 'default'
}

export default function StatusBadge({ status, size = 'default' }: Props) {
  const isSmall = size === 'small'
  return (
    <span style={{
      display:        'inline-flex',
      alignItems:     'center',
      gap:            isSmall ? 5 : 6,
      padding:        isSmall ? '2px 8px' : '3px 10px',
      borderRadius:   20,
      background:     BG_COLORS[status],
      fontSize:       isSmall ? 11 : 12,
      fontWeight:     600,
      color:          TEXT_COLORS[status],
      whiteSpace:     'nowrap',
      letterSpacing:  '.01em',
    }}>
      <span style={{
        width:        isSmall ? 6 : 7,
        height:       isSmall ? 6 : 7,
        borderRadius: '50%',
        background:   DOT_COLORS[status],
        flexShrink:   0,
        boxShadow:    `0 0 0 2px ${BG_COLORS[status]}`,
      }} />
      {STATUS_LABELS[status]}
    </span>
  )
}
