import { useEffect, useState } from 'react'
import {
  Button, Col, Form, Input, InputNumber, message, Modal,
  Popconfirm, Row, Space, Switch, Table, Tag, Tooltip, Typography, Upload,
} from 'antd'
import {
  DeleteOutlined, EditOutlined, FileImageOutlined,
  LinkOutlined, PlusOutlined, UploadOutlined,
} from '@ant-design/icons'
import {
  addDocTemplatePage, createDocTemplate, createLegislation,
  deleteDocTemplate, deleteDocTemplatePage, deleteLegislation,
  listDocTemplates, listLegislation,
  updateDocTemplate, updateLegislation,
} from '../../api/admin'
import { sampleDocUrl } from '../../api/family'

interface DocPage {
  id: string
  filename: string
  page_order: number
}

interface DocTemplate {
  id: string
  title: string
  description: string
  sort_order: number
  is_active: boolean
  pages: DocPage[]
}

interface Legislation {
  id: string
  title: string
  description: string
  url: string
  sort_order: number
  is_active: boolean
}

export default function DocumentsAdmin() {
  const [templates, setTemplates] = useState<DocTemplate[]>([])
  const [legislation, setLegislation] = useState<Legislation[]>([])
  const [loadingT, setLoadingT] = useState(true)
  const [loadingL, setLoadingL] = useState(true)

  const [tmplModal, setTmplModal]       = useState<{ open: boolean; record?: DocTemplate }>({ open: false })
  const [legModal, setLegModal]         = useState<{ open: boolean; record?: Legislation }>({ open: false })
  const [pagesModal, setPagesModal]     = useState<{ open: boolean; record?: DocTemplate }>({ open: false })

  const [tmplForm] = Form.useForm()
  const [legForm]  = Form.useForm()

  const fetchTemplates = async () => {
    setLoadingT(true)
    try {
      const r = await listDocTemplates()
      setTemplates(r.data)
    } finally {
      setLoadingT(false)
    }
  }

  const fetchLegislation = async () => {
    setLoadingL(true)
    try {
      const r = await listLegislation()
      setLegislation(r.data)
    } finally {
      setLoadingL(false)
    }
  }

  useEffect(() => {
    fetchTemplates()
    fetchLegislation()
  }, [])

  // ── Templates CRUD ─────────────────────────────────────────────────────────

  const openTmplModal = (record?: DocTemplate) => {
    tmplForm.resetFields()
    if (record) tmplForm.setFieldsValue(record)
    else tmplForm.setFieldsValue({ sort_order: templates.length, is_active: true })
    setTmplModal({ open: true, record })
  }

  const saveTmpl = async () => {
    const values = await tmplForm.validateFields()
    try {
      if (tmplModal.record) {
        await updateDocTemplate(tmplModal.record.id, values)
        message.success('Оновлено')
      } else {
        await createDocTemplate(values)
        message.success('Створено')
      }
      setTmplModal({ open: false })
      fetchTemplates()
    } catch {
      message.error('Помилка збереження')
    }
  }

  const deleteTmpl = async (id: string) => {
    try {
      await deleteDocTemplate(id)
      message.success('Видалено')
      fetchTemplates()
    } catch {
      message.error('Помилка видалення')
    }
  }

  const toggleTmplActive = async (record: DocTemplate, val: boolean) => {
    try {
      await updateDocTemplate(record.id, { is_active: val })
      setTemplates(prev => prev.map(t => t.id === record.id ? { ...t, is_active: val } : t))
    } catch {
      message.error('Помилка')
    }
  }

  // ── Pages management ───────────────────────────────────────────────────────

  const openPagesModal = (record: DocTemplate) => {
    setPagesModal({ open: true, record: templates.find(t => t.id === record.id) ?? record })
  }

  const handlePageUpload = async (file: File) => {
    if (!pagesModal.record) return false
    try {
      await addDocTemplatePage(pagesModal.record.id, file)
      message.success('Сторінку додано')
      const r = await listDocTemplates()
      setTemplates(r.data)
      const updated = r.data.find((t: DocTemplate) => t.id === pagesModal.record!.id)
      if (updated) setPagesModal(prev => ({ ...prev, record: updated }))
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? 'Помилка завантаження')
    }
    return false
  }

  const deletePage = async (page: DocPage) => {
    if (!pagesModal.record) return
    try {
      await deleteDocTemplatePage(pagesModal.record.id, page.id)
      message.success('Сторінку видалено')
      const r = await listDocTemplates()
      setTemplates(r.data)
      const updated = r.data.find((t: DocTemplate) => t.id === pagesModal.record!.id)
      if (updated) setPagesModal(prev => ({ ...prev, record: updated }))
    } catch {
      message.error('Помилка видалення')
    }
  }

  // ── Legislation CRUD ───────────────────────────────────────────────────────

  const openLegModal = (record?: Legislation) => {
    legForm.resetFields()
    if (record) legForm.setFieldsValue(record)
    else legForm.setFieldsValue({ sort_order: legislation.length, is_active: true })
    setLegModal({ open: true, record })
  }

  const saveLeg = async () => {
    const values = await legForm.validateFields()
    try {
      if (legModal.record) {
        await updateLegislation(legModal.record.id, values)
        message.success('Оновлено')
      } else {
        await createLegislation(values)
        message.success('Створено')
      }
      setLegModal({ open: false })
      fetchLegislation()
    } catch {
      message.error('Помилка збереження')
    }
  }

  const deleteLeg = async (id: string) => {
    try {
      await deleteLegislation(id)
      message.success('Видалено')
      fetchLegislation()
    } catch {
      message.error('Помилка видалення')
    }
  }

  const toggleLegActive = async (record: Legislation, val: boolean) => {
    try {
      await updateLegislation(record.id, { is_active: val })
      setLegislation(prev => prev.map(l => l.id === record.id ? { ...l, is_active: val } : l))
    } catch {
      message.error('Помилка')
    }
  }

  // ── Table columns ─────────────────────────────────────────────────────────

  const tmplColumns = [
    {
      title: 'Назва',
      dataIndex: 'title',
      render: (title: string, r: DocTemplate) => (
        <div>
          <Typography.Text strong style={{ display: 'block' }}>{title}</Typography.Text>
          <Typography.Text style={{ color: '#64748b', fontSize: 12 }}>{r.description}</Typography.Text>
        </div>
      ),
    },
    {
      title: 'Сторінки',
      dataIndex: 'pages',
      width: 90,
      render: (pages: DocPage[]) => (
        <Tag icon={<FileImageOutlined />}>{pages.length}</Tag>
      ),
    },
    {
      title: 'Порядок',
      dataIndex: 'sort_order',
      width: 80,
    },
    {
      title: 'Активний',
      dataIndex: 'is_active',
      width: 90,
      render: (val: boolean, r: DocTemplate) => (
        <Switch checked={val} size="small" onChange={v => toggleTmplActive(r, v)} />
      ),
    },
    {
      title: 'Дії',
      width: 130,
      render: (_: any, r: DocTemplate) => (
        <Space size={4}>
          <Tooltip title="Сторінки">
            <Button size="small" icon={<FileImageOutlined />} onClick={() => openPagesModal(r)} />
          </Tooltip>
          <Tooltip title="Редагувати">
            <Button size="small" icon={<EditOutlined />} onClick={() => openTmplModal(r)} />
          </Tooltip>
          <Popconfirm title="Видалити шаблон?" onConfirm={() => deleteTmpl(r.id)} okText="Так" cancelText="Ні">
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const legColumns = [
    {
      title: 'Назва',
      dataIndex: 'title',
      render: (title: string, r: Legislation) => (
        <div>
          <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>{title}</Typography.Text>
          <Typography.Text style={{ color: '#64748b', fontSize: 12 }}>{r.description}</Typography.Text>
        </div>
      ),
    },
    {
      title: 'URL',
      dataIndex: 'url',
      width: 60,
      render: (url: string) => (
        <a href={url} target="_blank" rel="noopener noreferrer">
          <LinkOutlined style={{ color: '#3b82f6' }} />
        </a>
      ),
    },
    {
      title: 'Порядок',
      dataIndex: 'sort_order',
      width: 80,
    },
    {
      title: 'Активне',
      dataIndex: 'is_active',
      width: 90,
      render: (val: boolean, r: Legislation) => (
        <Switch checked={val} size="small" onChange={v => toggleLegActive(r, v)} />
      ),
    },
    {
      title: 'Дії',
      width: 90,
      render: (_: any, r: Legislation) => (
        <Space size={4}>
          <Tooltip title="Редагувати">
            <Button size="small" icon={<EditOutlined />} onClick={() => openLegModal(r)} />
          </Tooltip>
          <Popconfirm title="Видалити посилання?" onConfirm={() => deleteLeg(r.id)} okText="Так" cancelText="Ні">
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* Document Templates */}
      <div style={{
        background: '#fff', borderRadius: 12,
        border: '1px solid #e2e8f0', padding: '20px 24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>Зразки документів</Typography.Title>
            <Typography.Text style={{ color: '#64748b', fontSize: 13 }}>
              Шаблони документів, які відображаються у порталі родичів
            </Typography.Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openTmplModal()}>
            Додати шаблон
          </Button>
        </div>
        <Table
          dataSource={templates}
          columns={tmplColumns}
          rowKey="id"
          loading={loadingT}
          size="small"
          pagination={false}
          scroll={{ x: 600 }}
        />
      </div>

      {/* Legislation Links */}
      <div style={{
        background: '#fff', borderRadius: 12,
        border: '1px solid #e2e8f0', padding: '20px 24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>Законодавство</Typography.Title>
            <Typography.Text style={{ color: '#64748b', fontSize: 13 }}>
              Посилання на нормативні акти у порталі родичів
            </Typography.Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openLegModal()}>
            Додати посилання
          </Button>
        </div>
        <Table
          dataSource={legislation}
          columns={legColumns}
          rowKey="id"
          loading={loadingL}
          size="small"
          pagination={false}
          scroll={{ x: 600 }}
        />
      </div>

      {/* Template form modal */}
      <Modal
        open={tmplModal.open}
        title={tmplModal.record ? 'Редагувати шаблон' : 'Новий шаблон'}
        onCancel={() => setTmplModal({ open: false })}
        onOk={saveTmpl}
        okText="Зберегти"
        cancelText="Скасувати"
        destroyOnClose
      >
        <Form form={tmplForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="title" label="Назва" rules={[{ required: true, message: 'Введіть назву' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Опис">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="sort_order" label="Порядок відображення">
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_active" label="Активний" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Pages management modal */}
      <Modal
        open={pagesModal.open}
        title={`Сторінки: ${pagesModal.record?.title ?? ''}`}
        onCancel={() => setPagesModal({ open: false })}
        footer={null}
        width={600}
        destroyOnClose
      >
        {pagesModal.record && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={handlePageUpload}
            >
              <Button icon={<UploadOutlined />}>Додати сторінку</Button>
            </Upload>

            {pagesModal.record.pages.length === 0 ? (
              <Typography.Text style={{ color: '#94a3b8' }}>Сторінок немає</Typography.Text>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pagesModal.record.pages.map((page, i) => (
                  <div key={page.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 12px',
                  }}>
                    <img
                      src={sampleDocUrl(page.filename)}
                      alt={`page ${i + 1}`}
                      style={{ width: 60, height: 80, objectFit: 'cover', borderRadius: 4, border: '1px solid #e2e8f0' }}
                    />
                    <div style={{ flexGrow: 1 }}>
                      <Typography.Text style={{ fontSize: 13 }}>Сторінка {i + 1}</Typography.Text>
                      <Typography.Text style={{ color: '#94a3b8', fontSize: 11, display: 'block' }}>
                        {page.filename}
                      </Typography.Text>
                    </div>
                    <Popconfirm title="Видалити сторінку?" onConfirm={() => deletePage(page)} okText="Так" cancelText="Ні">
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Legislation form modal */}
      <Modal
        open={legModal.open}
        title={legModal.record ? 'Редагувати посилання' : 'Нове посилання'}
        onCancel={() => setLegModal({ open: false })}
        onOk={saveLeg}
        okText="Зберегти"
        cancelText="Скасувати"
        destroyOnClose
      >
        <Form form={legForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="title" label="Назва" rules={[{ required: true, message: 'Введіть назву' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Опис">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="url" label="URL" rules={[{ required: true, message: 'Введіть URL' }]}>
            <Input placeholder="https://zakon.rada.gov.ua/..." />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="sort_order" label="Порядок відображення">
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_active" label="Активне" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}
