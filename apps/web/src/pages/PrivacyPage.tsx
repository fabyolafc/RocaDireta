import { Link } from 'react-router'

import { LegalLayout } from '../legal/LegalLayout'
import { CONTACT_EMAIL, CONTROLLER_NAME } from '../legal/legalInfo'

export function PrivacyPage() {
  return (
    <LegalLayout title="Política de privacidade">
      <p>
        Esta política explica quais dados pessoais o RoçaDireta trata, para quê, com quem compartilha e como você exerce
        seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
      </p>

      <h2>1. Quem é responsável pelos dados</h2>
      <p>
        A controladora dos dados é {CONTROLLER_NAME}, pessoa física, que mantém o RoçaDireta. Contato para assuntos de
        privacidade: <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-800 underline">{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li><strong>Cadastro:</strong> nome, e-mail, telefone (opcional), cidade e UF, tipo de conta e a data e versão em que você aceitou estes termos.</li>
        <li><strong>Senha:</strong> guardada apenas de forma cifrada (hash). Ninguém, nem a equipe, consegue ver a senha.</li>
        <li><strong>Perfil de produtor:</strong> nome da propriedade, apresentação, tipo de produção, frase curta e foto de perfil (opcional).</li>
        <li><strong>Anúncios e fotos:</strong> dados dos produtos e as fotos enviadas, das quais removemos metadados como localização (GPS) antes de guardar.</li>
        <li><strong>Negociação:</strong> demandas, ofertas, pedidos e seu histórico, mensagens trocadas nas conversas e nos pedidos, avaliações e produtores favoritos.</li>
        <li><strong>Assistente de IA:</strong> as perguntas que você faz ao assistente.</li>
        <li><strong>Dados técnicos:</strong> endereço IP, usado para limitar tentativas de login e proteger o site, e registros técnicos dos provedores de hospedagem.</li>
      </ul>

      <h2>3. Para que usamos os dados</h2>
      <ul>
        <li>Criar e manter sua conta e permitir que você anuncie, compre, converse e acompanhe pedidos.</li>
        <li>Mostrar às outras pessoas o mínimo necessário para negociar (veja o item 4).</li>
        <li>Enviar e-mails do serviço, como o link para redefinir a senha.</li>
        <li>Responder às perguntas feitas ao assistente de IA.</li>
        <li>Proteger o site contra abusos e cumprir obrigações legais.</li>
      </ul>
      <p>
        As bases legais são, conforme o caso, a execução do serviço que você contratou ao se cadastrar, o legítimo
        interesse em manter o site seguro e o cumprimento de obrigação legal. Não vendemos dados pessoais e não usamos
        seus dados para publicidade.
      </p>

      <h2>4. O que fica visível para outras pessoas</h2>
      <ul>
        <li>
          <strong>Para qualquer visitante:</strong> anúncios ativos e o perfil público do produtor, com primeiro nome,
          nome da propriedade, cidade e UF, apresentação, foto, nota média e avaliações recebidas. Nas avaliações, quem
          avaliou aparece só pelo primeiro nome.
        </li>
        <li>
          <strong>Para a outra parte de uma negociação:</strong> seu nome, e-mail e telefone aparecem só depois que um
          pedido ou uma oferta é aceito, para que vocês combinem a entrega.
        </li>
        <li>E-mail e telefone nunca aparecem no perfil público.</li>
      </ul>

      <h2>5. Com quem compartilhamos</h2>
      <p>Usamos serviços de terceiros que tratam dados em nosso nome, apenas para fazer o site funcionar:</p>
      <ul>
        <li><strong>Render</strong>: hospedagem da API.</li>
        <li><strong>Vercel</strong>: hospedagem do site.</li>
        <li><strong>Neon</strong>: banco de dados.</li>
        <li><strong>Brevo</strong>: envio de e-mails do serviço.</li>
        <li>
          <strong>Google (Gemini)</strong>: modelo do assistente de IA. Recebe a sua pergunta, seu
          tipo de conta, sua cidade e UF e os dados públicos de produtos e demandas consultados. Não enviamos seu nome,
          e-mail ou telefone.
        </li>
      </ul>
      <p>
        Alguns desses serviços podem guardar ou processar dados fora do Brasil. Também podemos compartilhar dados quando
        a lei ou uma autoridade competente exigir.
      </p>

      <h2>6. No seu navegador</h2>
      <p>
        Para manter você conectado, guardamos no armazenamento local do navegador (localStorage) um código de sessão,
        que expira e é apagado quando você sai. Não usamos cookies de publicidade nem ferramentas de rastreamento.
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <ul>
        <li>Os dados da conta ficam guardados enquanto ela existir.</li>
        <li>Links de redefinição de senha valem 30 minutos e só podem ser usados uma vez.</li>
        <li>
          Quando você exclui a conta, apagamos na hora nome, e-mail, telefone, foto, perfil de produtor, fotos dos
          anúncios, favoritos, comentários das avaliações que você fez e as mensagens das conversas sobre produtos. Seus
          anúncios saem do ar, demandas abertas são canceladas e ofertas pendentes, retiradas.
        </li>
        <li>
          Pedidos já feitos, com as mensagens trocadas neles e as notas das avaliações, continuam no histórico da outra
          pessoa, sem seus dados pessoais: no lugar do seu nome aparece &quot;Conta excluída&quot;. Guardamos esse registro
          porque a outra parte também tem direito a ele e para resolver eventuais disputas.
        </li>
        <li>Os provedores de hospedagem podem manter cópias de segurança por um período limitado antes de apagá-las.</li>
      </ul>

      <h2>8. Seus direitos</h2>
      <p>
        Pela LGPD, você pode pedir: confirmação de que tratamos seus dados, acesso a eles, correção, exclusão,
        portabilidade, informação sobre com quem compartilhamos e revisão de decisões. Em{' '}
        <Link to="/minha-conta" className="text-brand-800 underline">Minha conta</Link> você mesmo corrige seus dados,
        baixa uma cópia deles em PDF e exclui a conta. Para os demais pedidos, escreva para{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-800 underline">{CONTACT_EMAIL}</a>. Você também pode
        reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>9. Segurança</h2>
      <p>
        Usamos conexão cifrada (HTTPS), senhas guardadas só como hash, controle de acesso em cada pedido, conversa e
        demanda, e limite de tentativas de login. Nenhum sistema é totalmente seguro; se houver um incidente que possa
        trazer risco a você, avisaremos.
      </p>

      <h2>10. Menores de idade</h2>
      <p>O RoçaDireta é destinado a maiores de 18 anos e não coleta, de propósito, dados de crianças e adolescentes.</p>

      <h2>11. Mudanças nesta política</h2>
      <p>Se esta política mudar, a data da versão no topo será atualizada e avisaremos no site.</p>
    </LegalLayout>
  )
}
