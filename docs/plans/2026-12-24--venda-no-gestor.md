# Registrar venda sem sair do gestor

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do dono do produto em 24/12/2026, a partir da loja Dindin da Leia.

## O pedido

"Se tô no modo gestor, não tem que sair de lá: abre um diálogo ou o componente que abre à direita pra poder fazer pedido manual."

## Decidido

- **Um painel à direita, no endereço** (`/gestor?venda=nova`), com o mesmo formulário de `/orders/new`: `NewOrderForm` é um só,
  e a página do painel continua como era.
- **Registrada, a venda abre ao lado do quadro** (`?pedido=`), já na coluna "Em preparo": ninguém sai do gestor.
- **Começa em Retirada**: a maior parte do que se digita ali é venda no balcão. A entrega está a um toque.
- **Fechar guarda o que foi digitado** enquanto o quadro estiver aberto: a campainha toca no meio de uma venda, e aceitar o pedido
  não pode custar a venda.

## Fora desta entrega

- Venda sem cliente. A API pede um cliente com nome e celular em todo pedido, e as contas dele (compras, cashback, primeira compra)
  dependem disso.
