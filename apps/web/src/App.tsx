import { Link, Route, Routes } from 'react-router'

import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { usePageTitle } from './hooks/usePageTitle'
import { AccountPage } from './pages/AccountPage'
import { AssistantPage } from './pages/AssistantPage'
import { CatalogPage } from './pages/CatalogPage'
import { DemandDetailPage } from './pages/DemandDetailPage'
import { DemandFormPage } from './pages/DemandFormPage'
import { DemandsPage } from './pages/DemandsPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MyDemandsPage } from './pages/MyDemandsPage'
import { MyOffersPage } from './pages/MyOffersPage'
import { MyProductsPage } from './pages/MyProductsPage'
import { ConversationPage } from './pages/ConversationPage'
import { ConversationsPage } from './pages/ConversationsPage'
import { OrderDetailPage } from './pages/OrderDetailPage'
import { OrdersPage } from './pages/OrdersPage'
import { PrivacyPage } from './pages/PrivacyPage'
import { ProducerPage } from './pages/ProducerPage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { ProductFormPage } from './pages/ProductFormPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { TermsPage } from './pages/TermsPage'

function NotFoundPage() {
  usePageTitle('Página não encontrada')
  return (
    <div className="py-12 text-center">
      <h1 className="mb-2 text-2xl font-bold text-stone-900">Página não encontrada</h1>
      <Link to="/" className="text-brand-800 underline">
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
        <Route path="esqueci-senha" element={<ForgotPasswordPage />} />
        <Route path="redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="produtos" element={<CatalogPage />} />
        <Route path="produtos/:id" element={<ProductDetailPage />} />
        <Route path="produtores/:id" element={<ProducerPage />} />
        <Route path="termos" element={<TermsPage />} />
        <Route path="privacidade" element={<PrivacyPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="minha-conta" element={<AccountPage />} />
          <Route path="demandas" element={<DemandsPage />} />
          <Route path="demandas/:id" element={<DemandDetailPage />} />
          <Route path="assistente" element={<AssistantPage />} />
          <Route path="pedidos" element={<OrdersPage />} />
          <Route path="pedidos/:id" element={<OrderDetailPage />} />
          <Route path="conversas" element={<ConversationsPage />} />
          <Route path="conversas/:id" element={<ConversationPage />} />
        </Route>
        <Route element={<ProtectedRoute roles={['BUYER']} />}>
          <Route path="minhas-demandas" element={<MyDemandsPage />} />
          <Route path="minhas-demandas/nova" element={<DemandFormPage />} />
          <Route path="favoritos" element={<FavoritesPage />} />
        </Route>
        <Route element={<ProtectedRoute roles={['PRODUCER']} />}>
          <Route path="meus-produtos" element={<MyProductsPage />} />
          <Route path="meus-produtos/novo" element={<ProductFormPage />} />
          <Route path="meus-produtos/:id/editar" element={<ProductFormPage />} />
          <Route path="minhas-ofertas" element={<MyOffersPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
