import { useEffect, useRef } from 'react'
import { translateUi as t } from '../localization.js'
import QuickNavigation from './QuickNavigation.jsx'
import CampusIcon from './CampusIcon.jsx'
import HoverQuickControl from './HoverQuickControl.jsx'

const groups = [
  [t('工作空间'), [
    ['dashboard', t('工作概览')],
    ['notice', t('通知发布'), [['important', t('发布重要通知')], ['short', t('发布短通知')]]],
    ['ads', t('广告审批'), [['pending', t('待审批')], ['all', t('全部广告')]]],
    ['map', t('校园地图'), [['upload', t('上传地图')], ['history', t('版本记录')]]],
  ]],
  [t('教学管理'), [
    ['timetable', t('课表管理'), [['temporary', t('发布临时课表')], ['history', t('版本与覆盖')]]],
    ['calendar', t('学期校历'), [['temporary', t('发布临时安排')], ['history', t('版本记录')]]],
  ]],
  [t('管理'), [
    ['setup', t('学校设置'), [['organization', t('组织架构')], ['status', t('服务器状态')]]],
    ['school', t('学校资料')],
    ['person', t('账号设置')],
  ]],
]

export default function WorkspaceNavigation({ active, navigate, pending, isDemo, drawerOpen, onCloseDrawer }) {
  const drawer = useRef(null)
  useEffect(() => {
    if (!drawerOpen) return
    const dialog = drawer.current
    dialog.showModal()
    const desktop = window.matchMedia('(min-width: 961px)')
    const closeOnResize = () => { if (desktop.matches) dialog.close() }
    desktop.addEventListener('change', closeOnResize)
    return () => desktop.removeEventListener('change', closeOnResize)
  }, [drawerOpen])

  function go(id, shortcut) {
    if (drawerOpen) drawer.current.close()
    navigate(id, shortcut)
  }

  const navigation = (
    <>
      <div className="rail-brand">
        <span className="wordmark"><img src="/favicon.svg" alt="" /><span>Campura One</span></span>
        {drawerOpen && <button type="button" className="icon-button" aria-label={t('关闭导航')} onClick={() => drawer.current.close()}><CampusIcon name="close" /></button>}
      </div>
      <QuickNavigation groups={groups} onNavigate={go} />
      <nav aria-label={t('控制台模块')}>
        {groups.map(([heading, items]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {items.map(([id, label, shortcuts]) => (
              <div className="rail-row" key={id}>
                <button type="button" className="rail-link" data-selection-key={id} title={label}
                  aria-current={active === id ? 'page' : undefined} aria-label={label} onClick={() => go(id)}>
                  <CampusIcon name={id} /><span>{label}</span>
                  {id === 'ads' && pending > 0 && <b>{pending}</b>}
                </button>
                {shortcuts && <HoverQuickControl label={t('{1}快捷操作', label)}>
                  {shortcuts.map(([key, text]) => (
                    <button type="button" key={key} data-close-quick onClick={() => go(id, key)}>{text}</button>
                  ))}
                </HoverQuickControl>}
              </div>
            ))}
          </section>
        ))}
      </nav>
      <div className="rail-status">
        <strong><i />{isDemo ? t('本地演示') : t('已连接服务器')}</strong>
        <p>{isDemo ? t('修改保留在本次登录中') : t('审批与通知操作保存到服务器')}</p>
      </div>
    </>
  )
  return (
    <>
      <aside className="workspace-rail">{!drawerOpen && navigation}</aside>
      {drawerOpen && (
        <dialog className="workspace-rail nav-drawer" aria-label={t('控制台模块')} ref={drawer} onClose={onCloseDrawer}
          onClick={event => { if (event.target === drawer.current && event.clientX >= drawer.current.getBoundingClientRect().right) drawer.current.close() }}>
          {navigation}
        </dialog>
      )}
    </>
  )
}
