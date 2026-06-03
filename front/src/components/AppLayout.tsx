import { useState } from 'react'
import {
  Layout, Menu, Typography, Space, Button, Tag, Avatar, Drawer, Grid, Tooltip,
} from 'antd'
import {
  FileSearchOutlined, PlusCircleOutlined, BarChartOutlined,
  FileTextOutlined, UserOutlined, LogoutOutlined, MenuOutlined, CloseOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

const { Header, Sider, Content } = Layout
const { useBreakpoint } = Grid

const ROLE_LABEL: Record<string, string> = {
  search_officer: 'Офіцер з розшуку',
  unit_officer:   'Офіцер підрозділу',
}
const ROLE_COLOR: Record<string, string> = {
  search_officer: '#c8a84b',
  unit_officer:   '#4a9eff',
}

const NAV_WIDTH = 220

interface Props { children: React.ReactNode }

export default function AppLayout({ children }: Props) {
  const navigate   = useNavigate()
  const location   = useLocation()
  const { user, logout } = useAuthStore()
  const screens    = useBreakpoint()
  const isMobile   = !screens.md
  const [drawerOpen,  setDrawerOpen]  = useState(false)
  const [collapsed,   setCollapsed]   = useState(false)

  const selectedKey = (() => {
    if (location.pathname.startsWith('/admin/statistics')) return 'statistics'
    if (location.pathname.startsWith('/admin/documents'))  return 'documents'
    if (location.pathname.startsWith('/cases/new'))        return 'new-case'
    if (location.pathname.startsWith('/profile'))          return 'profile'
    return 'dashboard'
  })()

  const navItems = [
    { key: 'dashboard', icon: <FileSearchOutlined />,    label: 'Справи',      path: '/dashboard' },
    { key: 'new-case',  icon: <PlusCircleOutlined />,    label: 'Нова справа', path: '/cases/new' },
    ...(user?.role === 'search_officer' ? [
      { key: 'statistics', icon: <BarChartOutlined />,  label: 'Статистика',  path: '/admin/statistics' },
      { key: 'documents',  icon: <FileTextOutlined />,  label: 'Портал: документи', path: '/admin/documents' },
    ] : []),
    { key: 'profile',   icon: <UserOutlined />,          label: 'Профіль',     path: '/profile' },
  ]

  const menuItems = navItems.map(({ key, icon, label, path }) => ({
    key,
    icon,
    label: collapsed ? (
      <Tooltip title={label} placement="right">{label}</Tooltip>
    ) : label,
    onClick: () => { navigate(path); if (isMobile) setDrawerOpen(false) },
  }))

  const SiderContent = (
    <>
      {/* Logo */}
      <div style={{
        height: 64,
        display: 'flex',
        alignItems: 'center',
        padding: collapsed ? '0 22px' : '0 20px',
        borderBottom: '1px solid rgba(255,255,255,.07)',
        gap: 10,
        overflow: 'hidden',
        transition: 'padding .2s',
      }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8,
          background: 'linear-gradient(135deg,#1d4e8f,#4a9eff)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <SafetyCertificateOutlined style={{ color: '#fff', fontSize: 16 }} />
        </div>
        {!collapsed && (
          <Typography.Text style={{ color: '#fff', fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap' }}>
            Повернення
          </Typography.Text>
        )}
      </div>

      {/* Navigation */}
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[selectedKey]}
        items={menuItems}
        inlineCollapsed={collapsed}
        style={{ marginTop: 8, border: 'none', background: 'transparent' }}
      />

      {/* User block at bottom */}
      {!collapsed && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          padding: '12px 16px',
          borderTop: '1px solid rgba(255,255,255,.07)',
          background: 'rgba(0,0,0,.15)',
        }}>
          <Space>
            <Avatar size={32} style={{ background: ROLE_COLOR[user?.role ?? ''] ?? '#1d4e8f', flexShrink: 0 }}>
              {user?.full_name?.[0] ?? 'U'}
            </Avatar>
            <div style={{ overflow: 'hidden' }}>
              <Typography.Text style={{ color: '#fff', fontSize: 13, fontWeight: 600, display: 'block', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 130 }}>
                {user?.full_name}
              </Typography.Text>
              <Typography.Text style={{ color: 'rgba(255,255,255,.5)', fontSize: 11, lineHeight: 1.3 }}>
                {ROLE_LABEL[user?.role ?? ''] ?? ''}
              </Typography.Text>
            </div>
          </Space>
        </div>
      )}
    </>
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>

      {/* Desktop Sider */}
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          trigger={null}
          width={NAV_WIDTH}
          collapsedWidth={64}
          style={{ position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 100, paddingBottom: collapsed ? 0 : 60 }}
        >
          {SiderContent}
        </Sider>
      )}

      {/* Mobile Drawer */}
      {isMobile && (
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          placement="left"
          width={NAV_WIDTH}
          styles={{ body: { padding: 0, background: '#0d1f3c' }, header: { display: 'none' } }}
          closeIcon={null}
        >
          <div style={{ position: 'relative', height: '100%', paddingBottom: 72 }}>
            {SiderContent}
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => setDrawerOpen(false)}
              style={{ position: 'absolute', top: 16, right: 12, color: 'rgba(255,255,255,.6)' }}
            />
          </div>
        </Drawer>
      )}

      <Layout style={{
        marginLeft: isMobile ? 0 : collapsed ? 64 : NAV_WIDTH,
        transition: 'margin-left .2s',
      }}>

        {/* Header */}
        <Header style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          position: 'sticky', top: 0, zIndex: 99,
          boxShadow: '0 1px 0 rgba(255,255,255,.05), 0 4px 12px rgba(0,0,0,.25)',
          backdropFilter: 'blur(8px)',
          height: 60,
        }}>
          <Space size={12}>
            {/* Toggle button */}
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={() => isMobile ? setDrawerOpen(true) : setCollapsed(!collapsed)}
              style={{ color: 'rgba(255,255,255,.75)', fontSize: 16, width: 36, height: 36 }}
            />
            {/* Breadcrumb / page title */}
            <Typography.Text style={{ color: 'rgba(255,255,255,.5)', fontSize: 13 }}>
              {navItems.find(i => i.key === selectedKey)?.label ?? ''}
            </Typography.Text>
          </Space>

          <Space size={8}>
            {!isMobile && (
              <Tag
                style={{
                  background: 'rgba(255,255,255,.08)',
                  border: '1px solid rgba(255,255,255,.15)',
                  color: ROLE_COLOR[user?.role ?? ''] ?? '#fff',
                  fontWeight: 600,
                  borderRadius: 20,
                  padding: '2px 10px',
                }}
              >
                {ROLE_LABEL[user?.role ?? '']}
              </Tag>
            )}
            <Button
              type="text"
              icon={<LogoutOutlined />}
              onClick={() => { logout(); navigate('/login') }}
              style={{
                color: 'rgba(255,255,255,.65)',
                borderRadius: 8,
                fontSize: 13,
              }}
              title="Вийти"
            >
              {!isMobile && 'Вийти'}
            </Button>
          </Space>
        </Header>

        {/* Content */}
        <Content style={{ padding: isMobile ? 12 : 24, minHeight: 'calc(100vh - 60px)' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  )
}
