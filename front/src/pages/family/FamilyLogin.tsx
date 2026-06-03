import { useState } from 'react'
import { Button, Form, Input, message, Typography, Grid } from 'antd'
import { HeartOutlined, ArrowRightOutlined } from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { familyLogin } from '../../api/family'
import { useFamilyStore } from '../../store/familyStore'

const { useBreakpoint } = Grid

export default function FamilyLogin() {
  const navigate  = useNavigate()
  const screens   = useBreakpoint()
  const isMobile  = !screens.md
  const { setToken } = useFamilyStore()
  const [form]    = Form.useForm()
  const [loading, setLoading] = useState(false)

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      const res = await familyLogin(values.email, values.password)
      setToken(res.data.access_token)
      navigate('/family/case')
    } catch {
      message.error('Невірний email або пароль')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>

      {/* Left hero */}
      {!isMobile && (
        <div style={{
          flex: 1,
          background: 'linear-gradient(145deg, #052e16 0%, #064e3b 40%, #065f46 100%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '48px 56px',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Decorative rings */}
          {[300, 500, 700].map((size, i) => (
            <div key={i} style={{
              position: 'absolute',
              width: size, height: size, borderRadius: '50%',
              border: '1px solid rgba(255,255,255,.05)',
              top: '50%', left: '50%',
              transform: 'translate(-50%,-50%)',
            }} />
          ))}

          <div style={{ position: 'relative', textAlign: 'center', maxWidth: 380 }}>
            <div style={{
              width: 72, height: 72, borderRadius: 18,
              background: 'linear-gradient(135deg,rgba(255,255,255,.18),rgba(255,255,255,.06))',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 28px',
            }}>
              <HeartOutlined style={{ fontSize: 36, color: '#6ee7b7' }} />
            </div>

            <Typography.Title level={2} style={{ color: '#fff', margin: '0 0 12px', fontWeight: 700 }}>
              Портал родичів
            </Typography.Title>
            <Typography.Paragraph style={{
              color: 'rgba(255,255,255,.55)', fontSize: 15, margin: '0 0 40px', lineHeight: 1.7,
            }}>
              Відстежуйте статус справи вашого<br />рідного у режимі реального часу
            </Typography.Paragraph>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'left' }}>
              {[
                { icon: '🔔', text: 'Сповіщення про зміну статусу' },
                { icon: '📋', text: 'Хронологія розшукових дій' },
                { icon: '☎️', text: 'Корисні контакти та підтримка' },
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

      {/* Right form */}
      <div style={{
        width: isMobile ? '100%' : 460,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: isMobile ? '32px 24px' : '48px 56px',
        background: '#fff',
      }}>
        {isMobile && (
          <div style={{ marginBottom: 28, textAlign: 'center' }}>
            <HeartOutlined style={{ fontSize: 40, color: '#059669' }} />
            <Typography.Title level={3} style={{ margin: '8px 0 4px' }}>Повернення</Typography.Title>
            <Typography.Text type="secondary">Портал для родичів</Typography.Text>
          </div>
        )}

        <div style={{ width: '100%', maxWidth: 360 }}>
          <Typography.Title level={3} style={{ margin: '0 0 4px', fontWeight: 700 }}>
            Вхід для родичів
          </Typography.Title>
          <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 28 }}>
            Введіть дані, надані офіцером підрозділу
          </Typography.Text>

          <Form form={form} layout="vertical" onFinish={onFinish}>
            <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
              <Input
                size="large"
                placeholder="family@example.com"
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
                type="primary"
                htmlType="submit"
                block
                size="large"
                loading={loading}
                icon={<ArrowRightOutlined />}
                style={{
                  height: 46, fontSize: 15, fontWeight: 600,
                  background: '#059669', borderColor: '#059669',
                }}
              >
                Увійти
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <Link to="/login" style={{ color: '#64748b', fontSize: 13 }}>
              ← Вхід для офіцерів
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
