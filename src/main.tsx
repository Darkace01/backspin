import '@fontsource-variable/archivo/standard.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { finishSignIn } from './lib/auth'
import { AppProvider } from './lib/store'
import './styles.css'

const signInError = await finishSignIn()

createRoot(document.getElementById('root')!).render(
  <AppProvider signInError={signInError}>
    <App />
  </AppProvider>,
)
