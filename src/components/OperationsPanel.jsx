import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSchoolDemo } from '../demo/DemoContext.jsx'
import DashboardPanel from './DashboardPanel.jsx'
import AdApprovalPanel from './AdApprovalPanel.jsx'
import NoticeDemoPanel from './NoticeDemoPanel.jsx'
import ScheduleDemoPanel from './ScheduleDemoPanel.jsx'
import CampusMapPanel from './CampusMapPanel.jsx'
import SchoolSetupPanel from '../features/schoolSetup/SchoolSetupPanel.jsx'
import WorkspaceNavigation from './WorkspaceNavigation.jsx'

const StableNoticePanel = memo(NoticeDemoPanel)
const StableAdPanel = memo(AdApprovalPanel)
const StableSchedulePanel = memo(ScheduleDemoPanel)
const StableSchoolSetupPanel = memo(SchoolSetupPanel)
const StableDashboardPanel = memo(DashboardPanel)

export default function OperationsPanel({ advertisements, adStats, onReviewDecision, onAccountAction, ...navigation }) {
  const { isDemo } = useSchoolDemo()
  const [destination, setDestination] = useState({ module: 'dashboard' })
  const active = destination.module
  const [visited, setVisited] = useState(() => new Set(['dashboard']))
  const [toast, setToast] = useState(null)
  const [noticeType, setNoticeType] = useState(0)
  const [noticeFilter, setNoticeFilter] = useState('all')
  const [adStatusFilter, setAdStatusFilter] = useState('pending')
  const [adRequest, setAdRequest] = useState({ id: null, key: 0 })
  const [timetableMode, setTimetableMode] = useState('base')
  const [calendarMode, setCalendarMode] = useState('base')
  const [setupTab, setSetupTab] = useState('organization')
  const toastTimer = useRef(null)
  const content = useRef(null)
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  const navigate = useCallback((module, shortcut, adID = null) => {
    if (module === 'school' || module === 'person') {
      onAccountAction(module === 'school' ? 'profile' : 'account')
      return
    }
    if (shortcut) {
      if (module === 'notice') {
        if (shortcut === 'records') setNoticeFilter('all')
        else setNoticeType(shortcut === 'important' ? 2 : 0)
      }
      if (module === 'ads') {
        setAdStatusFilter(shortcut)
        setAdRequest(previous => ({ id: adID, key: previous.key + 1 }))
      }
      if (module === 'setup') setSetupTab(shortcut)
      if (module === 'timetable') setTimetableMode(shortcut)
      if (module === 'calendar') setCalendarMode(shortcut)
    }
    setVisited(previous => previous.has(module) ? previous : new Set([...previous, module]))
    setDestination({ module, shortcut, focus: true })
  }, [onAccountAction])

  useLayoutEffect(() => {
    if (!destination.focus) return
    const target = destination.shortcut === 'records'
      ? content.current.querySelector('.demo-history-section')
      : destination.module === 'map' && destination.shortcut === 'history'
        ? content.current.querySelector('.camap-history:last-child')
        : null
    const focusTarget = target || content.current
    focusTarget.focus({ preventScroll: true })
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [destination])

  const panels = {
    dashboard: <StableDashboardPanel advertisements={advertisements} adStats={adStats} onOpenConsole={navigate} active={active === 'dashboard'} />,
    notice: <StableNoticePanel type={noticeType} setType={setNoticeType} filter={noticeFilter} setFilter={setNoticeFilter} showToast={showToast} />,
    ads: <StableAdPanel key={adRequest.key} initialAdID={adRequest.id} advertisements={advertisements} onReviewDecision={onReviewDecision} statusFilter={adStatusFilter} onStatusFilterChange={setAdStatusFilter} showToast={showToast} />,
    map: <CampusMapPanel />,
    timetable: <StableSchedulePanel kind="timetable" mode={timetableMode} onModeChange={setTimetableMode} showToast={showToast} />,
    calendar: <StableSchedulePanel kind="calendar" mode={calendarMode} onModeChange={setCalendarMode} showToast={showToast} />,
    setup: <StableSchoolSetupPanel key={setupTab} initialTab={setupTab} />,
  }

  return (
    <>
      {toast && createPortal(<div className={`top-toast ${toast.type}`} role="status"><span className="toast-dot" />{toast.message}</div>, document.body)}
      <WorkspaceNavigation {...navigation} active={active} navigate={navigate} pending={adStats.pendingCount} isDemo={isDemo} />
      <div className="workspace-content" tabIndex={-1} ref={content}>
        {/* Keep drafts mounted while excluding inactive pages from layout and tab order. */}
        {[...visited].map(id => <div className="workspace-page" key={id} hidden={active !== id}>{panels[id]}</div>)}
      </div>
    </>
  )
}
