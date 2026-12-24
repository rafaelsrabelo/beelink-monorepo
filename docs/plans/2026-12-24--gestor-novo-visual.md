# O gestor com a disposição do gestor do iFood

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do dono do produto em 24/12/2026, com uma foto do Gestor de Pedidos do iFood no computador da loja.

## O pedido

"Olha o visual do gestor de pedido do iFood, queria nesse estilo."

## Decidido

- **A disposição, não a cópia.** Cores, ícones e letra são os do bee-link; o que vem de lá é onde cada coisa fica: a loja no topo,
  um menu estreito de ícones, blocos que abrem e fecham, o pedido aberto fixo à direita.
- **O menu guarda o nome embaixo do ícone.** O do iFood tem só o ícone; aqui quem usa troca de tela poucas vezes por dia e não
  teria por que decorar desenhos.
- **Dois lados que rolam sozinhos**: à esquerda o que é da cozinha (Novos, Em preparo), à direita o que já saiu dela (Prontos para
  retirar, A caminho, Concluídos). A janela não rola: a tela da loja é baixa, e o topo e o menu têm que ficar.
- **"Prontos para retirar" separado de "A caminho".** Os dois têm o mesmo status na API; separa a forma de entrega.
- **O cartão continua com itens, total e o botão do próximo passo.** O do iFood é menor, mas pede abrir o pedido para agir.
- **O pedido aberto fica ao lado, sem escurecer o quadro**, a partir de 1024 px; abaixo disso continua por cima.
- **Desligar o som pede dois toques**, e o topo sempre diz se está ligado.
- **A busca não esconde a faixa do pedido que está tocando.**
