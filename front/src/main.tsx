import React from 'react'
import ReactDOM from 'react-dom/client'
import { ConfigProvider, theme } from 'antd'
import ukUA from 'antd/locale/uk_UA'
import App from './App'
import './index.css'

const appTheme = {
  algorithm: theme.defaultAlgorithm,
  token: {
    colorPrimary:       '#1d4e8f',
    colorLink:          '#1d4e8f',
    colorSuccess:       '#10b981',
    colorWarning:       '#f59e0b',
    colorError:         '#ef4444',
    colorTextBase:      '#1a2332',
    colorBgLayout:      '#f0f4f8',
    borderRadius:       8,
    borderRadiusLG:     12,
    borderRadiusSM:     6,
    fontFamily:         "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize:           14,
    fontSizeLG:         16,
    lineHeight:         1.6,
    boxShadow:          '0 1px 3px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.05)',
    boxShadowSecondary: '0 4px 12px rgba(0,0,0,.10)',
    motionDurationMid:  '0.18s',
  },
  components: {
    Layout: {
      headerBg:     '#0a1628',
      siderBg:      '#0d1f3c',
      triggerBg:    '#0a1628',
      bodyBg:       '#f0f4f8',
    },
    Menu: {
      darkItemBg:         '#0d1f3c',
      darkSubMenuItemBg:  '#071529',
      darkItemSelectedBg: '#1d4e8f',
      darkItemHoverBg:    '#163a6e',
      darkItemColor:      'rgba(255,255,255,.85)',
      darkItemSelectedColor: '#ffffff',
      itemHeight:         42,
    },
    Table: {
      headerBg:       '#f8fafc',
      rowHoverBg:     '#f0f4f8',
      borderColor:    '#f1f5f9',
      headerColor:    '#64748b',
    },
    Card: {
      paddingLG:  20,
    },
    Button: {
      fontWeight: 500,
    },
    Statistic: {
      titleFontSize:   13,
      contentFontSize: 28,
    },
  },
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider theme={appTheme} locale={ukUA}>
      <App />
    </ConfigProvider>
  </React.StrictMode>,
)
