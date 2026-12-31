import { Link } from 'react-router'

import { LegalLayout } from '../legal/LegalLayout'
import { CONTACT_EMAIL, CONTROLLER_NAME } from '../legal/legalInfo'

export function TermsPage() {
  return (
    <LegalLayout title="Termos de uso">
      <p>
        Estes termos explicam as regras para usar o RoçaDireta. Ao criar uma conta, você declara que leu e concorda com
        eles e com a <Link to="/privacidade" className="text-brand-800 underline">Política de privacidade</Link>.
      </p>

      <h2>1. O que é o RoçaDireta</h2>
      <p>
        O RoçaDireta é um site que aproxima produtores rurais de quem compra: consumidores, restaurantes, mercados e
        pequenos comércios. Ele é mantido por {CONTROLLER_NAME}, pessoa física.
      </p>
      <p>
        O RoçaDireta <strong>não vende, não compra, não recebe pagamentos e não faz entregas</strong>. A negociação, o
        pagamento, a entrega ou retirada e a qualidade dos produtos são combinados e cumpridos diretamente entre
        produtor e comprador. O site oferece o espaço para anunciar, publicar demandas, conversar e registrar pedidos.
      </p>

      <h2>2. Cadastro e conta</h2>
      <ul>
        <li>Para criar uma conta é preciso ter 18 anos ou mais.</li>
        <li>Informe dados verdadeiros e mantenha-os atualizados.</li>
        <li>A conta é pessoal. Guarde sua senha e não a compartilhe; você responde pelo que for feito com ela.</li>
        <li>Cada conta é de produtor ou de comprador, conforme escolhido no cadastro.</li>
      </ul>

      <h2>3. Responsabilidades de quem produz</h2>
      <ul>
        <li>Anunciar só produtos que você realmente tem, com nome, preço, quantidade e formas de entrega corretos.</li>
        <li>Cumprir a legislação aplicável ao que vende, inclusive sanitária e fiscal.</li>
        <li>
          <strong>Produtos de origem animal</strong> (carnes e aves, peixes, laticínios, ovos e mel) só podem ser
          anunciados com registro no serviço de inspeção sanitária: municipal (SIM), estadual (SIE) ou federal (SIF).
          Ao anunciar um desses produtos, você declara que tem esse registro. A declaração e o número informado são de
          sua responsabilidade: <strong>o RoçaDireta não verifica o registro</strong>.
        </li>
        <li>Honrar os pedidos que aceitar ou avisar o comprador pelo chat quando não puder cumprir.</li>
      </ul>

      <h2>4. Responsabilidades de quem compra</h2>
      <ul>
        <li>Fazer pedidos e demandas com a intenção real de comprar.</li>
        <li>Combinar com o produtor pagamento, entrega ou retirada e cumprir o combinado.</li>
        <li>Conferir o produto ao receber, inclusive o selo de inspeção dos produtos de origem animal.</li>
      </ul>

      <h2>5. O que não é permitido</h2>
      <ul>
        <li>Anunciar produtos proibidos por lei ou sem as autorizações exigidas.</li>
        <li>Usar informações falsas, se passar por outra pessoa ou criar contas para enganar outros usuários.</li>
        <li>Publicar conteúdo ofensivo, discriminatório, enganoso ou que não seja seu, em anúncios, fotos, mensagens ou avaliações.</li>
        <li>Usar o contato de outros usuários para fins que não sejam a negociação combinada no site.</li>
        <li>Tentar acessar dados de outras pessoas, sobrecarregar ou atacar o site.</li>
      </ul>

      <h2>6. Avaliações</h2>
      <p>
        Depois de um pedido concluído, o comprador pode avaliar o produtor uma vez, com nota de 1 a 5 e comentário
        opcional, e pode editar ou excluir essa avaliação quando quiser.
        As avaliações devem ser honestas e sobre aquela negociação. As notas são informativas: não garantem a qualidade
        de ninguém. Avaliações recebidas por produtores aparecem no perfil público.
      </p>

      <h2>7. Assistente de inteligência artificial</h2>
      <p>
        O assistente consulta produtos e demandas publicados no site e sugere opções. Ele pode errar: confira preço,
        disponibilidade e condições com a outra parte antes de fechar negócio. O assistente não publica anúncios, não
        envia ofertas e não faz pedidos por você.
      </p>

      <h2>8. Seu conteúdo</h2>
      <p>
        Você continua dono do que publica (textos e fotos) e declara ter o direito de publicar. Ao publicar, você
        autoriza o RoçaDireta a exibir esse conteúdo no site enquanto ele estiver publicado.
      </p>

      <h2>9. Suspensão e encerramento</h2>
      <p>
        Anúncios ou contas que descumpram estes termos podem ser retirados do ar ou suspensos. Você pode excluir sua
        conta a qualquer momento em Minha conta, depois de concluir ou cancelar os pedidos em andamento. Dúvidas:{' '}
        {CONTACT_EMAIL}.
      </p>

      <h2>10. Limites de responsabilidade</h2>
      <p>
        Como o RoçaDireta não participa das negociações, cada usuário responde pelo que anuncia, pelas informações que
        presta e pelos acordos que faz. O site pode ficar fora do ar por manutenção ou falhas técnicas. Nada nestes
        termos afasta direitos garantidos por lei, inclusive pelo Código de Defesa do Consumidor.
      </p>

      <h2>11. Mudanças nestes termos</h2>
      <p>
        Se estes termos mudarem, a data da versão no topo será atualizada e avisaremos no site. Mudanças importantes
        podem exigir um novo aceite.
      </p>

      <h2>12. Lei aplicável</h2>
      <p>Estes termos seguem as leis do Brasil.</p>
    </LegalLayout>
  )
}
