<script setup lang="ts">
import { formatBrl, PLAN_LIMITS } from '../utils/menu'
import { PRO_PRICE_CENTS } from '../utils/plans'
import { SITE_ORIGIN } from '../utils/site'

const benefits = [
  { label: 'Seu link exclusivo', icon: 'link' },
  { label: 'Pedidos no painel', icon: 'orders' },
  { label: 'Sem comissão por pedido', icon: 'check' },
  { label: 'Feito para celular', icon: 'mobile' },
] as const

useHead({
  title: 'Cardápie — cardápio digital para restaurantes',
  link: [{ rel: 'canonical', href: `${SITE_ORIGIN}/` }],
  meta: [
    { name: 'description', content: 'Crie seu cardápio digital, compartilhe por link ou QR Code e acompanhe pedidos no painel. Comece grátis e sem comissão por pedido.' },
    { name: 'google-site-verification', content: 'ZiH1fmC9ue0M_D6SNDrHfSUkzpzUhfQcFmdWeOZGVTA' },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'Cardápie' },
    { property: 'og:title', content: 'Cardápie — cardápio digital para restaurantes' },
    { property: 'og:description', content: 'Crie seu cardápio digital, compartilhe por link ou QR Code e acompanhe pedidos no painel. Comece grátis e sem comissão por pedido.' },
    { property: 'og:url', content: `${SITE_ORIGIN}/` },
  ],
})
</script>

<template>
  <div class="landing">
    <header class="topbar wrap">
      <NuxtLink class="brand" to="/" aria-label="Cardápie — início"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink>
      <nav class="top-links" aria-label="Navegação principal">
        <a href="#como-funciona">Como funciona</a>
        <a href="#recursos">Recursos</a>
        <a href="#planos">Planos</a>
      </nav>
      <div class="top-actions">
        <NuxtLink class="btn ghost" to="/entrar">Entrar</NuxtLink>
        <NuxtLink class="btn primary" to="/entrar?modo=cadastro">Começar grátis <AppIcon name="arrow-up-right" /></NuxtLink>
      </div>
    </header>

    <main>
      <section class="hero wrap">
        <div class="hero-copy">
          <div class="eyebrow"><span class="eyebrow-dot" /> SIMPLES PARA VOCÊ. DELICIOSO PARA SEU CLIENTE.</div>
          <h1>Seu cardápio merece <em>ser visto.</em></h1>
          <p>Crie seu cardápio digital, compartilhe com seus clientes e acompanhe os pedidos em um só lugar.</p>
          <div class="hero-actions">
            <NuxtLink class="btn primary big" to="/entrar?modo=cadastro">Criar meu cardápio grátis <AppIcon name="arrow-up-right" /></NuxtLink>
            <a class="text-link" href="#como-funciona">Conhecer a plataforma <AppIcon name="down" /></a>
          </div>
          <a class="barcode-highlight" href="#planos">
            <span class="barcode-highlight-icon"><AppIcon name="barcode" /></span>
            <span><strong>Cadastre produtos pelo código de barras <span class="resource-tag">PRO</span></strong><small>Leia com a câmera e consulte dados para preencher o cadastro.</small></span>
            <AppIcon name="arrow-right" />
          </a>
          <div class="hero-proof"><span class="proof-icon"><AppIcon name="sparkle" /></span><span><strong>Comece sem complicação</strong><br>Grátis e sem cartão de crédito.</span></div>
        </div>

        <div class="hero-art" aria-label="Ilustração de um cardápio digital">
          <div class="art-orbit orbit-one" /><div class="art-orbit orbit-two" />
          <div class="art-note"><span class="note-icon"><AppIcon name="arrow-up-right" /></span><span><strong>Mais perto</strong><br>dos seus clientes</span></div>
          <div class="menu-preview">
            <div class="preview-top"><span class="preview-logo"><AppIcon name="sparkle" /></span><span>cardápie<span class="brand-dot">.</span></span><span class="preview-dots">•••</span></div>
            <div class="preview-cover"><div class="food-plate"><span class="food-center"><AppIcon name="utensils" /></span></div><span class="cover-label">FEITO COM CARINHO ♡</span></div>
            <div class="preview-content">
              <span class="preview-status"><span /> ABERTO AGORA</span>
              <h2>Sabor da casa<span class="brand-dot">.</span></h2>
              <p>Seu próximo pedido favorito está aqui.</p>
              <div class="preview-tabs"><span>Destaques</span><span>Pratos</span><span>Bebidas</span></div>
              <div class="preview-item"><div><strong>Feito para compartilhar</strong><small>Escolha seus favoritos</small><b>R$ 32,90</b></div><div class="preview-food"><AppIcon name="utensils" /></div></div>
            </div>
          </div>
          <div class="art-message"><span class="message-icon"><AppIcon name="bell" /></span><span><strong>Novo pedido!</strong><br>Confira no painel</span></div>
          <span class="art-sparkle sparkle-one"><AppIcon name="sparkle" /></span><span class="art-sparkle sparkle-two"><AppIcon name="sparkle" /></span>
        </div>
      </section>

      <div class="benefit-strip">
        <div class="benefit-viewport" tabindex="0" role="region" aria-label="Benefícios do Cardápie">
          <div class="benefit-track">
            <div v-for="copy in 2" :key="copy" class="benefit-list" :aria-hidden="copy === 2 ? 'true' : undefined">
              <span v-for="benefit in benefits" :key="benefit.label"><b aria-hidden="true"><AppIcon :name="benefit.icon" /></b> {{ benefit.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <section id="como-funciona" class="features-section wrap">
        <div class="section-heading"><div><span class="section-kicker">MAIS SABOR, MENOS COMPLICAÇÃO</span><h2>Tudo o que seu restaurante<br>precisa para <em>acontecer.</em></h2></div><p>Do primeiro clique ao próximo pedido, a gente deixa tudo mais simples para você.</p></div>
        <div class="features">
          <article class="feature-card"><span class="feature-number">01 / SEU CARDÁPIO</span><span class="feature-icon peach"><AppIcon name="menu" /></span><h3>Monte do seu jeito.</h3><p>Organize categorias, adicione fotos, preços e deixe tudo com a cara do seu restaurante.</p></article>
          <article class="feature-card"><span class="feature-number">02 / COMPARTILHE</span><span class="feature-icon yellow"><AppIcon name="share" /></span><h3>Seu link vai longe.</h3><p>Compartilhe seu link ou QR Code nas mesas, embalagens e redes sociais.</p></article>
          <article class="feature-card"><span class="feature-number">03 / RECEBA PEDIDOS</span><span class="feature-icon green"><AppIcon name="orders" /></span><h3>Receba e acompanhe.</h3><p>Veja os pedidos no painel e compartilhe os detalhes pelo WhatsApp.</p></article>
        </div>
      </section>

      <section id="recursos" class="landing-resources wrap">
        <div class="section-heading">
          <div><span class="section-kicker">MAIS TEMPO PARA O SEU NEGÓCIO</span><h2>Do pedido à entrega,<br>tudo mais <em>claro.</em></h2></div>
          <p>Ferramentas para organizar a rotina do restaurante e manter seus clientes informados.</p>
        </div>
        <div class="resource-group-heading"><h3>O essencial para começar</h3><span>Disponível em todos os planos</span></div>
        <div class="resource-grid">
          <article class="resource-card"><span class="resource-icon"><AppIcon name="orders" /></span><div><h4>Pedidos organizados</h4><p>Confira itens, modalidade, pagamento e situação em um só painel.</p></div></article>
          <article class="resource-card"><span class="resource-icon"><AppIcon name="link" /></span><div><h4>Cliente acompanha</h4><p>Após enviar o pedido, seu cliente pode acessar um link para acompanhar o status.</p></div></article>
          <article class="resource-card"><span class="resource-icon"><AppIcon name="qr" /></span><div><h4>Divulgue facilmente</h4><p>Compartilhe seu link ou baixe o QR Code para colocar onde seus clientes estão.</p></div></article>
          <article class="resource-card"><span class="resource-icon"><AppIcon name="ticket" /></span><div><h4>Cupons de desconto</h4><p>Crie cupons de valor fixo para enviar aos clientes e incentivar a próxima compra.</p></div></article>
        </div>
        <div class="pro-resources">
          <div class="pro-resources-intro">
            <span class="pro-resources-badge"><AppIcon name="sparkle" /> CARDÁPIE PRO</span>
            <h3>Mais recursos para ir <em>além.</em></h3>
            <p>Ganhe tempo e tenha mais controle da rotina com as ferramentas exclusivas do Pro.</p>
            <a class="pro-resources-link" href="#planos">Conhecer o plano Pro <AppIcon name="arrow-right" /></a>
          </div>
          <div class="pro-resource-grid">
            <article class="resource-card"><span class="resource-icon"><AppIcon name="barcode" /></span><div><h4>Cadastro por código de barras</h4><p>Leia com a câmera ou digite o código e consulte nome, marca e quantidade, quando disponíveis.</p></div></article>
            <article class="resource-card"><span class="resource-icon"><AppIcon name="bell" /></span><div><h4>Alertas no painel</h4><p>Receba avisos de novos pedidos com o painel aberto e ative o som quando desejar.</p></div></article>
            <article class="resource-card"><span class="resource-icon"><AppIcon name="plus" /></span><div><h4>Adicionais para escolher</h4><p>Ofereça complementos opcionais para deixar cada pedido do jeito do cliente.</p></div></article>
            <article class="resource-card"><span class="resource-icon"><AppIcon name="chart" /></span><div><h4>Relatórios e despesas</h4><p>Consulte pedidos por situação, pagamentos, produtos e despesas por período.</p></div></article>
          </div>
        </div>
      </section>

      <section id="planos" class="pricing wrap">
        <div class="pricing-intro"><span class="section-kicker">FEITO PARA CRESCER COM VOCÊ</span><h2>Um bom começo<br>é <em>de graça.</em></h2><p>Comece hoje, apresente seus sabores e faça seu negócio chegar mais longe.</p><span class="pricing-flower" aria-hidden="true"><AppIcon name="sparkle" /></span></div>
        <div class="plans">
          <article class="plan-card"><div class="plan-top"><span>PARA COMEÇAR</span><span class="plan-tag">DISPONÍVEL</span></div><h3>Grátis</h3><p class="plan-price">R$ 0 <small>/ para começar</small></p><p>O essencial para colocar seu cardápio no mundo.</p><ul><li><AppIcon name="check" /> Até {{ PLAN_LIMITS.free.products }} produtos</li><li><AppIcon name="check" /> Painel de pedidos e Pix manual</li><li><AppIcon name="check" /> Link, QR Code e acompanhamento</li><li><AppIcon name="check" /> Cupons de desconto</li></ul><NuxtLink class="btn primary block" to="/entrar?modo=cadastro">Criar cardápio grátis <AppIcon name="arrow-up-right" /></NuxtLink></article>
          <article class="plan-card plan-pro"><div class="plan-top"><span>PARA IR ALÉM</span><span class="plan-tag">PARA NEGÓCIOS</span></div><h3>Pro</h3><p class="plan-price">{{ formatBrl(PRO_PRICE_CENTS) }} <small>/ por mês</small></p><p>Mais possibilidades para o seu restaurante crescer.</p><ul><li><AppIcon name="check" /> Até 40 produtos</li><li><AppIcon name="check" /> Cadastro por código de barras</li><li><AppIcon name="check" /> Alertas de pedidos no painel</li><li><AppIcon name="check" /> Adicionais para produtos</li><li><AppIcon name="check" /> Relatórios e controle de despesas</li><li><AppIcon name="check" /> Tudo do plano Grátis</li></ul><NuxtLink class="btn block" to="/entrar?modo=cadastro">Conhecer o plano Pro <AppIcon name="arrow-up-right" /></NuxtLink></article>
        </div>
      </section>
      <section class="landing-faq wrap">
        <div><span class="section-kicker">SIMPLIFIQUE SUA ROTINA</span><h2>Ficou alguma dúvida<span class="brand-dot">?</span></h2><p>O essencial para começar com o Cardápie.</p></div>
        <div class="faq-list">
          <details><summary>Como meus clientes fazem pedidos?<AppIcon name="chevron" /></summary><div class="faq-answer"><div><p>Eles acessam seu link ou QR Code, escolhem os itens e enviam o pedido. Depois, podem compartilhar os detalhes pelo WhatsApp.</p></div></div></details>
          <details><summary>O Cardápie cobra comissão por pedido?<AppIcon name="chevron" /></summary><div class="faq-answer"><div><p>Não. O plano Grátis não tem mensalidade e o Pro tem o valor mensal informado acima, sem comissão por pedido.</p></div></div></details>
          <details><summary>Como funcionam os alertas do Pro?<AppIcon name="chevron" /></summary><div class="faq-answer"><div><p>Os avisos aparecem com o painel aberto. O som precisa ser ativado e depende das permissões do navegador.</p></div></div></details>
        </div>
      </section>
      <section class="landing-cta wrap"><div><span class="section-kicker">SEU RESTAURANTE, MAIS PERTO</span><h2>Seu próximo pedido começa aqui<span>.</span></h2><p>Monte seu cardápio e compartilhe com seus clientes.</p></div><NuxtLink class="btn big" to="/entrar?modo=cadastro">Começar gratuitamente <AppIcon name="arrow-up-right" /></NuxtLink></section>
    </main>
    <footer class="foot wrap"><NuxtLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink><p>Feito para quem coloca amor à mesa.</p><nav class="footer-legal" aria-label="Informações legais"><NuxtLink to="/termos">Termos de Uso</NuxtLink><NuxtLink to="/privacidade">Privacidade</NuxtLink></nav><small>© {{ new Date().getFullYear() }} Cardápie</small></footer>
  </div>
</template>
