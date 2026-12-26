import type { Page } from '../types/product'
import { Button } from './ui'

/** Anterior/Próxima; some quando tudo cabe em uma página. */
export function Pagination({ data, onChange }: { data: Page<unknown>; onChange: (page: number) => void }) {
  if (!(data.totalPages > 1)) return null
  return (
    <nav aria-label="Paginação" className="flex items-center justify-center gap-3">
      <Button variant="secondary" disabled={data.page <= 1} onClick={() => onChange(data.page - 1)}>
        Anterior
      </Button>
      <span className="whitespace-nowrap text-sm text-stone-700">
        {/* No celular só cabe "1 de 3"; o leitor de tela ouve a frase inteira. */}
        <span className="sr-only sm:not-sr-only">Página </span>
        {data.page} de {data.totalPages}
      </span>
      <Button variant="secondary" disabled={data.page >= data.totalPages} onClick={() => onChange(data.page + 1)}>
        Próxima
      </Button>
    </nav>
  )
}
