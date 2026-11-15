import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@fontsource/gloock/latin-400.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
