import { Link, Route, Routes } from 'react-router'

import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AccountPage } from './pages/AccountPage'
import { CatalogPage } from './pages/CatalogPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MyProductsPage } from './pages/MyProductsPage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { ProductFormPage } from './pages/ProductFormPage'
import { RegisterPage } from './pages/RegisterPage'

function NotFoundPage() {
  return (
    <div className="py-12 text-center">
      <h1 className="mb-2 text-2xl font-bold text-stone-900">Página não encontrada</h1>
      <Link to="/" className="text-green-800 underline">
        Voltar ao início
      </Link>
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="entrar" element={<LoginPage />} />
        <Route path="cadastro" element={<RegisterPage />} />
        <Route path="produtos" element={<CatalogPage />} />
        <Route path="produtos/:id" element={<ProductDetailPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="minha-conta" element={<AccountPage />} />
        </Route>
        <Route element={<ProtectedRoute roles={['PRODUCER']} />}>
          <Route path="meus-produtos" element={<MyProductsPage />} />
          <Route path="meus-produtos/novo" element={<ProductFormPage />} />
          <Route path="meus-produtos/:id/editar" element={<ProductFormPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
