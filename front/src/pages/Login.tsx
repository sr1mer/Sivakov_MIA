import { useState } from 'react'
import { Button, Form, Input, message, Steps, Typography, Grid } from 'antd'
import { LockOutlined, SafetyCertificateOutlined, ArrowLeftOutlined } from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { login, verify2fa, getMe } from '../api/auth'
import { useAuthStore } from '../store/authStore'

const { useBreakpoint } = Grid
type Step = 'credentials' | 'otp'

export default function Login() {
  const navigate = useNavigate()
  const screens  = useBreakpoint()
  const isMobile = !screens.md
  const { setTokens, setUser } = useAuthStore()
  const [credForm] = Form.useForm()
  const [otpForm]  = Form.useForm()
  const [step,      setStep]      = useState<Step>('credentials')
  const [tempToken, setTempToken] = useState('')
  const [loading,   setLoading]   = useState(false)

  const onCredentials = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      const res = await login(values.email, values.password)
      if (res.data.requires_2fa && res.data.temp_token) {
        setTempToken(res.data.temp_token)
        setStep('otp')
      } else if (res.data.access_token && res.data.refresh_token) {
        setTokens(res.data.access_token, res.data.refresh_token)
        const meRes = await getMe()
        setUser(meRes.data)
        navigate('/dashboard')
      }
    } catch {
      message.error('Невірний email або пароль')
    } finally {
      setLoading(false)
    }
  }

  const onOtp = async (values: { totp_code: string }) => {
    setLoading(true)
    try {
      const res = await verify2fa(tempToken, values.totp_code)
      setTokens(res.data.access_token, res.data.refresh_token)
      const meRes = await getMe()
      setUser(meRes.data)
      navigate('/dashboard')
    } catch {
      message.error('Невірний код підтвердження')
      otpForm.resetFields()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>

      {/* Left panel — hero */}
      {!isMobile && (
        <div style={{
          flex: 1,
          background: 'linear-gradient(145deg, #071529 0%, #0d1f3c 40%, #1d4e8f 100%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '48px 56px',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Decorative circles */}
          {[300, 500, 700].map((size, i) => (
            <div key={i} style={{
              position: 'absolute',
              width: size, height: size,
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,.04)',
              top: '50%', left: '50%',
              transform: 'translate(-50%,-50%)',
            }} />
          ))}

          <div style={{ position: 'relative', textAlign: 'center', maxWidth: 380 }}>
            <div style={{
              width: 72, height: 72, borderRadius: 18,
              background: 'linear-gradient(135deg,rgba(255,255,255,.15),rgba(255,255,255,.05))',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 28px',
            }}>
              <SafetyCertificateOutlined style={{ fontSize: 36, color: '#c8a84b' }} />
            </div>

            <Typography.Title level={2} style={{ color: '#fff', margin: '0 0 12px', fontWeight: 700 }}>
              Повернення
            </Typography.Title>
            <Typography.Paragraph style={{ color: 'rgba(255,255,255,.55)', fontSize: 15, margin: '0 0 40px', lineHeight: 1.7 }}>
              Система обліку зниклих безвісти<br />військовослужбовців Збройних Сил України
            </Typography.Paragraph>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'left' }}>
              {[
                { icon: '🔐', text: 'Захищений доступ за роллю' },
                { icon: '📋', text: 'Облік справ і зміна статусів' },
                { icon: '📨', text: 'Автоматичні сповіщення родинам' },
              ].map(({ icon, text }) => (
                <div key={text} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span style={{ fontSize: 20 }}>{icon}</span>
                  <Typography.Text style={{ color: 'rgba(255,255,255,.7)', fontSize: 14 }}>{text}</Typography.Text>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Right panel — form */}
      <div style={{
        width: isMobile ? '100%' : 460,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: isMobile ? '32px 24px' : '48px 56px',
        background: '#fff',
      }}>
        {isMobile && (
          <div style={{ marginBottom: 28, textAlign: 'center' }}>
            <SafetyCertificateOutlined style={{ fontSize: 40, color: '#1d4e8f' }} />
            <Typography.Title level={3} style={{ margin: '8px 0 4px' }}>Повернення</Typography.Title>
            <Typography.Text type="secondary">Система обліку зниклих безвісти ЗСУ</Typography.Text>
          </div>
        )}

        <div style={{ width: '100%', maxWidth: 360 }}>
          {step === 'credentials' ? (
            <>
              <Typography.Title level={3} style={{ margin: '0 0 4px', fontWeight: 700 }}>
                Вхід в систему
              </Typography.Title>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 28 }}>
                Введіть облікові дані офіцера
              </Typography.Text>

              <Form form={credForm} layout="vertical" onFinish={onCredentials}>
                <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
                  <Input
                    size="large"
                    placeholder="officer@zsu.test"
                    autoComplete="username"
                    style={{ height: 46 }}
                  />
                </Form.Item>
                <Form.Item name="password" label="Пароль" rules={[{ required: true }]}>
                  <Input.Password
                    size="large"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    style={{ height: 46 }}
                  />
                </Form.Item>
                <Form.Item style={{ marginTop: 8, marginBottom: 16 }}>
                  <Button
                    type="primary" htmlType="submit" block
                    size="large" loading={loading}
                    style={{ height: 46, fontSize: 15, fontWeight: 600 }}
                  >
                    Увійти
                  </Button>
                </Form.Item>
              </Form>
            </>
          ) : (
            <>
              <Button
                type="text" icon={<ArrowLeftOutlined />}
                onClick={() => { setStep('credentials'); setTempToken(''); otpForm.resetFields() }}
                style={{ marginLeft: -8, marginBottom: 16, color: '#64748b' }}
              >
                Назад
              </Button>

              <Steps
                size="small" current={1}
                items={[{ title: 'Вхід' }, { title: 'Код 2FA' }]}
                style={{ marginBottom: 28 }}
              />

              <Typography.Title level={3} style={{ margin: '0 0 4px', fontWeight: 700 }}>
                Двофакторна перевірка
              </Typography.Title>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 28 }}>
                Відкрийте Google Authenticator або Authy і введіть поточний код
              </Typography.Text>

              <Form form={otpForm} layout="vertical" onFinish={onOtp}>
                <Form.Item
                  name="totp_code"
                  rules={[
                    { required: true, message: 'Введіть код' },
                    { pattern: /^\d{6}$/, message: '6 цифр' },
                  ]}
                >
                  <Input
                    size="large"
                    maxLength={6}
                    placeholder="000 000"
                    autoComplete="one-time-code"
                    autoFocus
                    style={{
                      height: 56, fontSize: 28, fontWeight: 700,
                      letterSpacing: 12, textAlign: 'center',
                    }}
                  />
                </Form.Item>
                <Form.Item style={{ marginTop: 8 }}>
                  <Button
                    type="primary" htmlType="submit" block
                    size="large" loading={loading}
                    style={{ height: 46, fontSize: 15, fontWeight: 600 }}
                  >
                    Підтвердити
                  </Button>
                </Form.Item>
              </Form>
            </>
          )}

          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <Link to="/family/login" style={{ color: '#64748b', fontSize: 13 }}>
              Портал для родичів →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
