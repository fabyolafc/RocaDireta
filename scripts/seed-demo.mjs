#!/usr/bin/env node
// Cadastra dados de DEMONSTRAÇÃO pela própria API (mesmas validações e regras
// do app). Todos os nomes são fictícios e marcados "(demonstração)"; os e-mails
// usam o domínio reservado @demo.rocadireta.test.
//
// Uso (na raiz, com a API rodando):  npm run seed:demo
//   API_URL=http://localhost:3333 por padrão.
//
// Idempotente: conta que já existe é reutilizada (login); produtor que já tem
// produtos, comprador que já tem demandas e oferta já enviada são pulados.
// A senha de demonstração é pública de propósito: nunca use em conta real.

const API = process.env.API_URL ?? 'http://localhost:3333'

// Origem animal: a API exige declarar registro de inspeção (SIM/SIE/SIF). Os
// dados aqui são fictícios e marcados "(demonstração)"; o número fica vazio.
const INSPECTION_SLUGS = new Set(['carnes-e-aves', 'peixes', 'laticinios', 'ovos', 'mel-e-derivados'])
export const DEMO_PASSWORD = 'demo-rocadireta-2026'

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = res.status === 204 ? null : await res.json()
  return { status: res.status, data }
}

async function must(method, path, options) {
  const res = await call(method, path, options)
  if (res.status >= 400) {
    throw new Error(`${method} ${path} → ${res.status}: ${JSON.stringify(res.data?.error ?? res.data)}`)
  }
  return res.data
}

async function account(user) {
  const email = user.email
  const registered = await call('POST', '/auth/register', { body: { ...user, password: DEMO_PASSWORD, acceptTerms: true } })
  if (registered.status === 201) {
    console.log(`+ conta ${email}`)
    return registered.data.token
  }
  if (registered.status !== 409) throw new Error(`cadastro de ${email} → ${registered.status}`)
  const login = await must('POST', '/auth/login', { body: { email, password: DEMO_PASSWORD } })
  console.log(`= conta ${email} (já existia)`)
  return login.token
}

const health = await call('GET', '/health').catch(() => null)
if (!health || health.status !== 200) {
  console.error(`API não responde em ${API}. Rode "npm run dev:api" antes.`)
  process.exit(1)
}

const { items: categories } = await must('GET', '/categories')
const cat = (slug) => {
  const found = categories.find((c) => c.slug === slug)
  if (!found) throw new Error(`categoria ${slug} não existe`)
  return found.id
}

const DEMO_NOTE = 'Conta de demonstração do RoçaDireta: dados fictícios.'

const producers = [
  {
    user: {
      name: 'Ana Souza (demonstração)',
      email: 'ana@demo.rocadireta.test',
      phone: '(31) 90000-0001',
      city: 'Betim',
      state: 'MG',
      role: 'PRODUCER',
      producerProfile: { farmName: 'Sítio Boa Vista (demonstração)', description: DEMO_NOTE, productionType: 'agroecológico' },
    },
    products: [
      ['Tomate italiano', 'hortalicas', '80', 'KG', '6.50', 'Colhido na semana, bom para molho.'],
      ['Alface crespa', 'hortalicas', '200', 'BUNCH', '2.50', 'Maços grandes, sem agrotóxico.'],
      ['Ovos caipira', 'ovos', '40', 'DOZEN', '14.00', 'Galinhas criadas soltas.'],
    ],
  },
  {
    user: {
      name: 'João Pereira (demonstração)',
      email: 'joao@demo.rocadireta.test',
      phone: '(31) 90000-0002',
      city: 'Belo Horizonte',
      state: 'MG',
      role: 'PRODUCER',
      producerProfile: { farmName: 'Fazenda Serra Azul (demonstração)', description: DEMO_NOTE, productionType: 'convencional' },
    },
    products: [
      ['Morango', 'frutas', '30', 'BOX', '12.00', 'Caixas de 1 kg.'],
      ['Cenoura', 'legumes-e-raizes', '100', 'KG', '4.20', null],
      ['Mel silvestre', 'mel-e-derivados', '20', 'KG', '45.00', 'Potes de 1 kg.'],
    ],
  },
  {
    user: {
      name: 'Rita Lima (demonstração)',
      email: 'rita@demo.rocadireta.test',
      phone: '(19) 90000-0003',
      city: 'Campinas',
      state: 'SP',
      role: 'PRODUCER',
      producerProfile: { farmName: 'Chácara Recanto Verde (demonstração)', description: DEMO_NOTE, productionType: 'orgânico' },
    },
    products: [
      ['Banana prata', 'frutas', '150', 'KG', '5.00', null],
      ['Couve manteiga', 'hortalicas', '80', 'BUNCH', '3.00', null],
      ['Queijo minas frescal', 'laticinios', '25', 'KG', '38.00', 'Produção artesanal.'],
    ],
  },
]

const buyers = [
  {
    user: {
      name: 'Restaurante Fogão Mineiro (demonstração)',
      email: 'fogao@demo.rocadireta.test',
      phone: '(31) 90000-0011',
      city: 'Belo Horizonte',
      state: 'MG',
      role: 'BUYER',
    },
    demands: [
      ['Tomate', 'hortalicas', '40', 'KG', '7.00', '2026-12-30', 'WEEKLY', 'Belo Horizonte', 'MG', 'Entrega de manhã, até 9h.'],
      ['Alface', 'hortalicas', '100', 'BUNCH', null, '2026-12-30', 'WEEKLY', 'Belo Horizonte', 'MG', null],
    ],
  },
  {
    user: {
      name: 'Mercadinho Central (demonstração)',
      email: 'mercadinho@demo.rocadireta.test',
      phone: '(19) 90000-0012',
      city: 'Campinas',
      state: 'SP',
      role: 'BUYER',
    },
    demands: [
      ['Banana', 'frutas', '100', 'KG', '5.50', '2027-01-15', 'WEEKLY', 'Campinas', 'SP', null],
      ['Ovos caipira', 'ovos', '30', 'DOZEN', '15.00', '2027-01-15', 'BIWEEKLY', 'Campinas', 'SP', 'Preferência por bandejas de 12.'],
    ],
  },
  {
    user: {
      name: 'Padaria Pão Quente (demonstração)',
      email: 'padaria@demo.rocadireta.test',
      phone: '(31) 90000-0013',
      city: 'Contagem',
      state: 'MG',
      role: 'BUYER',
    },
    demands: [['Queijo minas', 'laticinios', '10', 'KG', '40.00', '2027-01-15', 'ONCE', 'Contagem', 'MG', 'Para pão de queijo.']],
  },
]

// Ofertas pendentes, para o comprador poder comparar e aceitar ao vivo.
const offers = [
  // [produtor, comprador, produto da demanda, nome do produto ofertado, quantidade, preço, mensagem]
  ['ana@demo.rocadireta.test', 'fogao@demo.rocadireta.test', 'Tomate', 'Tomate italiano', '40', '6.80', 'Entrego às terças e sextas.'],
  ['ana@demo.rocadireta.test', 'fogao@demo.rocadireta.test', 'Alface', 'Alface crespa', '100', '2.40', null],
  ['rita@demo.rocadireta.test', 'mercadinho@demo.rocadireta.test', 'Banana', 'Banana prata', '100', '5.20', 'Posso entregar já na próxima semana.'],
]

const tokens = {}
const productIds = {}

for (const producer of producers) {
  const token = await account(producer.user)
  tokens[producer.user.email] = token
  const mine = await must('GET', '/products/mine?pageSize=50', { token })
  if (mine.total > 0) {
    console.log(`  = ${mine.total} produtos já cadastrados`)
  } else {
    for (const [name, slug, quantity, unit, price, description] of producer.products) {
      await must('POST', '/products', {
        token,
        body: {
          name,
          categoryId: cat(slug),
          quantity,
          unit,
          price,
          description: description ?? undefined,
          deliveryAvailable: true,
          pickupAvailable: true,
          inspectionDeclared: INSPECTION_SLUGS.has(slug),
        },
      })
      console.log(`  + produto ${name}`)
    }
  }
  const all = await must('GET', '/products/mine?pageSize=50', { token })
  for (const p of all.items) productIds[`${producer.user.email}:${p.name}`] = p.id
}

const demandIds = {}
for (const buyer of buyers) {
  const token = await account(buyer.user)
  tokens[buyer.user.email] = token
  const mine = await must('GET', '/demands/mine?pageSize=50', { token })
  if (mine.total > 0) {
    console.log(`  = ${mine.total} demandas já cadastradas`)
  } else {
    for (const [productName, slug, quantity, unit, maxPrice, neededUntil, frequency, deliveryCity, deliveryState, notes] of buyer.demands) {
      await must('POST', '/demands', {
        token,
        body: {
          productName,
          categoryId: cat(slug),
          quantity,
          unit,
          maxPrice: maxPrice ?? undefined,
          neededUntil,
          frequency,
          deliveryCity,
          deliveryState,
          notes: notes ?? undefined,
        },
      })
      console.log(`  + demanda ${productName}`)
    }
  }
  const all = await must('GET', '/demands/mine?pageSize=50', { token })
  for (const d of all.items) demandIds[`${buyer.user.email}:${d.productName}`] = d.id
}

for (const [producerEmail, buyerEmail, demandName, productName, quantityOffered, priceOffered, message] of offers) {
  const demandId = demandIds[`${buyerEmail}:${demandName}`]
  const res = await call('POST', `/demands/${demandId}/interests`, {
    token: tokens[producerEmail],
    body: {
      quantityOffered,
      priceOffered,
      message: message ?? undefined,
      productId: productIds[`${producerEmail}:${productName}`],
    },
  })
  if (res.status === 201) console.log(`+ oferta de ${productName} para a demanda ${demandName}`)
  else if (res.status === 409) console.log(`= oferta de ${productName} já existia (ou a demanda foi encerrada)`)
  else throw new Error(`oferta ${productName} → ${res.status}: ${JSON.stringify(res.data?.error)}`)
}

console.log(`\nPronto. Senha de todas as contas de demonstração: ${DEMO_PASSWORD}`)
