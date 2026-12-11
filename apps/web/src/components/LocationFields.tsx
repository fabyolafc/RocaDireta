import { useAsync } from '../hooks/useAsync'
import { locationService } from '../services/locationService'
import { BRAZILIAN_STATES } from '../types/auth'
import { SelectField } from './FormField'

export interface LocationValue {
  state: string
  city: string
}

/**
 * UF e cidade em dois selects: a lista de cidades (IBGE, servida pela API)
 * depende da UF escolhida. Trocar a UF limpa a cidade.
 * `optional` mostra "Todas" em vez de exigir escolha (uso em filtros).
 */
export function LocationFields({
  value,
  onChange,
  errors = {},
  optional = false,
  stateLabel = 'UF',
  cityLabel = 'Cidade',
}: {
  value: LocationValue
  onChange: (value: LocationValue) => void
  errors?: { state?: string; city?: string }
  optional?: boolean
  stateLabel?: string
  cityLabel?: string
}) {
  const cities = useAsync(
    () => (value.state ? locationService.cities(value.state) : Promise.resolve([])),
    value.state || 'sem-uf',
  )
  const loading = Boolean(value.state) && cities.state.status === 'loading'
  const list = cities.state.status === 'success' ? cities.state.data : []
  // Cidade gravada antes da lista oficial (ou com outra grafia) continua visível.
  const options = value.city && !list.includes(value.city) && !loading ? [value.city, ...list] : list

  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3">
      <SelectField
        label={stateLabel}
        value={value.state}
        onChange={(e) => onChange({ state: e.target.value, city: '' })}
        error={errors.state}
        autoComplete="address-level1"
      >
        <option value="">{optional ? 'Todas' : '—'}</option>
        {BRAZILIAN_STATES.map((uf) => (
          <option key={uf} value={uf}>
            {uf}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={cityLabel}
        value={value.city}
        onChange={(e) => onChange({ state: value.state, city: e.target.value })}
        error={errors.city ?? (cities.state.status === 'error' ? 'Não foi possível carregar as cidades.' : undefined)}
        disabled={!value.state || loading}
        autoComplete="address-level2"
      >
        <option value="">
          {!value.state
            ? optional
              ? 'Todas'
              : 'Escolha a UF primeiro'
            : loading
              ? 'Carregando cidades…'
              : optional
                ? 'Todas'
                : 'Escolha a cidade'}
        </option>
        {options.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
      </SelectField>
    </div>
  )
}
