# Cardavo
Cardapio online

## Firebase

A configuração do app web está em `.env` (não versionado) e no `.env.example`; ela aponta para o projeto `cardapie-a6e64`. O `.firebaserc` também seleciona esse projeto para comandos da Firebase CLI.

Para operações do servidor com Firebase Admin, configure Application Default Credentials no ambiente ou defina `NUXT_FIREBASE_CLIENT_EMAIL` e `NUXT_FIREBASE_PRIVATE_KEY` com uma conta de serviço do mesmo projeto. Não use credenciais de conta de serviço no navegador nem as versione.

## Domínio e Google Search Console

O endereço canônico é `https://cardapie.online`. A página inicial contém a meta tag de verificação do Google; `robots.txt` aponta para o sitemap das páginas institucionais. Cardápios e produtos têm URLs canônicas próprias, mas não são listados automaticamente no sitemap.

Após publicar, conecte o domínio ao provedor de hospedagem, configure HTTPS e redirecione eventuais domínios antigos e `www` para `https://cardapie.online`, preservando caminhos e parâmetros. No Firebase Authentication, autorize `cardapie.online`; confira também as configurações de retorno e notificações do Mercado Pago.

No Google Search Console, adicione a propriedade de prefixo `https://cardapie.online/`, verifique-a pela tag HTML e envie `https://cardapie.online/sitemap.xml`. Para uma propriedade do tipo domínio, adicione no DNS o registro TXT `google-site-verification=ZiH1fmC9ue0M_D6SNDrHfSUkzpzUhfQcFmdWeOZGVTA` e verifique-a no Search Console. A publicação, a verificação e a indexação dependem dos serviços externos.

Carrinhos, históricos e sessões do navegador são isolados por domínio e não são transferidos automaticamente de um endereço antigo.

## Acesso e recuperação de senha

Ative o provedor de e-mail e senha e a proteção contra enumeração de e-mails no Firebase Authentication, e configure o modelo de e-mail de redefinição. Na tela de entrada, a recuperação envia o link pelo Firebase; contas que usam apenas Google ou Apple devem entrar pelo respectivo provedor. Confira os domínios autorizados e a entrega dos e-mails antes de publicar.

O botão de login com Apple está oculto. Para disponibilizá-lo no futuro, configure o Sign in with Apple na conta Apple Developer, incluindo um Services ID, o domínio e a URL de retorno informados pelo Firebase. No Firebase Authentication, ative o provedor Apple, preencha as credenciais exigidas e adicione o botão novamente. O cadastro de um novo restaurante continua exigindo aceite dos termos após o login. Contas já existentes com outro método de acesso não são vinculadas automaticamente.

## Identidade dos cardápios

Os cardápios públicos usam a cor padrão do Cardavo. Cores personalizadas salvas anteriormente são preservadas nos dados do restaurante, mas não são aplicadas ao cardápio.

## Primeiros passos

Após criar um restaurante, o painel apresenta um guia opcional para preencher os dados do restaurante e cadastrar produtos. O guia pode ser fechado e reaberto no painel; as alterações precisam ser salvas no botão no topo.

Na aba Cardápio, os produtos aparecem em listas por categoria. Clique em um produto para editar e use **Salvar alterações** no topo para guardar as mudanças.

No plano Pro, na edição de um produto, é possível ler o código de barras com a câmera ou digitá-lo e consultar o Open Food Facts. A consulta envia o código ao serviço externo; os dados encontrados são sugestões colaborativas e devem ser revisados antes de aplicá-los e salvar. A câmera exige permissão e HTTPS (ou localhost). Nome, marca e quantidade dependem do catálogo; preço e foto não são importados. O catálogo não contém todos os produtos e o cadastro manual continua disponível nos dois planos. Dados do Open Food Facts estão sujeitos à [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

Em **Relatórios e despesas**, o menu organiza visão geral, pedidos, financeiro, despesas e histórico de vendas. O período é compartilhado entre os relatórios e despesas; o histórico lista todos os pedidos, independentemente do período. Na seção de pedidos, a tabela permite filtrar por situação e consultar os itens. O total da tabela exclui pedidos cancelados; o filtro de situação não altera os gráficos e demais resumos financeiros.

No painel, os menus de **Cardápio** e **Restaurante** organizam produtos, itens arquivados e configurações por seção. O cardápio permite navegar por categoria; os itens arquivados também são agrupados por categoria. Alterações no cardápio e nos dados do restaurante devem ser salvas no topo da página; cupons são salvos ao serem criados.

No painel, **Conheça o plano Pro** apresenta os recursos e o valor antes de encaminhar ao checkout Pix.

O plano grátis permite cadastrar até 10 produtos. Se uma conta voltar ao plano grátis com mais produtos, eles permanecem salvos, mas apenas até 10 disponíveis aparecem no cardápio; para salvar alterações, é preciso reduzir a quantidade ou voltar ao Pro.

Em Restaurante, estabelecimentos dos dois planos podem criar cupons de valor fixo, copiar o código ou compartilhar cupons disponíveis pelo WhatsApp. Cada código pode ser usado uma vez e não tem validade automática. O desconto é limitado ao total do pedido, incluindo entrega; o pedido mínimo continua considerando o subtotal antes do desconto. A consulta no carrinho não reserva o cupom: o uso é confirmado ao enviar o pedido. Um pedido cancelado libera o cupom; se ele já tiver sido usado novamente, o pedido cancelado não poderá ser reativado. Pedidos com total zero são identificados como sem pagamento.

Em Restaurante, selecione as formas de pagamento aceitas e salve as alterações. Pix exige uma chave cadastrada; cartões bancários são escolhidos por débito ou crédito, sem bandeira. As opções usam ícones genéricos e não processam pagamentos: o restaurante deve combinar e confirmar o recebimento manualmente. Cardápios antigos mantêm a opção de combinar e, quando há chave, Pix, até serem configurados.

## Termos e privacidade

Os documentos estão nas páginas `/termos` e `/privacidade`. O cadastro de novos restaurantes exige aceite e registra a versão e a data no servidor; contas existentes não são bloqueadas. As versões anteriores estão preservadas no histórico Git. Antes de alterar os documentos, preserve a versão anterior e atualize `LEGAL_VERSION` em `utils/legal.ts` e a data exibida nas páginas. Os textos devem ser revisados por profissional jurídico.

## Status dos pedidos

Novos pedidos exigem um telefone para contato. No painel, após salvar a situação, o restaurante pode abrir uma mensagem pronta no WhatsApp e enviá-la manualmente. Pedidos antigos sem telefone válido continuam disponíveis, mas não permitem esse contato.

As situações usam nomes adequados à modalidade: pedidos prontos podem estar prontos para retirada, entrega ou serviço à mesa. Para entregas, “Saiu para entrega” é uma etapa separada e deve ser selecionada manualmente; pedidos antigos marcados como prontos não são considerados despachados.

Após enviar um pedido, o cliente pode abrir e salvar o link de acompanhamento, que também é incluído na mensagem do pedido para o WhatsApp. A página consulta a situação a cada 30 segundos enquanto estiver aberta; qualquer pessoa com o link pode ver a situação, nomes, quantidades e fotos dos itens, sem dados pessoais ou observações. Novos pedidos guardam a foto do momento da compra; pedidos antigos usam a foto atual do produto, quando disponível. Se o restaurante alterar o link do cardápio, o endereço antigo de acompanhamento deixará de funcionar.

O histórico guarda neste navegador os últimos 20 pedidos confirmados por restaurante, sem contato, endereço ou observações. Ele não sincroniza entre dispositivos, não recupera pedidos antigos automaticamente e pode ser apagado no cardápio ou nas configurações do navegador. Ao repetir, o cliente confirma a substituição de um carrinho existente, recebe avisos sobre itens, adicionais ou preços alterados e revisa o pedido antes de enviá-lo. Se o link do restaurante mudar, o histórico salvo no endereço anterior não é transferido.

## Avisos do cardápio

O painel indica produtos sem foto ou descrição, sem impedir sua publicação. Em Restaurante, é possível informar a previsão de fechamento de cada dia no horário de Brasília; o dia é o do fechamento, inclusive após a meia-noite. Após salvar, painel e cardápio exibem um aviso nos 10 minutos anteriores enquanto o status salvo estiver aberto. Campos vazios não geram avisos, e o status continua manual. O cálculo usa o relógio do dispositivo e os dados carregados na página; atualize o cardápio para refletir alterações feitas depois de abri-lo.

## Recursos Pro

- Alertas consultam novos pedidos a cada 15 segundos enquanto o painel estiver aberto e exibem um aviso no canto da tela. O som precisa ser ativado pelo usuário e depende das permissões e limitações do navegador; não é uma notificação com o painel fechado.
- Cada produto pode ter até 20 adicionais opcionais. A seleção no carrinho vale para todas as unidades daquela linha. Para combos com preço fixo, cadastre um produto descrevendo os itens incluídos.
- O relatório permite consultar até 365 dias, exclui pedidos cancelados e limita cada consulta a 5.000 pedidos, pagamentos e despesas. Os pedidos são agrupados pela data de criação; os recebimentos usam a data da confirmação do pagamento. Pagamentos antigos sem data usam a data do pedido como aproximação. Os valores dependem das confirmações manuais do restaurante.
- Despesas são registradas manualmente com descrição, valor e data. A diferença entre recebimentos e despesas registradas não é lucro contábil nem substitui conferência financeira.
- Adicionais ficam ocultos no cardápio público se o restaurante voltar ao plano Grátis, mas permanecem salvos para uso posterior.

## Estoque

O estoque por produto está disponível nos dois planos. Deixe a quantidade vazia para não limitar as vendas; ao informar uma quantidade, pedidos recebidos são descontados e cancelamentos devolvem os itens. Produtos sem estoque aparecem indisponíveis. O pedido é recusado se a quantidade solicitada exceder o saldo.

Produtos removidos são arquivados e podem ser restaurados no painel; seu estoque continua disponível para devoluções de pedidos cancelados, inclusive se o produto passar a ter estoque ilimitado. Mudanças simultâneas no estoque podem exigir que o painel seja atualizado antes de salvar o cardápio.
