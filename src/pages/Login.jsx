import { useState } from 'react'
import { translateUi, uiLocale } from '../localization.js'
import DotField from '../components/DotField.jsx'
import CampusIcon from '../components/CampusIcon.jsx'

function Login({ onLogin, live = false, sessionFeedback }) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setFeedback(null)
    try {
      await onLogin({
        loginName: form.get('loginName'),
        password: form.get('password'),
        rememberMe: form.get('rememberMe') === 'on',
      })
    } catch (error) {
      setFeedback(error.message)
    } finally {
      setBusy(false)
    }
  }

  function changeLanguage(event) {
    const url = new URL(window.location.href)
    url.searchParams.set('lang', event.target.value)
    window.location.assign(url)
  }

  return (
    <main className="sign-in">
      <header className="sign-in-header">
        <div className="wordmark"><img src="/favicon.svg" alt="" />Campura One</div>
        <label className="language-picker">
          <CampusIcon name="globe" size={17} />
          <select aria-label={translateUi('界面语言')} value={uiLocale === 'zh-CN' ? uiLocale : 'en'} onChange={changeLanguage}>
            <option value="zh-CN" lang="zh-CN">简体中文</option>
            <option value="en" lang="en">English</option>
          </select>
          <CampusIcon name="down" size={14} />
        </label>
      </header>
      <DotField />
      <section className="sign-in-panel">
        <form className="sign-in-form" onSubmit={submit}>
          <h1>{translateUi('欢迎回来')}</h1>
          <p>{translateUi('登录 Campura One 学校管理端')}</p>

          <label htmlFor="username">{translateUi('账号')}</label>
          <div className="sign-in-control">
            <input id="username" name="loginName" required autoComplete="username" type="text" placeholder={translateUi('请输入管理员账号')} defaultValue={live ? '' : 'admin'} />
          </div>

          <label htmlFor="password">{translateUi('密码')}</label>
          <div className="sign-in-control">
            <input
              id="password" type={isPasswordVisible ? 'text' : 'password'}
              placeholder={translateUi('请输入密码')} name="password" required
              autoComplete="current-password" defaultValue={live ? '' : '123456'}
            />
            <button type="button" onClick={() => setIsPasswordVisible(value => !value)}
              aria-label={isPasswordVisible ? translateUi('隐藏密码') : translateUi('显示密码')}>
              <CampusIcon name={isPasswordVisible ? 'eyeOff' : 'eye'} />
            </button>
          </div>

          <div className="sign-in-options">
            <label><input name="rememberMe" type="checkbox" defaultChecked />{translateUi('记住登录状态')}</label>
            <button type="button" onClick={() => setFeedback(translateUi('请联系平台管理员处理账号找回。'))}>{translateUi('忘记密码？')}</button>
          </div>
          {(feedback || sessionFeedback) && <div role="status" className="sign-in-feedback">{feedback || sessionFeedback}</div>}
          <button type="submit" className="sign-in-submit" disabled={busy}>
            {busy ? translateUi('正在登录…') : translateUi('登录控制台')}<CampusIcon name="arrow" size={18} />
          </button>
          <div className="sign-in-note">
            <CampusIcon name={live ? 'school' : 'info'} size={16}/>
            {live ? translateUi('账号由平台开通，请使用学校管理员账号登录。') : translateUi('当前为本地演示，修改仅在本次会话中保留。')}
          </div>
        </form>
      </section>
    </main>
  )
}

export default Login
