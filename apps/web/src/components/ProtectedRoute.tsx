import { Navigate, Outlet, useLocation } from 'react-router'

import { useAuth } from '../contexts/authContext'
import type { Role } from '../types/auth'

/**
 * Esconde rotas de quem não está logado. É só conveniência de navegação:
 * a autorização de verdade é feita pela API em cada endpoint.
 */
export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <p role="status" className="text-stone-600">
        Carregando sua conta…
      </p>
    )
  }

  if (status !== 'authenticated' || !user) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />
  }

  if (roles && !roles.includes(user.role)) {
    return <p className="text-stone-700">Esta área não está disponível para o seu tipo de conta.</p>
  }

  return <Outlet />
}
