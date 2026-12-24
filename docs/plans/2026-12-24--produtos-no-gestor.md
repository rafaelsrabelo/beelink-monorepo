# Produtos no gestor: ligar e desligar um item

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do dono do produto em 24/12/2026, a partir da loja Dindin da Leia.

## O pedido

"Dentro do gestor ter a aba produtos, e de maneira fácil poder ativar e desativar um item, hoje em dia tá muito burocrático."

## Decidido

- **Uma aba Produtos** no gestor (`/gestor/produtos`), com busca, filtro e um botão por produto. Um toque, sem confirmação:
  desfazer é outro toque.
- **Desligado é o rascunho do painel**: a mesma rota (`PUT …/products/status`) e o mesmo significado. Some da loja, nada se perde.
- **O botão muda na hora** e volta sozinho se a API recusar.
- **Sem estoque é outra coisa**: um produto ligado com a contagem zerada aparece marcado, para ninguém achar que o botão falhou.
- **O ícone da loja no lugar das letras** no topo do gestor (pedido no mesmo dia): o ícone cadastrado, senão o logo, senão as
  iniciais. O ícone vem antes porque um logo costuma ser largo e some num quadrado pequeno.

## Fora desta entrega

- Desligar só uma variação (um sabor dentro do mesmo produto), e desligar com hora para voltar.
