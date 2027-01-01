<script setup lang="ts">
import { SITE_ORIGIN } from '../utils/site'

useHead({
  title: 'Termos de Uso — Cardapie',
  link: [{ rel: 'canonical', href: `${SITE_ORIGIN}/termos` }],
  meta: [{ name: 'description', content: 'Termos de uso da plataforma Cardapie.' }],
})
</script>

<template>
  <main class="legal-page">
    <header class="legal-header">
      <NuxtLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink>
      <NuxtLink class="checkout-back" to="/"><AppIcon name="arrow-left" /> Voltar ao início</NuxtLink>
    </header>
    <article class="card legal-content">
      <span class="section-kicker">INFORMAÇÕES IMPORTANTES</span>
      <h1>Termos de Uso</h1>
      <p class="legal-updated">Versão 3 de <time datetime="2026-12-28">28 de dezembro de 2026</time></p>
      <p>O Cardapie é uma plataforma de cardápios digitais operada por Zeta Soluções Tecnologicas LTDA. Estes termos se aplicam ao uso da plataforma por restaurantes e seus clientes. Contato: <a href="mailto:zetasolucoes@gmail.com">zetasolucoes@gmail.com</a>.</p>

      <section><h2>1. A plataforma</h2><p>O Cardapie permite que restaurantes criem cardápios, divulguem links e QR Codes e recebam pedidos. A plataforma disponibiliza ferramentas de organização, mas a preparação, entrega, cobrança e atendimento do pedido são de responsabilidade do restaurante.</p></section>
      <section><h2>2. Cadastro e uso da conta</h2><p>O responsável pelo restaurante deve fornecer informações corretas, proteger suas credenciais e utilizar a plataforma de forma lícita. Ao criar seu restaurante, ele declara ter poderes para aceitar estes termos em nome do negócio.</p><p>Não é permitido utilizar o serviço para fraudes, violar direitos de terceiros ou interferir no funcionamento da plataforma.</p></section>
      <section><h2>3. Cardápios e pedidos</h2><p>O restaurante é responsável por produtos, fotos, preços, disponibilidade, informações de contato e condições de entrega que publica. Confirme com o restaurante dúvidas, alterações, pagamentos ou problemas relativos ao pedido.</p><p>Depois do envio, o cliente pode acompanhar a situação pelo link fornecido. Qualquer pessoa com esse link pode visualizar a situação, nomes, quantidades e fotos dos itens; compartilhe-o com cuidado.</p></section>
      <section><h2>4. Planos e pagamentos</h2><p>Os recursos, limites, preços, periodicidade e forma de pagamento são informados na plataforma e no checkout antes da contratação. O plano Grátis e o Pro possuem limites diferentes. Alguns recursos podem deixar de estar disponíveis se o restaurante retornar ao plano Grátis.</p><p>Pagamentos ao Cardapie podem ser processados pelo Mercado Pago. Quando uma contratação utilizar cobrança recorrente, as condições e a autorização aplicáveis serão apresentadas pelo provedor de pagamento. O Pix exibido pelo restaurante para seus clientes é separado do pagamento do plano Cardapie; sua confirmação é feita manualmente pelo restaurante.</p></section>
      <section><h2>5. Cancelamento e reembolso</h2><p>Solicitações de cancelamento e reembolso podem ser enviadas para <a href="mailto:zetasolucoes@gmail.com">zetasolucoes@gmail.com</a>. Cada solicitação será analisada conforme as condições da contratação e a legislação aplicável, incluindo eventual direito de arrependimento. Se houver cobrança recorrente, verifique também a situação junto ao provedor de pagamento.</p></section>
      <section><h2>6. Disponibilidade e alterações</h2><p>O serviço pode sofrer interrupções para manutenção ou por falhas de conexão e de fornecedores. Os recursos e estes termos podem ser atualizados; a versão vigente ficará disponível nesta página.</p></section>
      <section><h2>7. Privacidade e contato</h2><p>O tratamento de dados é descrito na <NuxtLink to="/privacidade">Política de Privacidade</NuxtLink>. Dúvidas sobre estes termos podem ser encaminhadas para <a href="mailto:zetasolucoes@gmail.com">zetasolucoes@gmail.com</a>.</p></section>
    </article>
    <footer class="legal-footer"><NuxtLink to="/privacidade">Política de Privacidade</NuxtLink><NuxtLink to="/">Página inicial</NuxtLink></footer>
  </main>
</template>
