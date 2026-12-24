# Horário de funcionamento obedecido, e um gestor que anda pelo card

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do dono do produto em 24/12/2026, a partir da loja Dindin da Leia.

## O pedido

"Melhorar o modo gestor, ele tem que ser mais funcional, colocar horário de abrir e fechar e isso ser obedecido."

## Pronto quando

1. O lojista salva faixas de horário por dia da semana; uma faixa pode passar da meia-noite.
2. O gestor diz, em todas as telas, se a loja está aberta ou fechada, e abre e fecha com um toque.
3. A API recusa o pedido do cliente com a loja fechada (`ORDER_SHOP_CLOSED`), venha de onde vier. O checkout só avisa antes.
4. A vitrine diz que está fechada e quando abre, sem servir resposta guardada além do instante em que isso muda.
5. No quadro, o card mostra os itens e tem o botão do próximo passo.
6. Loja que nunca mexeu nisso continua sempre aberta.

## Decidido

- **Fechado não esconde a loja.** O cliente navega e monta o carrinho; só não conclui.
- **Venda registrada pelo lojista** no painel não obedece ao horário: quem está vendendo é ele.
- **Pedido já feito** segue: pagar, conversar e cancelar não dependem do horário.
- **A chave manual vence o horário, com prazo.** Fechar: 15, 30 ou 60 minutos, até o próximo horário, ou até reabrir.
  Abrir fora do horário: 1, 2 ou 4 horas, sempre com fim, para ninguém esquecer a loja aberta de madrugada.
- **Fuso:** Brasília, `-03:00` fixo, como o resto do produto.
- **O cálculo mora na API** (`modules/opening/opening-clock.ts`). A web só escreve em palavras o instante que recebe.
- **O próximo passo do card** pula "Em preparo", que divide a coluna com "Aceito": Aceitar, depois "Saiu para entrega" ou
  "Pronto para retirar", depois entregue. Nenhum status novo.

## Fora desta entrega

- Coluna "Pronto" separada: pede um status novo no banco, e o protótipo de dezembro ainda não foi validado.
- Feriados e datas especiais, pedido agendado para quando abrir, números do dia, impressão de comanda.
- Pix só depois de pago, aceite automático e Uber: têm frentes próprias.

## Acréscimo do mesmo dia: Configurações dentro do gestor

> "dentro do gestor de pedido tem que ter as configuracoes e nele fazer esses ajustes, horario de funcionamento, tem que ter tudo!"

- Um quarto lugar no gestor, **Configurações** (`/gestor/configuracoes`), com Horário, Pedidos, Entrega e Pagamento. Isso
  revê a decisão de 10/11/2026 de o gestor não ter configuração.
- **São as mesmas configurações do painel**, salvas pelas mesmas rotas: mudar num lugar muda no outro.
- **O aceite automático**, do plano `2026-12-24--aceite-automatico.md`, aparece em Pedidos e continua desligado por padrão.
- O gestor fica aberto o dia todo, e salvar a loja a troca inteira: por isso ela é lida de novo logo antes de salvar.
- Nome, endereço, redes sociais e estágio do cliente ficam no painel completo, com um link.
