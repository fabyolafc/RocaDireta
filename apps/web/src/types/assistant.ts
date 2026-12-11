export interface AssistantItem {
  tipo: 'PRODUTO' | 'DEMANDA'
  id: string
  titulo: string
  motivo: string
}

export interface AssistantAnswer {
  resposta: string
  itens: AssistantItem[]
  foraDoEscopo: boolean
  ferramentasUsadas: string[]
  encerramento: 'RESPOSTA' | 'LIMITE_ITERACOES' | 'RECUSA' | 'SAIDA_INVALIDA'
  iteracoes: number
}

/** Nomes amigáveis das ferramentas, para mostrar o que o assistente consultou. */
export const TOOL_LABELS: Record<string, string> = {
  buscar_demandas_abertas: 'buscou demandas abertas',
  buscar_produtos: 'buscou produtos',
  listar_meus_produtos: 'consultou seus produtos',
  calcular_compatibilidade: 'calculou a compatibilidade',
}
