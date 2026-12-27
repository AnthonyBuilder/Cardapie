<script setup lang="ts">
const benefits = ['Seu link exclusivo', 'Pedidos no WhatsApp', 'Sem comissão por pedido', 'Feito para celular']

useHead({
  title: 'Cardapie — cardápio digital para restaurantes',
  meta: [{ name: 'description', content: 'Monte o cardápio do seu restaurante, compartilhe o link ou o QR Code e receba os pedidos no WhatsApp. Sem comissão por pedido.' }],
})
</script>

<template>
  <div class="landing">
    <header class="topbar wrap">
      <NuxtLink class="brand" to="/" aria-label="Cardapie — início"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink>
      <nav class="top-links" aria-label="Navegação principal">
        <a href="#como-funciona">Como funciona</a>
        <a href="#planos">Planos</a>
      </nav>
      <div class="top-actions">
        <NuxtLink class="btn ghost" to="/entrar">Entrar</NuxtLink>
        <NuxtLink class="btn primary" to="/entrar?modo=cadastro">Começar grátis <span aria-hidden="true">↗</span></NuxtLink>
      </div>
    </header>

    <main>
      <section class="hero wrap">
        <div class="hero-copy">
          <div class="eyebrow"><span class="eyebrow-dot" /> SIMPLES PARA VOCÊ. DELICIOSO PARA SEU CLIENTE.</div>
          <h1>Seu cardápio merece <em>ser visto.</em></h1>
          <p>Seu restaurante online, do seu jeito. Crie um cardápio digital bonito e receba pedidos direto no WhatsApp.</p>
          <div class="hero-actions">
            <NuxtLink class="btn primary big" to="/entrar?modo=cadastro">Criar meu cardápio grátis <span aria-hidden="true">↗</span></NuxtLink>
            <a class="text-link" href="#como-funciona">Conhecer a plataforma <span aria-hidden="true">↓</span></a>
          </div>
          <div class="hero-proof"><span class="proof-icon"><AppIcon name="sparkle" /></span><span><strong>Comece sem complicação</strong><br>Grátis e sem cartão de crédito.</span></div>
        </div>

        <div class="hero-art" aria-label="Ilustração de um cardápio digital">
          <div class="art-orbit orbit-one" /><div class="art-orbit orbit-two" />
          <div class="art-note"><span class="note-icon">↗</span><span><strong>Mais perto</strong><br>dos seus clientes</span></div>
          <div class="menu-preview">
            <div class="preview-top"><span class="preview-logo"><AppIcon name="sparkle" /></span><span>cardapie<span class="brand-dot">.</span></span><span class="preview-dots">•••</span></div>
            <div class="preview-cover"><div class="food-plate"><span class="food-center"><AppIcon name="sparkle" /></span></div><span class="cover-label">FEITO COM CARINHO ♡</span></div>
            <div class="preview-content">
              <span class="preview-status"><span /> ABERTO AGORA</span>
              <h2>Sabor da casa<span class="brand-dot">.</span></h2>
              <p>Seu próximo pedido favorito está aqui.</p>
              <div class="preview-tabs"><span>Destaques</span><span>Pratos</span><span>Bebidas</span></div>
              <div class="preview-item"><div><strong>Feito para compartilhar</strong><small>Escolha seus favoritos</small><b>R$ 32,90</b></div><div class="preview-food"><AppIcon name="sparkle" /></div></div>
            </div>
          </div>
          <div class="art-message"><span class="message-icon">✓</span><span><strong>Novo pedido!</strong><br>Direto no WhatsApp</span></div>
          <span class="art-sparkle sparkle-one"><AppIcon name="sparkle" /></span><span class="art-sparkle sparkle-two">✦</span>
        </div>
      </section>

      <div class="benefit-strip">
        <div class="benefit-viewport" tabindex="0" role="region" aria-label="Benefícios do Cardapie">
          <div class="benefit-track">
            <div v-for="copy in 2" :key="copy" class="benefit-list" :aria-hidden="copy === 2 ? 'true' : undefined">
              <span v-for="benefit in benefits" :key="benefit"><b aria-hidden="true"><AppIcon name="sparkle" /></b> {{ benefit }}</span>
            </div>
          </div>
        </div>
      </div>

      <section id="como-funciona" class="features-section wrap">
        <div class="section-heading"><div><span class="section-kicker">MAIS SABOR, MENOS COMPLICAÇÃO</span><h2>Tudo o que seu restaurante<br>precisa para <em>acontecer.</em></h2></div><p>Do primeiro clique ao próximo pedido, a gente deixa tudo mais simples para você.</p></div>
        <div class="features">
          <article class="feature-card"><span class="feature-number">01 / SEU CARDÁPIO</span><span class="feature-icon peach"><AppIcon name="menu" /></span><h3>Monte do seu jeito.</h3><p>Organize categorias, adicione fotos, preços e deixe tudo com a cara do seu restaurante.</p></article>
          <article class="feature-card"><span class="feature-number">02 / COMPARTILHE</span><span class="feature-icon yellow"><AppIcon name="share" /></span><h3>Seu link vai longe.</h3><p>Compartilhe seu link ou QR Code nas mesas, embalagens e redes sociais.</p></article>
          <article class="feature-card"><span class="feature-number">03 / RECEBA PEDIDOS</span><span class="feature-icon green"><AppIcon name="message" /></span><h3>Converse e venda.</h3><p>O cliente escolhe os itens e envia o pedido prontinho para seu WhatsApp.</p></article>
        </div>
      </section>

      <section id="planos" class="pricing wrap">
        <div class="pricing-intro"><span class="section-kicker">FEITO PARA CRESCER COM VOCÊ</span><h2>Um bom começo<br>é <em>de graça.</em></h2><p>Comece hoje, apresente seus sabores e faça seu negócio chegar mais longe.</p><span class="pricing-flower" aria-hidden="true"><AppIcon name="sparkle" /></span></div>
        <div class="plans">
          <article class="plan-card"><div class="plan-top"><span>PARA COMEÇAR</span><span class="plan-tag">DISPONÍVEL</span></div><h3>Grátis</h3><p class="plan-price">R$ 0 <small>/ para começar</small></p><p>O essencial para colocar seu cardápio no mundo.</p><ul><li>Até 7 produtos</li><li>Painel de pedidos e Pix manual</li><li>Link e QR Code próprios</li></ul><NuxtLink class="btn primary block" to="/entrar?modo=cadastro">Criar cardápio grátis ↗</NuxtLink></article>
          <article class="plan-card plan-pro"><div class="plan-top"><span>PARA IR ALÉM</span><span class="plan-tag">PARA NEGÓCIOS</span></div><h3>Pro</h3><p class="plan-price">R$ 25,90 <small>/ por mês</small></p><p>Mais possibilidades para o seu restaurante crescer.</p><ul><li>Até 40 produtos</li><li>Alertas sonoros de pedidos</li><li>Adicionais para produtos</li><li>Relatório dos últimos 30 dias</li><li>Link e QR Code próprios</li></ul><NuxtLink class="btn block" to="/entrar?modo=cadastro">Assinar plano Pro ↗</NuxtLink></article>
        </div>
      </section>
    </main>
    <footer class="foot wrap"><NuxtLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink><p>Feito para quem coloca amor à mesa.</p><small>© {{ new Date().getFullYear() }} Cardapie</small></footer>
  </div>
</template>
