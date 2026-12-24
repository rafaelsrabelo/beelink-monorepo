# Entrega pela Uber: frete na compra e entregador chamado pelo gestor

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do dono do produto em 24/12/2026.

## O pedido

"Integrar com Uber Moto pra poder solicitar direto do app, e o cliente na hora de comprar poder já simular o valor."

## Pronto quando

1. O lojista conecta a própria conta Uber Direct em Integrações, com as três chaves do painel da Uber, e desconecta.
2. Na aba Entrega ele liga "Entrega pela Uber"; desligado, nada muda na loja.
3. O checkout mostra a entrega pela Uber com o preço calculado para o endereço, e o pedido fecha com esse frete.
4. A Uber fora do ar, ou sem atender o endereço, some da lista e não derruba as outras formas.
5. No pedido do gestor, a loja vê o preço de agora, chama o entregador, acompanha e cancela.
6. O pedido anda sozinho: retirado vira "Saiu para entrega", entregue vira "Entregue". O cliente recebe o link de rastreio.

## Decidido

- **Cada loja com a sua conta** (escolha do dono, 24/12): a Uber cobra a loja; a bee-link não paga nem repassa nada.
- **Sem webhook.** Ele seria cadastrado à mão por cada lojista no painel da Uber, com mais uma chave. A API pergunta à
  Uber por minuto, só das entregas em andamento, e outra vez quando o pedido é aberto.
- **Chamar é um gesto do lojista**, nunca automático: gasta o dinheiro dele. Ele vê o preço antes, e a chamada usa aquela
  mesma cotação; vencida (15 min), a API recusa e a tela cota de novo.
- **O cliente paga o preço cotado na compra.** Se a Uber cobrar outro valor na hora da chamada, a diferença é da loja.
- **Uma chamada viva por pedido**, com chave de idempotência por tentativa: apertar de novo depois de uma queda não paga duas.
- **Pedido cancelado com entregador a caminho da loja:** a chamada é cancelada na Uber na próxima passada.
- **Modo de teste:** a loja diz que a chave é de teste, e o entregador é simulado pela Uber (Robo Courier).
- **Não dizemos "moto" ao cliente:** a API da Uber não deixa escolher o veículo.

## Fora desta entrega

- Conta única da bee-link para todas as lojas; mapa com o entregador ao vivo; entrega agendada.
- Cobrar na entrega: o entregador da Uber não recebe pagamento. O gestor avisa; o checkout não impede.

## Depois da entrega (24/12/2026)

- **A Uber só leva pedido já pago** (escolha do dono, no lugar de "o gestor avisa; o checkout não impede"). No checkout,
  a loja que não recebe pelo site não oferece a Uber, e quem a escolhe só vê as formas de pagar agora. No gestor, pedido
  para pagar na entrega, ou online ainda sem pagamento, não abre a cotação nem a chamada. A API recusa os dois.
- Um Pix combinado direto com a loja conta como "a pagar": a bee-link não tem como saber que ele chegou.
- **A Uber localiza o endereço escrito.** A primeira cotação real (R$ 18,10) saiu o dobro da Entrega Moto do app (R$ 8,85)
  para o mesmo destino. O ponto do nosso mapa ia junto e, errado, mudaria a distância: agora só vai se a Uber não achar o
  endereço. Não está provado que era essa a causa; a API da Uber Direct não tem campo de veículo.
