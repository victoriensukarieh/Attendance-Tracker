import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClockPage } from './clock/ClockPage'
import './styles.css'

// Ask the browser not to clear the saved hours when the device is low on space.
void navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClockPage />
  </StrictMode>,
)
