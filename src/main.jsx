import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import App from './App.jsx'
import { translateUi, uiLocale } from './localization.js'

document.documentElement.lang = uiLocale
document.title = translateUi('Campura One 学校管理端')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
