import { UNIT_LABELS, type Unit } from '../types/product'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const quantityFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' })

// Valores chegam da API como string decimal. Converter para número só para
// EXIBIR é seguro; nenhum cálculo financeiro é feito no frontend.

export function formatPrice(value: string): string {
  return brl.format(Number(value))
}

export function formatQuantity(value: string, unit: Unit): string {
  const n = Number(value)
  const label = n === 1 ? UNIT_LABELS[unit].one : UNIT_LABELS[unit].many
  return `${quantityFormat.format(n)} ${label}`
}

export function formatPricePerUnit(price: string, unit: Unit): string {
  return `${formatPrice(price)} / ${UNIT_LABELS[unit].one}`
}

/** "2026-12-11" → "11/12/2026" (a data não tem fuso: é exibida como está). */
export function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`))
}

/** Hoje no fuso de Brasília, no formato do input date (AAAA-MM-DD). */
export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}
