import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { translateUi as t } from '../localization.js'
import CampusIcon from './CampusIcon.jsx'

export default function QuickNavigation({ groups, onNavigate }) {
  const dialog = useRef(null)
  const trigger = useRef(null)
  const input = useRef(null)
  const listId = useId()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const mac = /Mac|iPhone|iPad/.test(navigator.platform)
  const items = groups.flatMap(([, pages]) => pages.flatMap(([id, name, actions = []]) => [
    { id, label: name },
    ...actions.map(([shortcut, label]) => ({ id, label, shortcut, parent: name })),
  ]))
  const keywords = query.trim().toLocaleLowerCase().split(/\s+/)
  const matches = items.filter(item => {
    const name = [item.label, item.parent, item.id, item.id === 'dashboard' ? t('仪表盘') : ''].join(' ').toLocaleLowerCase()
    return keywords.every(word => name.includes(word))
  })

  function openSearch() {
    setCursor(0)
    setQuery('')
    dialog.current.showModal()
    dialog.current.querySelector('[role=listbox]').scrollTop = 0
    input.current.focus()
  }

  useEffect(() => {
    function handleShortcut(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k' || event.isComposing) return
      if (!trigger.current || trigger.current.matches(':disabled') || document.querySelector('dialog[open]:not(.nav-drawer)')) return
      event.preventDefault()
      openSearch()
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [])

  function choose(item) {
    dialog.current.close()
    onNavigate(item.id, item.shortcut)
  }

  function move(event) {
    if (event.nativeEvent.isComposing || !matches.length) return
    if (event.key === 'Enter') {
      event.preventDefault()
      choose(matches[cursor])
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const index = (cursor + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
    setCursor(index)
    document.getElementById(listId + index)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <>
      <button className="quick-open" ref={trigger} type="button" onClick={openSearch}
        aria-label={t('快捷导航')} title={t('快捷导航')} aria-keyshortcuts="Meta+K Control+K">
        <CampusIcon name="search" size={18} />
        <span>{t('快速前往')}</span>
        <kbd>{mac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      {createPortal(<dialog className="quick-dialog" ref={dialog} aria-label={t('快捷导航')}
        onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
        <div className="quick-input">
          <CampusIcon name="search" size={20} />
          <input ref={input} value={query} onChange={event => { setQuery(event.target.value); setCursor(0); dialog.current.querySelector('[role=listbox]').scrollTop = 0 }}
            aria-label={t('搜索页面或操作')} placeholder={t('搜索页面或操作')} autoComplete="off"
            role="combobox" aria-expanded="true" aria-controls={listId}
            aria-activedescendant={matches.length ? listId + cursor : undefined} onKeyDown={move} />
          <button type="button" onClick={() => dialog.current.close()} aria-label={t('关闭')}><kbd>Esc</kbd></button>
        </div>
        <div className="quick-results" id={listId} role="listbox" aria-label={t('快捷导航')}>
          {matches.map((item, index) => (
            <button key={item.id + (item.shortcut || '')} id={listId + index}
              role="option" aria-selected={cursor === index} type="button" tabIndex={-1}
              onMouseMove={() => setCursor(index)} onClick={() => choose(item)}>
              <CampusIcon name={item.id} size={17} />
              <span>{item.label}</span>
              {item.parent && <small>{item.parent}</small>}
              {cursor === index && <CampusIcon name="enter" size={16} />}
            </button>
          ))}
        </div>
        {!matches.length && <p role="status">{t('没有匹配的页面或操作')}</p>}
      </dialog>, document.body)}
    </>
  )
}
