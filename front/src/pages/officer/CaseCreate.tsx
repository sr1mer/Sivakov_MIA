import { Button, Card, DatePicker, Form, Input, message, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { createCase } from '../../api/cases'

export default function CaseCreate() {
  const navigate = useNavigate()
  const [form] = Form.useForm()

  const onFinish = async (values: Record<string, unknown>) => {
    try {
      const payload = {
        ...values,
        disappeared_at: values.disappeared_at
          ? (values.disappeared_at as ReturnType<typeof dayjs>).toISOString()
          : undefined,
        person_dob: values.person_dob
          ? (values.person_dob as ReturnType<typeof dayjs>).format('YYYY-MM-DD')
          : undefined,
      }
      const res = await createCase(payload)
      message.success('Справу створено')
      navigate(`/cases/${res.data.id}`)
    } catch {
      message.error('Помилка при створенні справи')
    }
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px' }}>
      <Typography.Title level={3}>Нова справа</Typography.Title>
      <Card>
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Typography.Title level={5}>Дані особи</Typography.Title>
          <Form.Item name="person_full_name" label="ПІБ" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="person_rank" label="Звання" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="person_dob" label="Дата народження">
            <DatePicker style={{ width: '100%' }} format="DD.MM.YYYY" />
          </Form.Item>
          <Form.Item name="person_call_sign" label="Позивний">
            <Input />
          </Form.Item>

          <Typography.Title level={5}>Обставини зникнення</Typography.Title>
          <Form.Item name="disappeared_at" label="Дата та час зникнення" rules={[{ required: true }]}>
            <DatePicker showTime style={{ width: '100%' }} format="DD.MM.YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="disappeared_place" label="Місце зникнення" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="circumstances" label="Обставини" rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="last_contact_info" label="Останній вихід на зв'язок">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="documents_notes" label="Нотатки щодо документів">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="notes" label="Внутрішні нотатки">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" size="large">
              Створити справу
            </Button>
            <Button style={{ marginLeft: 8 }} onClick={() => navigate('/dashboard')}>
              Скасувати
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}
