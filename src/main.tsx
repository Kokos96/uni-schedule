import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { wantsViewportDiagnostics } from './diagnostics/viewportGate'
import { prepareInitialScroll } from './hooks/useRouteScroll'
import { runStartupRecoveryOnce } from './utils/backupRecovery'

// V5-045: Execute interrupted-import crash recovery synchronously BEFORE React mounts & hydrates hooks
runStartupRecoveryOnce()
prepareInitialScroll()

function renderApp() {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

if (wantsViewportDiagnostics()) {
  import('./diagnostics/ViewportDiagnostics')
    .then(({ openViewportDiagnostics }) => openViewportDiagnostics(true))
    .catch(() => { /* Diagnostics must never prevent the application from starting. */ })
    .finally(renderApp)
} else {
  renderApp()
}
