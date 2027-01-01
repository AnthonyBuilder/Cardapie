<script setup lang="ts">
import { SITE_ORIGIN } from '../utils/site'

useHead({
  title: 'Política de Privacidade — Cardápie',
  link: [{ rel: 'canonical', href: `${SITE_ORIGIN}/privacidade` }],
  meta: [{ name: 'description', content: 'Como o Cardápie trata dados pessoais de restaurantes e clientes.' }],
})
</script>

<template>
  <main class="legal-page">
    <header class="legal-header">
      <NuxtLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink>
      <NuxtLink class="checkout-back" to="/"><AppIcon name="arrow-left" /> Voltar ao início</NuxtLink>
    </header>
    <article class="card legal-content">
      <span class="section-kicker">SEUS DADOS</span>
      <h1>Política de Privacidade</h1>
      <p class="legal-updated">Versão 4 de <time datetime="2027-01-01">1º de janeiro de 2027</time></p>
      <p>Esta política descreve o tratamento de dados no Cardápie, operado por Zeta Soluções Tecnologicas LTDA. Para dúvidas ou solicitações, escreva para <a href="mailto:zetasolucoes@gmail.com">zetasolucoes@gmail.com</a>.</p>

      <section><h2>1. Dados tratados</h2><p>Para a conta do restaurante, são utilizados dados como e-mail de autenticação, nome e informações do estabelecimento, incluindo contato, endereço, horários, chave Pix e imagens quando fornecidos. Registramos a versão e a data do aceite dos documentos no cadastro de novos restaurantes.</p><p>Nos pedidos, tratamos nome, telefone, itens, valores, forma de pagamento, situação, observações e, conforme a modalidade, endereço de entrega ou número da mesa. Um e-mail também pode ser fornecido em alguns fluxos. No painel, o restaurante pode registrar quantidades em estoque e descrições, valores e datas de despesas. Evite inserir informações sensíveis nas observações e descrições.</p><p>Dados técnicos, como endereço IP, podem ser utilizados para limitar requisições e proteger o serviço.</p></section>
      <section><h2>2. Finalidades e responsabilidades</h2><p>Usamos os dados para autenticar usuários, disponibilizar cardápios, receber e acompanhar pedidos, viabilizar pagamentos, prestar suporte e proteger a plataforma, observadas as bases legais aplicáveis.</p><p>O restaurante recebe os dados de seus clientes para atender aos pedidos e tem responsabilidades próprias sobre esse uso. Para questões sobre um pedido específico, o cliente também pode procurar o restaurante.</p></section>
      <section><h2>3. Informações públicas e compartilhamento</h2><p>O cardápio publica informações cadastradas pelo restaurante, incluindo seu contato e sua chave Pix quando informados. Qualquer pessoa com o link de acompanhamento pode ver a situação do pedido, nomes, quantidades e fotos dos itens, mas não os dados de contato, endereço ou observações nessa página.</p><p>O Cardápie utiliza serviços do Firebase/Google para autenticação e armazenamento e do Mercado Pago para cobranças do plano. Se o usuário escolher entrar com a Apple, a autenticação também envolverá os serviços da Apple, que pode fornecer um endereço de e-mail privado. Se o usuário escolher compartilhar dados pelo WhatsApp, eles serão enviados por esse serviço. Esses fornecedores possuem políticas próprias e podem tratar dados em outros países.</p></section>
      <section><h2>4. Cookies e armazenamento no navegador</h2><p>Um cookie de sessão mantém o acesso ao painel. O navegador também pode guardar o carrinho, nome e endereço informados, além de uma tentativa ou confirmação de pedido na sessão, para ajudar na continuidade do uso. O usuário pode limpar esses dados nas configurações do navegador, mas isso pode encerrar a sessão ou impedir a recuperação do pedido.</p><p>Para permitir pedir novamente, os últimos 20 pedidos confirmados em cada restaurante podem ser guardados neste navegador, incluindo identificador, data, itens, adicionais e valores, mas não dados de contato, endereço ou observações. Pessoas que usam o mesmo navegador podem visualizar o histórico e acessar o acompanhamento desses pedidos. O histórico pode ser apagado no cardápio ou nas configurações do navegador e não é sincronizado entre dispositivos.</p></section>
      <section><h2>5. Retenção e segurança</h2><p>Não há atualmente um prazo automático de exclusão configurado para todos os dados. Pedidos de exclusão serão analisados considerando a finalidade do tratamento e eventuais obrigações legais. São utilizadas medidas de proteção, mas nenhum sistema está livre de riscos.</p></section>
      <section><h2>6. Seus direitos</h2><p>Você pode solicitar informações sobre seus dados, correção, exclusão e outros direitos previstos na legislação aplicável pelo e-mail <a href="mailto:zetasolucoes@gmail.com">zetasolucoes@gmail.com</a>. A solicitação será analisada, podendo ser necessária a confirmação da identidade e a manutenção de dados quando houver obrigação ou outra base legal.</p></section>
      <section><h2>7. Atualizações</h2><p>Esta política pode ser atualizada. A versão vigente estará disponível nesta página. Consulte também os <NuxtLink to="/termos">Termos de Uso</NuxtLink>.</p></section>
    </article>
    <footer class="legal-footer"><NuxtLink to="/termos">Termos de Uso</NuxtLink><NuxtLink to="/">Página inicial</NuxtLink></footer>
  </main>
</template>
