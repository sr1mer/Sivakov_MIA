import { useEffect, useState } from 'react'
import {
  Alert, Card, Col, Progress, Row, Skeleton, Statistic, Table, Tag, Typography,
} from 'antd'
import {
  TeamOutlined, FileSearchOutlined, CheckCircleOutlined, ClockCircleOutlined,
} from '@ant-design/icons'
import { getStatistics } from '../../api/admin'
import { STATUS_LABELS } from '../../types'
import type { StatisticsResponse, UnitStats, CaseStatus } from '../../types'

const STATUS_ORDER: CaseStatus[] = [
  'missing', 'searching', 'prisoner', 'found_alive', 'confirmed_dead', 'returned', 'closed',
]

const STATUS_COLOR: Record<CaseStatus, string> = {
  missing:        '#ef4444',
  searching:      '#f59e0b',
  prisoner:       '#8b5cf6',
  found_alive:    '#06b6d4',
  confirmed_dead: '#94a3b8',
  returned:       '#10b981',
  closed:         '#cbd5e1',
}

interface StatCard {
  title: string
  value: number | string
  icon: React.ReactNode
  gradient: string
  valueColor?: string
  suffix?: string
}

function GradientCard({ title, value, icon, gradient, valueColor, suffix }: StatCard) {
  return (
    <div style={{
      borderRadius: 14,
      padding: '20px 22px',
      background: gradient,
      position: 'relative',
      overflow: 'hidden',
      minHeight: 110,
    }} className="stat-card">
      <div style={{
        position: 'absolute', right: -10, top: -10,
        width: 72, height: 72, borderRadius: '50%',
        background: 'rgba(255,255,255,.12)',
      }} />
      <div style={{
        fontSize: 28, color: 'rgba(255,255,255,.4)',
        marginBottom: 8,
      }}>
        {icon}
      </div>
      <div style={{
        fontSize: 30, fontWeight: 800,
        color: valueColor ?? '#fff',
        lineHeight: 1.1,
      }}>
        {value}{suffix && <span style={{ fontSize: 14, fontWeight: 500, marginLeft: 4 }}>{suffix}</span>}
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,.75)', marginTop: 4, fontWeight: 500 }}>
        {title}
      </div>
    </div>
  )
}

const unitColumns = [
  { title: 'Підрозділ', dataIndex: 'unit_name', key: 'unit_name' },
  {
    title: 'Всього', dataIndex: 'total', key: 'total', width: 80,
    render: (v: number) => <Typography.Text strong>{v}</Typography.Text>,
  },
  {
    title: 'Активних', dataIndex: 'active', key: 'active', width: 95,
    render: (v: number) => <Tag color="blue">{v}</Tag>,
  },
  {
    title: 'Закрито', dataIndex: 'closed', key: 'closed', width: 85,
    render: (v: number) => <Tag color="default">{v}</Tag>,
  },
]

const trendColumns = [
  { title: 'Місяць', dataIndex: 'month', key: 'month', width: 100 },
  {
    title: 'Відкрито', dataIndex: 'created', key: 'created', width: 95,
    render: (v: number) => v > 0 ? <Tag color="red">+{v}</Tag> : <span>—</span>,
  },
  {
    title: 'Закрито', dataIndex: 'closed', key: 'closed', width: 90,
    render: (v: number) => v > 0 ? <Tag color="green">−{v}</Tag> : <span>—</span>,
  },
]

export default function Statistics() {
  const [data,    setData]    = useState<StatisticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(false)

  useEffect(() => {
    getStatistics()
      .then(r => setData(r.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div>
      <Skeleton active paragraph={{ rows: 2 }} style={{ marginBottom: 24 }} />
      <Row gutter={16} style={{ marginBottom: 24 }}>
        {[1, 2, 3, 4].map(i => (
          <Col key={i} xs={12} sm={6}>
            <Skeleton.Button active block style={{ height: 110, borderRadius: 14 }} />
          </Col>
        ))}
      </Row>
      <Skeleton active />
    </div>
  )

  if (error || !data) return (
    <Alert type="error" message="Не вдалося завантажити статистику" showIcon />
  )

  const activeCases   = data.total_cases - (data.cases_by_status['closed'] ?? 0)
  const returnedCases = (data.cases_by_status['returned'] ?? 0) + (data.cases_by_status['found_alive'] ?? 0)

  const statCards: StatCard[] = [
    {
      title: 'Всього справ',
      value: data.total_cases,
      icon: <FileSearchOutlined />,
      gradient: 'linear-gradient(135deg, #1d4e8f 0%, #2563eb 100%)',
    },
    {
      title: 'Активних справ',
      value: activeCases,
      icon: <ClockCircleOutlined />,
      gradient: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
    },
    {
      title: 'Повернулись',
      value: returnedCases,
      icon: <CheckCircleOutlined />,
      gradient: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    },
    {
      title: 'Родичів у системі',
      value: data.total_family_members,
      icon: <TeamOutlined />,
      gradient: 'linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)',
    },
  ]

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Typography.Title level={4} style={{ margin: '0 0 2px', fontWeight: 700 }}>
          Статистика системи
        </Typography.Title>
        <Typography.Text style={{ color: '#64748b', fontSize: 13 }}>
          Зведені показники по всіх підрозділах
        </Typography.Text>
      </div>

      {/* Gradient stat cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {statCards.map(card => (
          <Col key={card.title} xs={12} sm={6}>
            <GradientCard {...card} />
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {/* Status breakdown */}
        <Col xs={24} lg={12}>
          <Card
            title={<Typography.Text strong>Розподіл за статусами</Typography.Text>}
            style={{ height: '100%' }}
          >
            {STATUS_ORDER.map(status => {
              const count = data.cases_by_status[status] ?? 0
              const pct   = data.total_cases > 0 ? Math.round((count / data.total_cases) * 100) : 0
              return (
                <div key={status} style={{ marginBottom: 12 }}>
                  <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center', marginBottom: 4,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: STATUS_COLOR[status], display: 'inline-block',
                      }} />
                      <Typography.Text style={{ fontSize: 13 }}>{STATUS_LABELS[status]}</Typography.Text>
                    </div>
                    <Typography.Text strong style={{ fontSize: 13 }}>
                      {count}
                      <Typography.Text style={{ color: '#94a3b8', fontWeight: 400, fontSize: 11 }}>
                        {' '}({pct}%)
                      </Typography.Text>
                    </Typography.Text>
                  </div>
                  <Progress
                    percent={pct}
                    strokeColor={STATUS_COLOR[status]}
                    trailColor="#f1f5f9"
                    showInfo={false}
                    size="small"
                  />
                </div>
              )
            })}
            {data.cases_without_family > 0 && (
              <Alert
                style={{ marginTop: 16, borderRadius: 8 }}
                type="warning" showIcon
                message={`${data.cases_without_family} справ без зареєстрованих родичів`}
              />
            )}
          </Card>
        </Col>

        {/* Extra metrics */}
        <Col xs={24} lg={12}>
          <Card
            title={<Typography.Text strong>Додаткові показники</Typography.Text>}
            style={{ height: '100%' }}
          >
            <div style={{
              display: 'flex', flexDirection: 'column', gap: 20,
            }}>
              <div style={{
                padding: '18px 20px', borderRadius: 12,
                background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                border: '1px solid #bae6fd',
              }}>
                <Statistic
                  title={<span style={{ color: '#0369a1', fontSize: 12, fontWeight: 600 }}>
                    Середній час відкритої справи
                  </span>}
                  value={data.avg_days_open}
                  suffix="днів"
                  valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                />
              </div>
              <div style={{
                padding: '18px 20px', borderRadius: 12,
                background: data.cases_without_family > 0
                  ? 'linear-gradient(135deg, #fff7ed, #ffedd5)'
                  : 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
                border: `1px solid ${data.cases_without_family > 0 ? '#fed7aa' : '#bbf7d0'}`,
              }}>
                <Statistic
                  title={<span style={{
                    color: data.cases_without_family > 0 ? '#c2410c' : '#166534',
                    fontSize: 12, fontWeight: 600,
                  }}>
                    Справ без контакту з родиною
                  </span>}
                  value={data.cases_without_family}
                  valueStyle={{
                    color: data.cases_without_family > 0 ? '#ea580c' : '#16a34a',
                    fontWeight: 700,
                  }}
                />
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title={<Typography.Text strong>По підрозділах</Typography.Text>}>
            <Table<UnitStats>
              rowKey="unit_id"
              columns={unitColumns}
              dataSource={data.cases_by_unit}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Немає даних' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title={<Typography.Text strong>Динаміка (останні 12 місяців)</Typography.Text>}>
            <Table
              rowKey="month"
              columns={trendColumns}
              dataSource={data.monthly_trend}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Немає даних' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}
