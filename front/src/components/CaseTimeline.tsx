import { Typography } from 'antd'
import { SwapRightOutlined, LockOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import StatusBadge from './StatusBadge'
import type { StatusHistoryEntry, CaseStatus } from '../types'

interface Props {
  history: StatusHistoryEntry[]
}

const DOT: Record<CaseStatus, string> = {
  missing:        '#ef4444',
  searching:      '#f59e0b',
  prisoner:       '#8b5cf6',
  found_alive:    '#06b6d4',
  confirmed_dead: '#94a3b8',
  returned:       '#10b981',
  closed:         '#cbd5e1',
}

export default function CaseTimeline({ history }: Props) {
  if (!history.length) return (
    <Typography.Text type="secondary">Немає змін статусу</Typography.Text>
  )

  return (
    <div style={{ position: 'relative', paddingLeft: 28 }}>
      {/* vertical line */}
      <div style={{
        position: 'absolute', left: 8, top: 6, bottom: 6,
        width: 2, background: 'linear-gradient(to bottom, #e2e8f0 0%, #f1f5f9 100%)',
        borderRadius: 2,
      }} />

      {history.map((h, i) => (
        <div key={h.id} style={{
          position: 'relative',
          paddingBottom: i < history.length - 1 ? 20 : 0,
        }}>
          {/* dot */}
          <div style={{
            position: 'absolute', left: -23, top: 3,
            width: 14, height: 14, borderRadius: '50%',
            background: DOT[h.new_status],
            border: '2px solid #fff',
            boxShadow: `0 0 0 2px ${DOT[h.new_status]}33`,
            flexShrink: 0,
          }} />

          <div style={{
            background: '#fafbfc',
            border: '1px solid #f1f5f9',
            borderRadius: 10,
            padding: '10px 14px',
          }}>
            {/* transition line */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: h.comment ? 8 : 4 }}>
              <StatusBadge status={h.old_status} size="small" />
              <SwapRightOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
              <StatusBadge status={h.new_status} size="small" />
              {!h.is_public && (
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  fontSize: 11, color: '#94a3b8', fontWeight: 500,
                }}>
                  <LockOutlined style={{ fontSize: 10 }} />
                  внутрішнє
                </span>
              )}
            </div>

            {h.comment && (
              <Typography.Text style={{
                display: 'block', fontSize: 13, color: '#334155',
                marginBottom: 6, lineHeight: 1.5,
              }}>
                {h.comment}
              </Typography.Text>
            )}

            <Typography.Text style={{ fontSize: 11, color: '#94a3b8' }}>
              {h.changed_by_name} · {dayjs(h.changed_at).format('DD.MM.YYYY HH:mm')}
            </Typography.Text>
          </div>
        </div>
      ))}
    </div>
  )
}
