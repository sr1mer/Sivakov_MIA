import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Form,
  Input,
  message,
  Modal,
  QRCode,
  Row,
  Space,
  Tag,
  Typography,
} from 'antd'
import {
  CheckCircleOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { setup2fa, enable2fa, disable2fa, getMe } from '../../api/auth'
import { useAuthStore } from '../../store/authStore'
import type { TwoFASetupResponse } from '../../types'

const ROLE_LABELS: Record<string, string> = {
  search_officer: 'Офіцер з розшуку',
  unit_officer: 'Офіцер підрозділу',
}

export default function Profile() {
  const { user, setUser } = useAuthStore()

  const [setupData, setSetupData] = useState<TwoFASetupResponse | null>(null)
  const [setupModal, setSetupModal] = useState(false)
  const [disableModal, setDisableModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [enableForm] = Form.useForm()
  const [disableForm] = Form.useForm()

  const refreshUser = async () => {
    const res = await getMe()
    setUser(res.data)
  }

  const handleSetupOpen = async () => {
    setLoading(true)
    try {
      const res = await setup2fa()
      setSetupData(res.data)
      setSetupModal(true)
    } catch {
      message.error('Помилка налаштування 2FA')
    } finally {
      setLoading(false)
    }
  }

  const handleEnable = async (values: { totp_code: string }) => {
    setLoading(true)
    try {
      await enable2fa(values.totp_code)
      message.success('Двофакторну автентифікацію увімкнено')
      setSetupModal(false)
      setSetupData(null)
      enableForm.resetFields()
      await refreshUser()
    } catch {
      message.error('Невірний код. Переконайтеся, що відсканували QR-код.')
      enableForm.resetFields()
    } finally {
      setLoading(false)
    }
  }

  const handleDisable = async (values: { password: string }) => {
    setLoading(true)
    try {
      await disable2fa(values.password)
      message.success('Двофакторну автентифікацію вимкнено')
      setDisableModal(false)
      disableForm.resetFields()
      await refreshUser()
    } catch {
      message.error('Невірний пароль')
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  return (
    <div style={{ padding: 24, maxWidth: 700, margin: '0 auto' }}>
      <Typography.Title level={4} style={{ margin: '0 0 20px' }}>Профіль</Typography.Title>

      <Row gutter={16}>
        <Col xs={24}>
          {/* Дані користувача */}
          <Card title="Особисті дані" style={{ marginBottom: 16 }}>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="ПІБ">{user.full_name}</Descriptions.Item>
              <Descriptions.Item label="Email">{user.email}</Descriptions.Item>
              <Descriptions.Item label="Роль">
                <Tag color={user.role === 'search_officer' ? 'gold' : 'blue'}>
                  {ROLE_LABELS[user.role] ?? user.role}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* Безпека / 2FA */}
          <Card
            title={
              <Space>
                <LockOutlined />
                Безпека
              </Space>
            }
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Space direction="vertical" size={0}>
                <Space>
                  <SafetyCertificateOutlined />
                  <Typography.Text strong>Двофакторна автентифікація</Typography.Text>
                  {user.totp_enabled
                    ? <Tag color="green" icon={<CheckCircleOutlined />}>Увімкнена</Tag>
                    : <Tag color="default">Вимкнена</Tag>
                  }
                </Space>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {user.totp_enabled
                    ? 'Для входу потрібен код з застосунку автентифікатора'
                    : 'Рекомендуємо увімкнути для захисту облікового запису'
                  }
                </Typography.Text>
              </Space>

              {user.totp_enabled ? (
                <Button danger onClick={() => setDisableModal(true)}>
                  Вимкнути
                </Button>
              ) : (
                <Button type="primary" onClick={handleSetupOpen} loading={loading}>
                  Налаштувати
                </Button>
              )}
            </div>

            {!user.totp_enabled && (
              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                message="Увімкніть 2FA, щоб захистити доступ до конфіденційних даних"
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Модальне вікно: налаштування 2FA */}
      <Modal
        title="Налаштування двофакторної автентифікації"
        open={setupModal}
        onCancel={() => { setSetupModal(false); setSetupData(null); enableForm.resetFields() }}
        footer={null}
        width={460}
      >
        {setupData && (
          <>
            <Typography.Paragraph>
              <strong>Крок 1.</strong> Відскануйте QR-код у застосунку{' '}
              <Typography.Text code>Google Authenticator</Typography.Text>,{' '}
              <Typography.Text code>Authy</Typography.Text> або іншому TOTP-клієнті.
            </Typography.Paragraph>

            <div style={{ textAlign: 'center', margin: '16px 0' }}>
              <QRCode value={setupData.qr_uri} size={200} />
            </div>

            <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
              Або введіть секрет вручну:{' '}
              <Typography.Text code copyable>{setupData.secret}</Typography.Text>
            </Typography.Paragraph>

            <Divider />

            <Typography.Paragraph>
              <strong>Крок 2.</strong> Введіть 6-значний код із застосунку для підтвердження.
            </Typography.Paragraph>

            <Form form={enableForm} onFinish={handleEnable} layout="vertical">
              <Form.Item
                name="totp_code"
                label="Код підтвердження"
                rules={[
                  { required: true, message: 'Введіть код' },
                  { pattern: /^\d{6}$/, message: 'Має містити 6 цифр' },
                ]}
              >
                <Input
                  maxLength={6}
                  placeholder="000000"
                  style={{ letterSpacing: 8, fontSize: 20, textAlign: 'center' }}
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={loading}>
                Підтвердити та увімкнути
              </Button>
            </Form>
          </>
        )}
      </Modal>

      {/* Модальне вікно: вимкнення 2FA */}
      <Modal
        title="Вимкнення двофакторної автентифікації"
        open={disableModal}
        onCancel={() => { setDisableModal(false); disableForm.resetFields() }}
        footer={null}
      >
        <Alert
          type="warning"
          showIcon
          message="Вимкнення 2FA знижує безпеку облікового запису"
          style={{ marginBottom: 16 }}
        />
        <Form form={disableForm} onFinish={handleDisable} layout="vertical">
          <Form.Item
            name="password"
            label="Підтвердіть поточний пароль"
            rules={[{ required: true, message: 'Введіть пароль' }]}
          >
            <Input.Password placeholder="Пароль" autoComplete="current-password" />
          </Form.Item>
          <Button danger htmlType="submit" block loading={loading}>
            Вимкнути 2FA
          </Button>
        </Form>
      </Modal>
    </div>
  )
}
