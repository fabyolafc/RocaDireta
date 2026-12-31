import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

// Poppins servida pelo próprio site (sem Google Fonts): só o subconjunto
// latino (cobre acentos do português) e os pesos usados na interface.
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
// Alfa Slab One nos títulos: letra grossa de placa de feira (19 KB, só latino).
import '@fontsource/alfa-slab-one/latin-400.css'

import App from './App.tsx'
import { AuthProvider } from './contexts/AuthProvider.tsx'
import { ConfirmProvider } from './contexts/ConfirmProvider.tsx'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado no index.html.')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ConfirmProvider>
          <App />
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
