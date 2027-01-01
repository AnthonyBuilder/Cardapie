<script setup lang="ts">
import { formatBrl, PLAN_LIMITS } from '../../utils/menu'
import { PRO_PRICE_CENTS } from '../../utils/plans'

useHead({ title: 'Conheça o plano Pro — Cardápie', meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="pro-page">
    <header class="pro-header">
      <NuxtLink to="/painel" class="brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink>
      <NuxtLink to="/painel" class="pro-back"><AppIcon name="arrow-left" /> Voltar ao painel</NuxtLink>
    </header>

    <main>
      <section class="pro-hero">
        <div>
          <span class="pro-badge"><AppIcon name="sparkle" /> CARDÁPIE PRO</span>
          <h1>Mais tempo para cuidar do que <em>importa.</em></h1>
          <p>Organize sua rotina, conheça suas vendas e ofereça mais opções aos clientes com ferramentas feitas para o seu restaurante.</p>
          <a href="#assinar" class="btn primary big">Conhecer a assinatura <AppIcon name="arrow-right" /></a>
        </div>
        <div class="pro-hero-card">
          <span class="section-kicker">MAIS ESPAÇO PARA SEUS SABORES</span>
          <strong>{{ PLAN_LIMITS.pro.products }} <small>produtos</small></strong>
          <p>Cadastre mais opções no seu cardápio, mantendo tudo organizado em um só lugar.</p>
          <span class="pro-hero-note"><AppIcon name="check" /> Tudo do plano Grátis também está incluído</span>
        </div>
      </section>

      <section class="pro-benefits" aria-labelledby="pro-benefits-title">
        <div class="pro-section-heading">
          <span class="section-kicker">FEITO PARA A SUA ROTINA</span>
          <h2 id="pro-benefits-title">Mais recursos, menos complicação.</h2>
          <p>Do cadastro dos produtos ao acompanhamento das vendas, o Pro ajuda você a ir além.</p>
        </div>
        <div class="pro-benefit-grid">
          <article><span class="pro-benefit-icon"><AppIcon name="barcode" /></span><h3>Cadastre com código de barras</h3><p>Leia com a câmera ou digite o código para consultar nome, marca, quantidade e foto quando disponíveis. Revise os dados antes de salvar.</p></article>
          <article><span class="pro-benefit-icon"><AppIcon name="bell" /></span><h3>Fique de olho nos pedidos</h3><p>Receba alertas de novos pedidos com o painel aberto e ative o som quando desejar.</p></article>
          <article><span class="pro-benefit-icon"><AppIcon name="plus" /></span><h3>Ofereça adicionais</h3><p>Adicione complementos opcionais aos produtos para que cada cliente monte seu pedido.</p></article>
          <article><span class="pro-benefit-icon"><AppIcon name="chart" /></span><h3>Acompanhe seus resultados</h3><p>Consulte relatórios de pedidos e pagamentos e registre despesas para acompanhar seus números por período.</p></article>
        </div>
      </section>

      <section id="assinar" class="pro-offer">
        <div><span class="section-kicker">UM PASSO A MAIS PARA O SEU NEGÓCIO</span><h2>Pronto para conhecer o Pro?</h2><p>Mais recursos para o seu restaurante, sem comissão por pedido.</p></div>
        <div class="pro-offer-card">
          <span>PLANO PRO</span>
          <p class="pro-price">{{ formatBrl(PRO_PRICE_CENTS) }} <small>/ mês</small></p>
          <p>Até {{ PLAN_LIMITS.pro.products }} produtos e todos os recursos apresentados acima.</p>
          <NuxtLink to="/painel/checkout" class="btn primary block">Continuar para pagamento Pix <AppIcon name="arrow-right" /></NuxtLink>
          <small>O Pix será gerado na próxima etapa.</small>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.pro-page { width: min(100% - 48px, 1100px); margin: 0 auto; padding-bottom: 80px; }
.pro-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 22px 0; }
.pro-back { display: inline-flex; align-items: center; gap: 7px; color: #806f71; font-size: .82rem; font-weight: 700; text-decoration: none; }
.pro-back:hover { color: var(--brand); }
.pro-hero { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); align-items: center; gap: 40px; padding: clamp(32px, 5vw, 60px); border: 1px solid #efd6d2; border-radius: 24px; background: linear-gradient(130deg, #fff5f2, #f8e6e3); }
.pro-badge { display: inline-flex; align-items: center; gap: 7px; padding: 7px 10px; border-radius: 8px; background: #ad3d49; color: #fff; font-size: .66rem; font-weight: 800; letter-spacing: .08em; }
.pro-badge .app-icon { width: 15px; height: 15px; }
.pro-hero h1, .pro-section-heading h2, .pro-offer h2 { font-family: Georgia, serif; font-weight: 500; letter-spacing: -.045em; }
.pro-hero h1 { max-width: 580px; margin: 20px 0; font-size: clamp(2.6rem, 5vw, 4.5rem); }
.pro-hero h1 em { color: #bd5256; }
.pro-hero > div > p { max-width: 480px; color: #755e60; line-height: 1.7; }
.pro-hero .btn { margin-top: 15px; }
.pro-hero-card { padding: 28px; border: 1px solid #f0dfdc; border-radius: 18px; background: #fffdfc; box-shadow: 0 12px 35px #773c3c0d; }
.pro-hero-card > strong { display: block; margin: 12px 0; color: #a93442; font-family: Georgia, serif; font-size: 4.5rem; line-height: 1; }
.pro-hero-card > strong small { font-family: "Segoe UI", sans-serif; font-size: 1rem; }
.pro-hero-card p { color: #806f71; font-size: .87rem; line-height: 1.6; }
.pro-hero-note { display: flex; align-items: center; gap: 8px; padding-top: 15px; border-top: 1px solid #f0e2e0; color: #795b5d; font-size: .77rem; font-weight: 700; }
.pro-hero-note .app-icon { color: #b94a51; }
.pro-benefits { padding: 85px 0; }
.pro-section-heading { max-width: 620px; margin-bottom: 28px; }
.pro-section-heading h2, .pro-offer h2 { margin: 12px 0; font-size: clamp(2rem, 3.5vw, 3rem); }
.pro-section-heading p, .pro-offer > div > p { color: #806f71; line-height: 1.65; }
.pro-benefit-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.pro-benefit-grid article { padding: 22px; border: 1px solid #f0e2e0; border-radius: 16px; background: #fff; }
.pro-benefit-icon { display: grid; place-items: center; width: 44px; height: 44px; margin-bottom: 22px; border-radius: 13px; background: #faeeec; color: #b94a51; }
.pro-benefit-icon .app-icon { width: 21px; height: 21px; }
.pro-benefit-grid h3 { color: #493536; font-size: 1rem; }
.pro-benefit-grid p { margin: 0; color: #806f71; font-size: .82rem; line-height: 1.65; }
.pro-offer { display: grid; grid-template-columns: 1fr minmax(260px, 380px); align-items: center; gap: 32px; padding: 40px; border-radius: 22px; background: #f7e9e6; scroll-margin-top: 20px; }
.pro-offer-card { padding: 25px; border: 1px solid #efd9d5; border-radius: 16px; background: #fff; }
.pro-offer-card > span { color: #a44950; font-size: .68rem; font-weight: 800; letter-spacing: .1em; }
.pro-price { margin: 8px 0; color: #493536; font-family: Georgia, serif; font-size: 2.4rem; font-weight: 700; }
.pro-price small { color: #806f71; font-family: "Segoe UI", sans-serif; font-size: .8rem; font-weight: 500; }
.pro-offer-card > p:not(.pro-price), .pro-offer-card > small { color: #806f71; font-size: .8rem; line-height: 1.6; }
.pro-offer-card .btn { margin: 18px 0 10px; }
@media (max-width: 850px) {
  .pro-benefit-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .pro-page { width: min(100% - 28px, 1100px); padding-bottom: 50px; }
  .pro-header { padding: 18px 0; }
  .pro-header .brand { font-size: 1rem; }
  .pro-back { font-size: .75rem; }
  .pro-hero { grid-template-columns: 1fr; gap: 25px; padding: 25px; }
  .pro-hero .btn { width: 100%; }
  .pro-hero-card { padding: 22px; }
  .pro-benefits { padding: 55px 0; }
  .pro-benefit-grid { grid-template-columns: 1fr; }
  .pro-offer { grid-template-columns: 1fr; gap: 16px; padding: 24px; }
}
</style>
