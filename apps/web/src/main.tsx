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
// Fraunces (serifada, variável) nos títulos: dá o tom acolhedor e artesanal.
// O CSS declara os subconjuntos por unicode-range; o navegador baixa só o latino.
import '@fontsource-variable/fraunces'

import App from './App.tsx'
import { AuthProvider } from './contexts/AuthProvider.tsx'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado no index.html.')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
