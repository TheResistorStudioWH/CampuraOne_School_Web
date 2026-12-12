import { useCallback, useMemo, useState } from 'react'
import { dashboardStats } from '../api/schoolClient.js'
import { useSchoolDemo } from '../demo/DemoContext.jsx'
import { advertisementViewModels, dashboardAdStats } from '../demo/schoolDemo.js'
import OperationsPanel from '../components/OperationsPanel.jsx'
import AccountMenu from '../components/AccountMenu.jsx'
import AccountDemoDialog from '../components/AccountDemoDialog.jsx'
import CampusIcon from '../components/CampusIcon.jsx'
import { translateUi } from '../localization.js'

export default function Dashboard({ onLogout }) {
  const { state, execute, isDemo, refresh, busy, refreshing } = useSchoolDemo()
  const [accountPage, setAccountPage] = useState(null)
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const school = {
    name: state.profile.schoolName,
    logo: state.profile.schoolLogo,
    adminName: state.profile.adminName || translateUi('学校管理员'),
  }
  const advertisements = useMemo(
    () => advertisementViewModels(state.advertisements),
    [state.advertisements],
  )
  const adStats = useMemo(
    () => isDemo ? dashboardAdStats(state) : dashboardStats(state.dashboard),
    [state, isDemo],
  )
  const handleReviewDecision = useCallback((adID, action, reason = '') => {
    const ad = state.advertisements.find(a => a.adID === adID)
    return execute('advertisements', 'POST', { id: adID, version: ad.version, action, reason })
  }, [state.advertisements, execute])

  return (
    <main className={`admin-shell${collapsed ? ' is-collapsed' : ''}`}>
      <header className="workspace-bar">
        <button type="button" className="icon-button nav-toggle" aria-label={translateUi('打开导航')}
          aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
          <CampusIcon name="menu" />
        </button>
        <button type="button" className="icon-button nav-collapse" aria-expanded={!collapsed}
          aria-label={collapsed ? translateUi('展开导航') : translateUi('收起导航')} onClick={() => setCollapsed(!collapsed)}>
          <CampusIcon name="sidebar" />
        </button>
        <span className="school-name" title={school.name}>{school.name}</span>
        {isDemo && <span className="environment-label">{translateUi('演示')}</span>}
        <button type="button" className={`icon-button refresh-button${busy || refreshing ? ' is-refreshing' : ''}`}
          disabled={busy || refreshing} onClick={refresh} aria-label={translateUi('刷新数据')} title={translateUi('刷新数据')}>
          <CampusIcon name="refresh" size={19} />
        </button>
        <AccountMenu school={school} onAction={setAccountPage} onLogout={onLogout} />
      </header>
      <OperationsPanel
        drawerOpen={drawerOpen}
        onCloseDrawer={() => setDrawerOpen(false)}
        onAccountAction={setAccountPage}
        advertisements={advertisements}
        adStats={adStats}
        onReviewDecision={handleReviewDecision}
      />
      {accountPage && <AccountDemoDialog page={accountPage} onClose={() => setAccountPage(null)} />}
    </main>
  )
}
