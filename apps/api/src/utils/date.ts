// Datas de calendário (sem hora) no fuso de Brasília, no formato AAAA-MM-DD.
// Comparar strings nesse formato equivale a comparar as datas.

const brazilDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

/** Hoje em Brasília. Em UTC, às 22h já seria o dia seguinte. */
export function todayIso(now: Date = new Date()): string {
  return brazilDate.format(now)
}

/** Converte AAAA-MM-DD para o Date gravado em colunas DATE (meia-noite UTC). */
export function isoDateToDb(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`)
}

/** Converte o Date de uma coluna DATE de volta para AAAA-MM-DD. */
export function dbDateToIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}
