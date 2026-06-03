import { useEffect, useState } from 'react'
import {
  Button, Card, Checkbox, Col, Divider, Form,
  Input, message, Modal, Row, Select, Skeleton, Space, Tag, Typography,
} from 'antd'
import {
  ArrowLeftOutlined, PlusOutlined, UserOutlined,
  EnvironmentOutlined, CalendarOutlined, EditOutlined, DownloadOutlined, FileOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import dayjs from 'dayjs'
import { addFamilyMember, getCase, getCaseFamilyUploads, downloadCaseFamilyUpload, updateCase, updateCaseStatus } from '../../api/cases'
import StatusBadge from '../../components/StatusBadge'
import CaseTimeline from '../../components/CaseTimeline'
import type { CaseDetail as CaseDetailType, CaseStatus } from '../../types'
import { ALLOWED_TRANSITIONS, STATUS_LABELS } from '../../types'

interface FamilyUpload {
  id: string
  family_member_name: string
  family_member_relation: string
  original_name: string
  file_size: number
  mime_type: string
  uploaded_at: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

export default function CaseDetail() {
  const { id }    = useParams<{ id: string }>()
  const navigate  = useNavigate()
  const [caseData, setCaseData] = useState<CaseDetailType | null>(null)
  const [loading,  setLoading]  = useState(true)
  const [uploads,  setUploads]  = useState<FamilyUpload[]>([])
  const [statusForm] = Form.useForm()
  const [editForm]   = Form.useForm()
  const [familyForm] = Form.useForm()
  const [familyModal, setFamilyModal] = useState(false)
  const [editMode,    setEditMode]    = useState(false)

  const load = async () => {
    if (!id) return
    setLoading(true)
    try {
      const [caseRes, uploadsRes] = await Promise.all([getCase(id), getCaseFamilyUploads(id)])
      setCaseData(caseRes.data)
      setUploads(uploadsRes.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const handleStatusChange = async (values: { new_status: CaseStatus; comment?: string; is_public?: boolean }) => {
    if (!id) return
    try {
      await updateCaseStatus(id, values.new_status, values.comment, values.is_public ?? false)
      message.success('Статус оновлено')
      statusForm.resetFields()
      await load()
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      message.error(msg ?? 'Помилка оновлення статусу')
    }
  }

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!id) return
    try {
      await updateCase(id, values)
      message.success('Збережено')
      setEditMode(false)
      await load()
    } catch {
      message.error('Помилка збереження')
    }
  }

  const handleAddFamily = async (values: Record<string, unknown>) => {
    if (!id) return
    try {
      await addFamilyMember(id, values)
      message.success('Члена сім\'ї додано')
      familyForm.resetFields()
      setFamilyModal(false)
      await load()
    } catch {
      message.error('Помилка. Можливо, email вже зареєстровано.')
    }
  }

  const handleDownloadUpload = async (uploadId: string, filename: string) => {
    if (!id) return
    try {
      const res = await downloadCaseFamilyUpload(id, uploadId)
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      message.error('Помилка завантаження файлу')
    }
  }

  if (loading) return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <Skeleton active paragraph={{ rows: 1 }} style={{ marginBottom: 20 }} />
      <Row gutter={24}>
        <Col xs={24} lg={14}>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Col>
        <Col xs={24} lg={10}>
          <Skeleton active paragraph={{ rows: 4 }} />
        </Col>
      </Row>
    </div>
  )

  if (!caseData) return (
    <Typography.Text type="danger">Справу не знайдено</Typography.Text>
  )

  const allowedNext = ALLOWED_TRANSITIONS[caseData.status] ?? []

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      {/* Page header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        marginBottom: 20, flexWrap: 'wrap',
      }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/dashboard')}
          style={{ color: '#64748b' }}
        >
          Назад
        </Button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Typography.Title level={4} style={{ margin: 0, fontWeight: 700 }}>
              Справа {caseData.case_number}
            </Typography.Title>
            <StatusBadge status={caseData.status} />
          </div>
          <Typography.Text style={{ color: '#64748b', fontSize: 12 }}>
            Відкрито {dayjs(caseData.created_at).format('DD.MM.YYYY')}
          </Typography.Text>
        </div>
      </div>

      <Row gutter={[20, 20]}>
        {/* Left column */}
        <Col xs={24} lg={14}>

          {/* Person card */}
          <Card
            style={{ marginBottom: 16 }}
            title={
              <Space size={8}>
                <UserOutlined style={{ color: '#1d4e8f' }} />
                <span>Дані особи</span>
              </Space>
            }
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
              {[
                { label: 'ПІБ',               value: caseData.person_full_name },
                { label: 'Звання',             value: caseData.person_rank },
                { label: 'Дата народження',    value: caseData.person_dob ? dayjs(caseData.person_dob).format('DD.MM.YYYY') : '—' },
                { label: 'Позивний',           value: caseData.person_call_sign ?? '—' },
                { label: 'Підрозділ',          value: caseData.unit_name },
              ].map(({ label, value }) => (
                <div key={label}>
                  <Typography.Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', display: 'block' }}>
                    {label}
                  </Typography.Text>
                  <Typography.Text style={{ fontSize: 14, color: '#1a2332', fontWeight: 500 }}>
                    {value}
                  </Typography.Text>
                </div>
              ))}
            </div>
          </Card>

          {/* Circumstances card */}
          <Card
            title={
              <Space size={8}>
                <EnvironmentOutlined style={{ color: '#1d4e8f' }} />
                <span>Обставини</span>
              </Space>
            }
            extra={
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => setEditMode(!editMode)}
                style={{ color: editMode ? '#ef4444' : '#64748b' }}
              >
                {editMode ? 'Скасувати' : 'Редагувати'}
              </Button>
            }
            style={{ marginBottom: 16 }}
          >
            {editMode ? (
              <Form form={editForm} layout="vertical" onFinish={handleEdit}
                initialValues={{
                  circumstances:     caseData.circumstances,
                  last_contact_info: caseData.last_contact_info,
                  documents_notes:   caseData.documents_notes,
                  notes:             caseData.notes,
                }}
              >
                <Form.Item name="circumstances" label="Обставини">
                  <Input.TextArea rows={3} />
                </Form.Item>
                <Form.Item name="last_contact_info" label="Останній зв'язок">
                  <Input.TextArea rows={2} />
                </Form.Item>
                <Form.Item name="documents_notes" label="Нотатки по документах">
                  <Input.TextArea rows={2} />
                </Form.Item>
                <Form.Item name="notes" label="Внутрішні нотатки">
                  <Input.TextArea rows={2} />
                </Form.Item>
                <Button type="primary" htmlType="submit">Зберегти</Button>
              </Form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <EnvironmentOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                    <Typography.Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>Місце</Typography.Text>
                  </div>
                  <Typography.Text>{caseData.disappeared_place}</Typography.Text>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <CalendarOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                    <Typography.Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>Дата</Typography.Text>
                  </div>
                  <Typography.Text>{dayjs(caseData.disappeared_at).format('DD.MM.YYYY HH:mm')}</Typography.Text>
                </div>
                {caseData.circumstances && (
                  <div>
                    <Typography.Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', display: 'block', marginBottom: 4 }}>Обставини</Typography.Text>
                    <Typography.Text style={{ whiteSpace: 'pre-wrap' }}>{caseData.circumstances}</Typography.Text>
                  </div>
                )}
                {caseData.last_contact_info && (
                  <div>
                    <Typography.Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', display: 'block', marginBottom: 4 }}>Останній зв'язок</Typography.Text>
                    <Typography.Text>{caseData.last_contact_info}</Typography.Text>
                  </div>
                )}
                {caseData.notes && (
                  <div style={{
                    padding: '10px 12px', borderRadius: 8,
                    background: '#fffbeb', border: '1px solid #fde68a',
                  }}>
                    <Typography.Text style={{ fontSize: 11, color: '#92400e', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', display: 'block', marginBottom: 4 }}>Внутрішні нотатки</Typography.Text>
                    <Typography.Text style={{ color: '#78350f' }}>{caseData.notes}</Typography.Text>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Timeline */}
          <Card title={<Typography.Text strong>Хронологія статусів</Typography.Text>}>
            <CaseTimeline history={caseData.status_history} />
          </Card>
        </Col>

        {/* Right column */}
        <Col xs={24} lg={10}>

          {/* Status change */}
          <Card
            title={<Typography.Text strong>Змінити статус</Typography.Text>}
            style={{ marginBottom: 16 }}
          >
            {allowedNext.length === 0 ? (
              <div style={{
                padding: '12px 16px', borderRadius: 8,
                background: '#f8fafc', border: '1px solid #e2e8f0',
                textAlign: 'center',
              }}>
                <Typography.Text style={{ color: '#94a3b8' }}>Справа в термінальному стані</Typography.Text>
              </div>
            ) : (
              <Form form={statusForm} layout="vertical" onFinish={handleStatusChange}>
                <Form.Item name="new_status" label="Новий статус" rules={[{ required: true }]}>
                  <Select
                    options={allowedNext.map(s => ({ value: s, label: STATUS_LABELS[s] }))}
                    placeholder="Оберіть статус"
                    size="large"
                  />
                </Form.Item>
                <Form.Item name="comment" label="Коментар">
                  <Input.TextArea rows={2} placeholder="Необов'язково" />
                </Form.Item>
                <Form.Item name="is_public" valuePropName="checked" style={{ marginBottom: 8 }}>
                  <Checkbox>Публічний коментар (видимий родичам)</Checkbox>
                </Form.Item>
                <Button type="primary" htmlType="submit" block style={{ height: 40 }}>
                  Змінити статус
                </Button>
              </Form>
            )}
          </Card>

          {/* Family members */}
          <Card
            title={<Typography.Text strong>Члени сім'ї</Typography.Text>}
            extra={
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={() => setFamilyModal(true)}
                type="text"
                style={{ color: '#1d4e8f', fontWeight: 600 }}
              >
                Додати
              </Button>
            }
            style={{ marginBottom: 16 }}
          >
            {caseData.family_members.length === 0 ? (
              <div style={{
                padding: '16px', textAlign: 'center',
                borderRadius: 8, background: '#f8fafc',
                border: '1px dashed #e2e8f0',
              }}>
                <Typography.Text style={{ color: '#94a3b8', fontSize: 13 }}>
                  Не додано жодного члена сім'ї
                </Typography.Text>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {caseData.family_members.map(m => (
                  <div key={m.id} style={{
                    padding: '10px 12px', borderRadius: 8,
                    background: '#f8fafc', border: '1px solid #e2e8f0',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                      <Typography.Text strong style={{ fontSize: 13 }}>{m.full_name}</Typography.Text>
                      <Tag style={{ fontSize: 11, margin: 0 }}>{m.relation}</Tag>
                    </div>
                    <Typography.Text style={{ color: '#64748b', fontSize: 12 }}>{m.email}</Typography.Text>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Family uploads */}
          <Card title={<Typography.Text strong>Файли від сім'ї</Typography.Text>}>
            {uploads.length === 0 ? (
              <div style={{
                padding: '16px', textAlign: 'center',
                borderRadius: 8, background: '#f8fafc',
                border: '1px dashed #e2e8f0',
              }}>
                <Typography.Text style={{ color: '#94a3b8', fontSize: 13 }}>
                  Сім'я ще не завантажила жодного файлу
                </Typography.Text>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {uploads.map(u => (
                  <div key={u.id} style={{
                    padding: '10px 12px', borderRadius: 8,
                    background: '#f8fafc', border: '1px solid #e2e8f0',
                    display: 'flex', alignItems: 'center', gap: 10,
                  }}>
                    <FileOutlined style={{ color: '#64748b', fontSize: 18, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Typography.Text
                        style={{ fontSize: 13, fontWeight: 500, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        title={u.original_name}
                      >
                        {u.original_name}
                      </Typography.Text>
                      <Typography.Text style={{ color: '#94a3b8', fontSize: 11 }}>
                        {u.family_member_name} ({u.family_member_relation}) · {formatBytes(u.file_size)} · {dayjs(u.uploaded_at).format('DD.MM.YYYY HH:mm')}
                      </Typography.Text>
                    </div>
                    <Button
                      type="text"
                      size="small"
                      icon={<DownloadOutlined />}
                      onClick={() => handleDownloadUpload(u.id, u.original_name)}
                      style={{ color: '#1d4e8f', flexShrink: 0 }}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Add family modal */}
      <Modal
        title="Додати члена сім'ї"
        open={familyModal}
        onCancel={() => setFamilyModal(false)}
        footer={null}
        width={480}
      >
        <Form form={familyForm} layout="vertical" onFinish={handleAddFamily} style={{ marginTop: 16 }}>
          <Form.Item name="full_name" label="ПІБ" rules={[{ required: true }]}>
            <Input size="large" />
          </Form.Item>
          <Form.Item name="relation" label="Ступінь спорідненості" rules={[{ required: true }]}>
            <Input size="large" placeholder="дружина / мати / батько" />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input size="large" />
          </Form.Item>
          <Form.Item name="password" label="Пароль" rules={[{ required: true, min: 8 }]}>
            <Input.Password size="large" />
          </Form.Item>
          <Form.Item name="notify_email" valuePropName="checked" initialValue={true}>
            <Checkbox>Надсилати email-сповіщення</Checkbox>
          </Form.Item>
          <Divider style={{ margin: '12px 0' }} />
          <Button type="primary" htmlType="submit" block size="large" style={{ fontWeight: 600 }}>
            Додати члена сім'ї
          </Button>
        </Form>
      </Modal>
    </div>
  )
}
