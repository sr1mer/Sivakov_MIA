import { useEffect, useRef, useState } from 'react'
import {
  Alert, Badge, Button, Col, message, Modal, Row, Skeleton,
  Tabs, Tag, Tooltip, Typography, Upload, Grid,
} from 'antd'
import type { UploadFile } from 'antd'
import {
  ClockCircleOutlined, DeleteOutlined, DownloadOutlined,
  FileAddOutlined, FilePdfOutlined, FileTextOutlined,
  InboxOutlined, LinkOutlined, LogoutOutlined,
  PhoneOutlined, SafetyCertificateOutlined, ZoomInOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import {
  deleteFamilyUpload, downloadFamilyUpload, getFamilyDocuments,
  getFamilyHistory, getMyCase, listFamilyUploads,
  sampleDocUrl, uploadFamilyFile,
} from '../../api/family'
import { useFamilyStore } from '../../store/familyStore'
import type { CaseStatus } from '../../types'
import { STATUS_LABELS } from '../../types'

const { useBreakpoint } = Grid
const { Dragger } = Upload

const CONTACTS = [
  { name: 'Координаційний штаб (МВС)', phone: '0 800 216 216' },
  { name: 'Національна поліція',        phone: '102' },
  { name: 'Червоний Хрест України',     phone: '+380 44 247 75 80' },
  { name: 'Уповноважений ВРУ',          phone: '0 800 50 17 20' },
]

const STATUS_THEME: Record<CaseStatus, { bg: string; border: string; dot: string; text: string; label_color: string }> = {
  missing:        { bg: '#fff1f2', border: '#fecdd3', dot: '#ef4444', text: '#dc2626', label_color: '#9f1239' },
  searching:      { bg: '#fffbeb', border: '#fde68a', dot: '#f59e0b', text: '#d97706', label_color: '#78350f' },
  prisoner:       { bg: '#f5f3ff', border: '#ddd6fe', dot: '#8b5cf6', text: '#7c3aed', label_color: '#4c1d95' },
  found_alive:    { bg: '#ecfeff', border: '#a5f3fc', dot: '#06b6d4', text: '#0891b2', label_color: '#164e63' },
  confirmed_dead: { bg: '#f8fafc', border: '#e2e8f0', dot: '#94a3b8', text: '#64748b', label_color: '#334155' },
  returned:       { bg: '#f0fdf4', border: '#bbf7d0', dot: '#10b981', text: '#059669', label_color: '#14532d' },
  closed:         { bg: '#f8fafc', border: '#e2e8f0', dot: '#94a3b8', text: '#64748b', label_color: '#334155' },
}

interface CaseInfo {
  case_number: string
  person_full_name: string
  person_rank: string
  status: CaseStatus
  status_updated_at: string
  new_updates_count: number
}

interface HistoryEntry {
  new_status: CaseStatus
  new_status_label: string
  old_status_label: string
  comment: string | null
  changed_at: string
}

interface SampleDoc {
  id: string
  title: string
  description: string
  pages: string[]
}

interface LegislationItem {
  title: string
  description: string
  url: string
}

interface FamilyUploadItem {
  id: string
  original_name: string
  file_size: number
  mime_type: string
  uploaded_at: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}

function fileIcon(mime: string) {
  if (mime === 'application/pdf') return <FilePdfOutlined style={{ color: '#ef4444', fontSize: 20 }} />
  if (mime.startsWith('image/')) return <FileTextOutlined style={{ color: '#3b82f6', fontSize: 20 }} />
  return <FileTextOutlined style={{ color: '#6b7280', fontSize: 20 }} />
}

export default function FamilyCase() {
  const navigate  = useNavigate()
  const screens   = useBreakpoint()
  const isMobile  = !screens.md
  const { logout } = useFamilyStore()

  const [caseInfo,   setCaseInfo]   = useState<CaseInfo | null>(null)
  const [history,    setHistory]    = useState<HistoryEntry[]>([])
  const [loading,    setLoading]    = useState(true)
  const [sampleDocs, setSampleDocs] = useState<SampleDoc[]>([])
  const [legislation, setLegislation] = useState<LegislationItem[]>([])
  const [uploads,    setUploads]    = useState<FamilyUploadItem[]>([])
  const [uploading,  setUploading]  = useState(false)
  const [previewDoc, setPreviewDoc] = useState<{ title: string; pages: string[] } | null>(null)
  const [activeTab,  setActiveTab]  = useState('status')
  const alertShownRef = useRef(false)

  useEffect(() => {
    Promise.all([getMyCase(), getFamilyHistory()])
      .then(([c, h]) => { setCaseInfo(c.data); setHistory(h.data.items) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (activeTab === 'documents' && sampleDocs.length === 0) {
      getFamilyDocuments().then(r => {
        setSampleDocs(r.data.sample_documents)
        setLegislation(r.data.legislation)
      })
    }
    if (activeTab === 'files') {
      listFamilyUploads().then(r => setUploads(r.data))
    }
  }, [activeTab])

  const handleUpload = async (file: File) => {
    setUploading(true)
    try {
      await uploadFamilyFile(file)
      message.success('Файл завантажено')
      const r = await listFamilyUploads()
      setUploads(r.data)
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? 'Помилка завантаження')
    } finally {
      setUploading(false)
    }
    return false
  }

  const handleDownload = async (u: FamilyUploadItem) => {
    try {
      const r = await downloadFamilyUpload(u.id)
      const url = URL.createObjectURL(new Blob([r.data], { type: u.mime_type }))
      const a = document.createElement('a')
      a.href = url; a.download = u.original_name; a.click()
      URL.revokeObjectURL(url)
    } catch {
      message.error('Помилка завантаження файлу')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteFamilyUpload(id)
      setUploads(prev => prev.filter(u => u.id !== id))
      message.success('Файл видалено')
    } catch {
      message.error('Помилка видалення')
    }
  }

  const theme = caseInfo ? STATUS_THEME[caseInfo.status] : STATUS_THEME['missing']

  const statusTab = (
    <>
      {caseInfo && caseInfo.new_updates_count > 0 && !alertShownRef.current && (
        <Alert
          type="info"
          showIcon
          message={`З вашого останнього входу з'явилось ${caseInfo.new_updates_count} нове оновлення статусу`}
          style={{ marginBottom: 16, borderRadius: 12 }}
        />
      )}

      {/* Status hero card */}
      {caseInfo && (
        <div style={{
          borderRadius: 16, background: '#fff',
          border: '1px solid #e2e8f0', padding: '28px 24px',
          marginBottom: 20, boxShadow: '0 4px 12px rgba(0,0,0,.06)',
          textAlign: 'center',
        }}>
          <Typography.Title level={3} style={{ margin: '0 0 4px', fontWeight: 800 }}>
            {caseInfo.person_full_name}
          </Typography.Title>
          <Typography.Text style={{ color: '#64748b', fontSize: 14 }}>
            {caseInfo.person_rank} · Справа {caseInfo.case_number}
          </Typography.Text>

          <div style={{ margin: '24px 0' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 10,
              padding: '14px 28px', borderRadius: 50,
              background: theme.bg, border: `1px solid ${theme.border}`,
            }}>
              <span style={{
                width: 10, height: 10, borderRadius: '50%',
                background: theme.dot, flexShrink: 0,
                boxShadow: `0 0 0 3px ${theme.border}`,
              }} />
              <span style={{ fontSize: 18, fontWeight: 700, color: theme.label_color }}>
                {STATUS_LABELS[caseInfo.status]}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <ClockCircleOutlined style={{ color: '#94a3b8', fontSize: 13 }} />
            <Typography.Text style={{ color: '#94a3b8', fontSize: 13 }}>
              Оновлено: {dayjs(caseInfo.status_updated_at).format('DD.MM.YYYY о HH:mm')}
            </Typography.Text>
          </div>
        </div>
      )}

      {/* Timeline */}
      {history.length > 0 && (
        <div style={{
          background: '#fff', borderRadius: 16,
          border: '1px solid #e2e8f0', padding: '20px 24px',
          marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,.05)',
        }}>
          <Typography.Text strong style={{ fontSize: 15, display: 'block', marginBottom: 16 }}>
            Хронологія подій
          </Typography.Text>
          <div style={{ position: 'relative', paddingLeft: 24 }}>
            <div style={{
              position: 'absolute', left: 6, top: 6, bottom: 6,
              width: 2, background: '#f1f5f9', borderRadius: 2,
            }} />
            {history.map((h, i) => {
              const t = STATUS_THEME[h.new_status]
              return (
                <div key={i} style={{ position: 'relative', paddingBottom: i < history.length - 1 ? 18 : 0 }}>
                  <div style={{
                    position: 'absolute', left: -19, top: 4,
                    width: 12, height: 12, borderRadius: '50%',
                    background: t.dot, border: '2px solid #fff',
                    boxShadow: `0 0 0 2px ${t.border}`,
                  }} />
                  <div style={{
                    background: '#fafbfc', border: '1px solid #f1f5f9',
                    borderRadius: 10, padding: '10px 14px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: h.comment ? 6 : 2 }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        padding: '2px 10px', borderRadius: 20,
                        background: t.bg, border: `1px solid ${t.border}`,
                        fontSize: 12, fontWeight: 600, color: t.label_color,
                      }}>
                        {h.new_status_label}
                      </span>
                    </div>
                    {h.comment && (
                      <Typography.Text style={{ fontSize: 13, color: '#334155', display: 'block', marginBottom: 4 }}>
                        {h.comment}
                      </Typography.Text>
                    )}
                    <Typography.Text style={{ fontSize: 11, color: '#94a3b8' }}>
                      {dayjs(h.changed_at).format('DD.MM.YYYY HH:mm')}
                    </Typography.Text>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Contacts */}
      <div style={{
        background: '#fff', borderRadius: 16,
        border: '1px solid #e2e8f0', padding: '20px 24px',
        boxShadow: '0 1px 3px rgba(0,0,0,.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <PhoneOutlined style={{ color: '#1d4e8f', fontSize: 16 }} />
          <Typography.Text strong style={{ fontSize: 15 }}>Корисні контакти</Typography.Text>
        </div>
        <Row gutter={[16, 12]}>
          {CONTACTS.map(c => (
            <Col xs={24} sm={12} key={c.name}>
              <div style={{
                padding: '10px 14px', borderRadius: 10,
                background: '#f8fafc', border: '1px solid #e2e8f0',
              }}>
                <Typography.Text strong style={{ fontSize: 12, display: 'block', marginBottom: 2 }}>
                  {c.name}
                </Typography.Text>
                <Typography.Text style={{ color: '#1d4e8f', fontWeight: 600 }}>
                  {c.phone}
                </Typography.Text>
              </div>
            </Col>
          ))}
        </Row>
      </div>
    </>
  )

  const documentsTab = (
    <>
      {/* Sample documents */}
      <div style={{
        background: '#fff', borderRadius: 16,
        border: '1px solid #e2e8f0', padding: '20px 24px',
        marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <FileTextOutlined style={{ color: '#1d4e8f', fontSize: 16 }} />
          <Typography.Text strong style={{ fontSize: 15 }}>Зразки документів</Typography.Text>
        </div>
        <Typography.Text style={{ color: '#64748b', fontSize: 13, display: 'block', marginBottom: 16 }}>
          Офіційні зразки документів, які видаються сімʼям зниклих безвісти військовослужбовців
        </Typography.Text>
        {sampleDocs.length === 0 ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : (
          <Row gutter={[16, 16]}>
            {sampleDocs.map(doc => (
              <Col xs={24} sm={12} key={doc.id}>
                <div style={{
                  border: '1px solid #e2e8f0', borderRadius: 12,
                  padding: '14px 16px', background: '#fafbfc',
                  display: 'flex', flexDirection: 'column', gap: 8,
                  height: '100%',
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <Typography.Text strong style={{ fontSize: 13, lineHeight: 1.4 }}>
                      {doc.title}
                    </Typography.Text>
                    <Tag color="blue" style={{ flexShrink: 0, fontSize: 11 }}>
                      {doc.pages.length > 1 ? `${doc.pages.length} стор.` : 'зразок'}
                    </Tag>
                  </div>
                  <Typography.Text style={{ color: '#64748b', fontSize: 12, flexGrow: 1 }}>
                    {doc.description}
                  </Typography.Text>
                  <Button
                    size="small"
                    icon={<ZoomInOutlined />}
                    onClick={() => setPreviewDoc({ title: doc.title, pages: doc.pages })}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    Переглянути
                  </Button>
                </div>
              </Col>
            ))}
          </Row>
        )}
      </div>

      {/* Legislation */}
      <div style={{
        background: '#fff', borderRadius: 16,
        border: '1px solid #e2e8f0', padding: '20px 24px',
        boxShadow: '0 1px 3px rgba(0,0,0,.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <LinkOutlined style={{ color: '#1d4e8f', fontSize: 16 }} />
          <Typography.Text strong style={{ fontSize: 15 }}>Законодавство</Typography.Text>
        </div>
        <Typography.Text style={{ color: '#64748b', fontSize: 13, display: 'block', marginBottom: 16 }}>
          Нормативні акти, що регулюють права сімей зниклих безвісти військовослужбовців
        </Typography.Text>
        {legislation.length === 0 ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {legislation.map((item, i) => (
              <a
                key={i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
              >
                <div style={{
                  border: '1px solid #e2e8f0', borderRadius: 10,
                  padding: '12px 16px', background: '#fafbfc',
                  transition: 'border-color .15s, box-shadow .15s',
                  cursor: 'pointer',
                }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.borderColor = '#93c5fd'
                    ;(e.currentTarget as HTMLElement).style.boxShadow = '0 2px 8px rgba(59,130,246,.1)'
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0'
                    ;(e.currentTarget as HTMLElement).style.boxShadow = 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <LinkOutlined style={{ color: '#3b82f6', fontSize: 14, marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <Typography.Text strong style={{ fontSize: 13, color: '#1e40af', display: 'block', marginBottom: 4 }}>
                        {item.title}
                      </Typography.Text>
                      <Typography.Text style={{ color: '#64748b', fontSize: 12 }}>
                        {item.description}
                      </Typography.Text>
                    </div>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </>
  )

  const filesTab = (
    <>
      {/* Upload area */}
      <div style={{
        background: '#fff', borderRadius: 16,
        border: '1px solid #e2e8f0', padding: '20px 24px',
        marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <FileAddOutlined style={{ color: '#1d4e8f', fontSize: 16 }} />
          <Typography.Text strong style={{ fontSize: 15 }}>Завантажити документ</Typography.Text>
        </div>
        <Typography.Text style={{ color: '#64748b', fontSize: 13, display: 'block', marginBottom: 16 }}>
          Ви можете завантажити документи, що стосуються справи (JPEG, PNG, PDF, DOC, DOCX — до 10 МБ)
        </Typography.Text>
        <Dragger
          name="file"
          multiple={false}
          showUploadList={false}
          beforeUpload={handleUpload}
          disabled={uploading}
          accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx"
          style={{ borderRadius: 10 }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined style={{ color: '#1d4e8f' }} />
          </p>
          <p className="ant-upload-text">Натисніть або перетягніть файл сюди</p>
          <p className="ant-upload-hint">
            Підтримуються: зображення, PDF, Word-документи
          </p>
        </Dragger>
      </div>

      {/* File list */}
      <div style={{
        background: '#fff', borderRadius: 16,
        border: '1px solid #e2e8f0', padding: '20px 24px',
        boxShadow: '0 1px 3px rgba(0,0,0,.05)',
      }}>
        <Typography.Text strong style={{ fontSize: 15, display: 'block', marginBottom: 16 }}>
          Завантажені файли
          {uploads.length > 0 && (
            <span style={{ color: '#64748b', fontWeight: 400, marginLeft: 8, fontSize: 13 }}>
              ({uploads.length})
            </span>
          )}
        </Typography.Text>

        {uploads.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: '#94a3b8' }}>
            <InboxOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block' }} />
            <Typography.Text style={{ color: '#94a3b8' }}>Файли ще не завантажені</Typography.Text>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {uploads.map(u => (
              <div key={u.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px', borderRadius: 10,
                border: '1px solid #e2e8f0', background: '#fafbfc',
              }}>
                {fileIcon(u.mime_type)}
                <div style={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography.Text
                    strong
                    style={{ fontSize: 13, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {u.original_name}
                  </Typography.Text>
                  <Typography.Text style={{ color: '#94a3b8', fontSize: 11 }}>
                    {formatBytes(u.file_size)} · {dayjs(u.uploaded_at).format('DD.MM.YYYY HH:mm')}
                  </Typography.Text>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <Tooltip title="Завантажити">
                    <Button
                      size="small" type="text"
                      icon={<DownloadOutlined style={{ color: '#3b82f6' }} />}
                      onClick={() => handleDownload(u)}
                    />
                  </Tooltip>
                  <Tooltip title="Видалити">
                    <Button
                      size="small" type="text"
                      icon={<DeleteOutlined style={{ color: '#ef4444' }} />}
                      onClick={() => handleDelete(u.id)}
                    />
                  </Tooltip>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )

  const newUpdates = caseInfo?.new_updates_count ?? 0

  return (
    <div style={{ minHeight: '100vh', background: '#f0f4f8' }}>
      {/* Header */}
      <div style={{
        background: '#0d1f3c', padding: '0 20px', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 0 rgba(255,255,255,.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 7,
            background: 'linear-gradient(135deg,#1d4e8f,#4a9eff)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <SafetyCertificateOutlined style={{ color: '#fff', fontSize: 14 }} />
          </div>
          <Typography.Text style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>
            Повернення
          </Typography.Text>
          <Typography.Text style={{ color: 'rgba(255,255,255,.4)', fontSize: 12, marginLeft: 4 }}>
            · Портал для родичів
          </Typography.Text>
        </div>
        <Button
          type="text"
          icon={<LogoutOutlined />}
          onClick={() => { logout(); navigate('/family/login') }}
          style={{ color: 'rgba(255,255,255,.65)', fontSize: 13 }}
        >
          {!isMobile && 'Вийти'}
        </Button>
      </div>

      <div style={{ maxWidth: 720, margin: '0 auto', padding: isMobile ? '20px 16px' : '32px 20px' }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Skeleton.Button active block style={{ height: 180, borderRadius: 16 }} />
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : (
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            style={{ background: '#fff', borderRadius: 16, padding: '0 16px', boxShadow: '0 1px 4px rgba(0,0,0,.06)' }}
            items={[
              {
                key: 'status',
                label: (
                  <Badge count={newUpdates} size="small" offset={[6, -2]}>
                    <span style={{ paddingRight: newUpdates > 0 ? 8 : 0 }}>Статус</span>
                  </Badge>
                ),
                children: <div style={{ padding: '16px 0' }}>{statusTab}</div>,
              },
              {
                key: 'documents',
                label: 'Документи',
                children: <div style={{ padding: '16px 0' }}>{documentsTab}</div>,
              },
              {
                key: 'files',
                label: 'Мої файли',
                children: <div style={{ padding: '16px 0' }}>{filesTab}</div>,
              },
            ]}
          />
        )}
      </div>

      {/* Document preview modal */}
      <Modal
        open={!!previewDoc}
        title={previewDoc?.title}
        footer={null}
        onCancel={() => setPreviewDoc(null)}
        width={isMobile ? '95vw' : 720}
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto', padding: '16px 0' } }}
      >
        {previewDoc && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {previewDoc.pages.map((page, i) => (
              <div key={i}>
                {previewDoc.pages.length > 1 && (
                  <Typography.Text style={{ color: '#94a3b8', fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Сторінка {i + 1}
                  </Typography.Text>
                )}
                <img
                  src={sampleDocUrl(page)}
                  alt={`${previewDoc.title} — стор. ${i + 1}`}
                  style={{ width: '100%', borderRadius: 8, border: '1px solid #e2e8f0' }}
                />
              </div>
            ))}
            <Button
              block
              icon={<DownloadOutlined />}
              onClick={() => {
                previewDoc.pages.forEach(page => {
                  const a = document.createElement('a')
                  a.href = sampleDocUrl(page)
                  a.download = page
                  a.target = '_blank'
                  a.click()
                })
              }}
            >
              Завантажити зразок
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}
