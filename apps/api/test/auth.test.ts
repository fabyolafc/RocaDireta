import { SignJWT } from 'jose'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, TEST_SECRET, validBuyer, validProducer } from './helpers.js'

describe('POST /auth/register', () => {
  it('cadastra comprador, devolve token e nunca expõe a senha', async () => {
    const { app, users } = buildTestApp()

    const res = await request(app).post('/auth/register').send(validBuyer)

    expect(res.status).toBe(201)
    expect(typeof res.body.token).toBe('string')
    expect(res.body.user).toMatchObject({ email: validBuyer.email, role: 'BUYER' })
    expect(JSON.stringify(res.body)).not.toContain(validBuyer.password)
    expect(res.body.user).not.toHaveProperty('passwordHash')

    const [stored] = users.all()
    expect(stored?.passwordHash).toMatch(/^scrypt\$/)
    expect(stored?.passwordHash).not.toContain(validBuyer.password)
  })

  it('cadastra produtor junto com o perfil da propriedade', async () => {
    const { app } = buildTestApp()

    const res = await request(app).post('/auth/register').send(validProducer)

    expect(res.status).toBe(201)
    expect(res.body.user.producerProfile).toMatchObject({ farmName: 'Sítio Boa Vista' })
  })

  it('normaliza e-mail (espaços e maiúsculas) e UF', async () => {
    const { app } = buildTestApp()

    const res = await request(app)
      .post('/auth/register')
      .send({ ...validBuyer, email: '  Compras@SaborDaTerra.TEST ', state: 'sp' })

    expect(res.status).toBe(201)
    expect(res.body.user.email).toBe('compras@sabordaterra.test')
    expect(res.body.user.state).toBe('SP')
  })

  it('recusa e-mail já cadastrado com 409, mesmo com outra capitalização', async () => {
    const { app } = buildTestApp()
    await request(app).post('/auth/register').send(validBuyer)

    const res = await request(app)
      .post('/auth/register')
      .send({ ...validBuyer, email: validBuyer.email.toUpperCase() })

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('CONFLICT')
  })

  it('não permite se cadastrar como ADMIN', async () => {
    const { app, users } = buildTestApp()

    const res = await request(app).post('/auth/register').send({ ...validBuyer, role: 'ADMIN' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'role' }))
    expect(users.all()).toHaveLength(0)
  })

  it('exige nome da propriedade para produtor', async () => {
    const { app } = buildTestApp()
    const { producerProfile: _omit, ...withoutProfile } = validProducer

    const res = await request(app).post('/auth/register').send(withoutProfile)

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'producerProfile.farmName' }),
    )
  })

  it('recusa perfil de produtor enviado por comprador', async () => {
    const { app } = buildTestApp()

    const res = await request(app)
      .post('/auth/register')
      .send({ ...validBuyer, producerProfile: { farmName: 'Fazenda X' } })

    expect(res.status).toBe(400)
  })

  it.each([
    ['senha curta', { password: '1234567' }, 'password'],
    ['e-mail inválido', { email: 'nao-e-email' }, 'email'],
    ['UF inexistente', { state: 'XX' }, 'state'],
    ['campo não permitido', { passwordHash: 'x' }, ''],
  ])('recusa %s com 400', async (_label, override, path) => {
    const { app } = buildTestApp()

    const res = await request(app)
      .post('/auth/register')
      .send({ ...validBuyer, ...override })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path }))
  })

  it('responde 400 para JSON malformado sem expor detalhes internos', async () => {
    const { app } = buildTestApp()

    const res = await request(app)
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"email": ')

    expect(res.status).toBe(400)
    expect(res.body.error.message).toBe('Corpo da requisição inválido.')
  })
})

describe('POST /auth/login', () => {
  it('entra com credenciais corretas', async () => {
    const { app } = buildTestApp()
    await request(app).post('/auth/register').send(validBuyer)

    const res = await request(app)
      .post('/auth/login')
      .send({ email: validBuyer.email, password: validBuyer.password })

    expect(res.status).toBe(200)
    expect(typeof res.body.token).toBe('string')
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  it('usa a mesma resposta para senha errada e e-mail inexistente', async () => {
    const { app } = buildTestApp()
    await request(app).post('/auth/register').send(validBuyer)

    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email: validBuyer.email, password: 'senha-errada-000' })
    const unknownEmail = await request(app)
      .post('/auth/login')
      .send({ email: 'ninguem@exemplo.test', password: 'senha-errada-000' })

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect(wrongPassword.body).toEqual(unknownEmail.body)
  })

  it('bloqueia com 429 depois de muitas tentativas do mesmo IP', async () => {
    const { app } = buildTestApp()
    const attempt = () =>
      request(app).post('/auth/login').send({ email: 'x@exemplo.test', password: 'qualquer' })

    for (let i = 0; i < 20; i++) await attempt()
    const res = await attempt()

    expect(res.status).toBe(429)
    expect(res.body.error.code).toBe('RATE_LIMITED')
  })

  it('login bem-sucedido não gasta o limite, e login travado não impede cadastro nem recuperação', async () => {
    const { app } = buildTestApp()
    await request(app).post('/auth/register').send(validBuyer)
    const login = (password: string) => request(app).post('/auth/login').send({ email: validBuyer.email, password })

    // 19 falhas (senha vazia: 400, sem o custo do hash) deixam uma só até o limite de 20.
    for (let i = 0; i < 19; i++) expect((await login('')).status).toBe(400)
    // Se os acertos contassem, o segundo já seria barrado.
    for (let i = 0; i < 3; i++) expect((await login(validBuyer.password)).status).toBe(200)

    expect((await login('senha-errada-000')).status).toBe(401)
    // Força bruta continua barrada, até com a senha certa.
    expect((await login(validBuyer.password)).status).toBe(429)

    const other = await request(app).post('/auth/register').send({ ...validBuyer, email: 'outro@exemplo.test' })
    expect(other.status).toBe(201)
    const forgot = await request(app).post('/auth/forgot-password').send({ email: validBuyer.email })
    expect(forgot.status).toBe(202)
  })

  it('atrás de proxy confiável, o limite é por IP do cliente, não do proxy', async () => {
    const { app } = buildTestApp({ trustProxy: 1 })
    const attempt = (ip: string) =>
      request(app)
        .post('/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: 'x@exemplo.test', password: 'qualquer' })

    for (let i = 0; i < 20; i++) await attempt('203.0.113.10')
    expect((await attempt('203.0.113.10')).status).toBe(429)
    // Outro cliente atrás do mesmo proxy não é bloqueado.
    expect((await attempt('198.51.100.7')).status).toBe(401)
  })
})

describe('GET /users/me', () => {
  it('devolve o usuário do token', async () => {
    const { app } = buildTestApp()
    const { body } = await request(app).post('/auth/register').send(validProducer)

    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${body.token}`)

    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ email: validProducer.email, role: 'PRODUCER' })
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  it('recusa requisição sem token com 401', async () => {
    const { app } = buildTestApp()

    const res = await request(app).get('/users/me')

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('recusa token assinado com outro segredo', async () => {
    const { app } = buildTestApp()
    const forged = await new SignJWT({ role: 'ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('qualquer-id')
      .setIssuer('rocadireta-api')
      .setAudience('rocadireta-web')
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode('outro-segredo-com-mais-de-32-caracteres'))

    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${forged}`)

    expect(res.status).toBe(401)
  })

  it('recusa token expirado', async () => {
    const { app } = buildTestApp()
    const expired = await new SignJWT({ role: 'BUYER' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('qualquer-id')
      .setIssuer('rocadireta-api')
      .setAudience('rocadireta-web')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(TEST_SECRET))

    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${expired}`)

    expect(res.status).toBe(401)
    expect(res.body.error.message).toContain('expirada')
  })

  // O token é conferido contra a conta a cada requisição (conta excluída não
  // segue logada): usuário que não existe mais vale como sessão inválida.
  it('responde 401 quando o usuário do token não existe mais', async () => {
    const { app, tokens } = buildTestApp()
    const token = await tokens.sign({
      userId: '00000000-0000-0000-0000-000000000000',
      role: 'BUYER',
    })

    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(401)
  })
})
