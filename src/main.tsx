import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { RecoverySafeMode } from './components/recovery/RecoverySafeMode'
import './index.css'
import { wantsViewportDiagnostics } from './diagnostics/viewportGate'
import { prepareInitialScroll } from './hooks/useRouteScroll'
import { runStartupRecoveryOnce } from './utils/backupRecovery'

// V5-045 / V5-052: Execute interrupted-import crash recovery synchronously BEFORE React mounts & hydrates hooks
const startupRecovery = runStartupRecoveryOnce()
prepareInitialScroll()

let rootInstance: ReactDOM.Root | null = null

function getRoot(): ReactDOM.Root {
  if (!rootInstance) {
    rootInstance = ReactDOM.createRoot(document.getElementById('root')!)
  }
  return rootInstance
}

function renderApp() {
  getRoot().render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

function renderBootstrap() {
  if (startupRecovery.status === 'RECOVERY_FAILED') {
    getRoot().render(
      <React.StrictMode>
        <RecoverySafeMode initialResult={startupRecovery} onRecovered={renderApp} />
      </React.StrictMode>,
    )
    return
  }
  renderApp()
}

if (startupRecovery.status !== 'RECOVERY_FAILED' && wantsViewportDiagnostics()) {
  import('./diagnostics/ViewportDiagnostics')
    .then(({ openViewportDiagnostics }) => openViewportDiagnostics(true))
    .catch(() => { /* Diagnostics must never prevent the application from starting. */ })
    .finally(renderBootstrap)
} else {
  renderBootstrap()
}
