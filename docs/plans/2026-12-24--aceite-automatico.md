# Aceitar pedidos automaticamente

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do Rafael em 24/12/2026, a partir da loja Dindin da Leia.

## O pedido

"Pode verificar se o pedido pode ser aceito sozinho?"

## Decidido

- **Uma opção da loja**, `Store.autoAcceptOrders`, desligada por padrão, em Configurações → Pedidos. Fora do gestor,
  que por decisão de 10/11/2026 não tem configuração.
- **Pago com a loja**: aceito na mesma transação que cria o pedido. **Pago online**: aceito quando o pagamento entra,
  na mesma transação que o grava, e uma vez só. **Frete a combinar**: continua esperando a loja, que precisa dizer o valor.
- **O histórico não perde nada**: o pedido passa por recebido e aceito, o segundo por `SYSTEM` ("pelo sistema"). O
  cliente recebe a linha na conversa e o e-mail, como num aceite feito à mão.
- **A campainha do gestor toca algumas vezes** quando chega um pedido aceito assim: sem ninguém para apertar Aceitar,
  ela ficaria muda e a cozinha não saberia do pedido.
- **Ligar vale dali em diante**: o que já esperava continua esperando.

## Definition of Done

1. A loja liga e desliga a opção no painel; salvar sem ela mantém o que estava.
2. Pedido pago com a loja nasce aceito; pago online só depois do pagamento; frete a combinar espera.
3. Cliente avisado, histórico completo, gestor toca.

## Fora daqui

- Esconder o pedido Pix ainda não pago e o horário de funcionamento: cada um tem seu próprio trabalho.
- Cancelamento pelo cliente depois do aceite: continua sendo só da loja, como já era.
