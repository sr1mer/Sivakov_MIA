import { useEffect, useState } from 'react'
import { Button, Input, Select, Skeleton, Space, Table, Typography, Grid } from 'antd'
import { PlusOutlined, SearchOutlined } from '@ant-design/icons'
import { useNavigate, useSearchParams } from 'react-router-dom'
import dayjs from 'dayjs'
import { getCases } from '../../api/cases'
import StatusBadge from '../../components/StatusBadge'
import type { CaseSummary, CaseStatus } from '../../types'
import { STATUS_LABELS } from '../../types'

const { useBreakpoint } = Grid

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([v, l]) => ({ value: v, label: l }))

export default function Dashboard() {
  const navigate = useNavigate()
  const screens  = useBreakpoint()
  const isMobile = !screens.md
  const [searchParams, setSearchParams] = useSearchParams()
  const [cases,   setCases]   = useState<CaseSummary[]>([])
  const [total,   setTotal]   = useState(0)
  const [loading, setLoading] = useState(true)

  const page         = parseInt(searchParams.get('page') ?? '1', 10)
  const search       = searchParams.get('search') ?? ''
  const statusFilter = (searchParams.get('status') as CaseStatus) || undefined

  const setPage   = (p: number) =>
    setSearchParams(prev => { prev.set('page', String(p)); return prev })
  const setSearch = (v: string) =>
    setSearchParams(prev => { v ? prev.set('search', v) : prev.delete('search'); prev.set('page', '1'); return prev })
  const setStatusFilter = (v: CaseStatus | undefined) =>
    setSearchParams(prev => { v ? prev.set('status', v) : prev.delete('status'); prev.set('page', '1'); return prev })

  useEffect(() => {
    setLoading(true)
    getCases({ page, page_size: 20, search: search || undefined, status: statusFilter })
      .then(res => { setCases(res.data.items); setTotal(res.data.total) })
      .finally(() => setLoading(false))
  }, [page, statusFilter, search])

  const columns = [
    {
      title: 'Справа №', dataIndex: 'case_number', key: 'case_number', width: 140,
      render: (v: string) => (
        <Typography.Text strong style={{ color: '#1d4e8f', fontFamily: 'monospace', fontSize: 13 }}>
          {v}
        </Typography.Text>
      ),
    },
    { title: 'ПІБ', dataIndex: 'person_full_name', key: 'person_full_name' },
    ...(!isMobile ? [
      { title: 'Звання', dataIndex: 'person_rank', key: 'person_rank', width: 120 },
      { title: 'Підрозділ', dataIndex: 'unit_name', key: 'unit_name', width: 140 },
    ] : []),
    {
      title: 'Статус', dataIndex: 'status', key: 'status', width: isMobile ? 140 : 180,
      render: (s: CaseStatus) => <StatusBadge status={s} />,
    },
    ...(!isMobile ? [
      {
        title: 'Зник безвісти', dataIndex: 'disappeared_at', key: 'disappeared_at', width: 140,
        render: (d: string) => (
          <Typography.Text style={{ color: '#64748b', fontSize: 13 }}>
            {dayjs(d).format('DD.MM.YYYY')}
          </Typography.Text>
        ),
      },
      {
        title: 'Оновлено', dataIndex: 'updated_at', key: 'updated_at', width: 150,
        render: (d: string) => (
          <Typography.Text style={{ color: '#94a3b8', fontSize: 12 }}>
            {dayjs(d).format('DD.MM.YYYY HH:mm')}
          </Typography.Text>
        ),
      },
    ] : []),
  ]

  return (
    <div>
      {/* Page header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 20,
      }}>
        <div>
          <Typography.Title level={4} style={{ margin: 0, fontWeight: 700 }}>
            Список справ
          </Typography.Title>
          {!loading && (
            <Typography.Text style={{ color: '#64748b', fontSize: 13 }}>
              {total} {total === 1 ? 'справа' : total < 5 ? 'справи' : 'справ'} в системі
            </Typography.Text>
          )}
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/cases/new')}
          size={isMobile ? 'middle' : 'large'}
          style={{ fontWeight: 600 }}
        >
          {!isMobile && 'Нова справа'}
        </Button>
      </div>

      {/* Filters */}
      <div style={{
        display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap',
      }}>
        <Input
          placeholder="Пошук за ПІБ або номером"
          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          defaultValue={search}
          onPressEnter={(e) => setSearch((e.target as HTMLInputElement).value)}
          allowClear
          onClear={() => setSearch('')}
          style={{ flex: '1 1 240px', maxWidth: 340 }}
        />
        <Select
          placeholder="Фільтр за статусом"
          allowClear
          value={statusFilter}
          options={STATUS_OPTIONS}
          onChange={(v) => setStatusFilter(v as CaseStatus | undefined)}
          style={{ flex: '1 1 180px', maxWidth: 220 }}
        />
      </div>

      {/* Table or skeleton */}
      {loading ? (
        <Space direction="vertical" style={{ width: '100%' }} size={8}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} active paragraph={{ rows: 1 }} title={false}
              style={{ padding: '10px 16px', background: '#fff', borderRadius: 8 }}
            />
          ))}
        </Space>
      ) : (
        <div style={{
          background: '#fff',
          borderRadius: 10,
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,.06)',
        }}>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={cases}
            loading={false}
            pagination={{
              current: page, total, pageSize: 20,
              onChange: setPage,
              showTotal: (t) => `Всього: ${t}`,
              size: 'small',
            }}
            onRow={(r) => ({
              onClick: () => navigate(`/cases/${r.id}`),
              style: { cursor: 'pointer' },
            })}
            size={isMobile ? 'small' : 'middle'}
            locale={{ emptyText: 'Справ не знайдено' }}
          />
        </div>
      )}
    </div>
  )
}
