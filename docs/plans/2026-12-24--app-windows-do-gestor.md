# O gestor como aplicativo do Windows

> **Tier:** plans — verdadeiro num momento, para um ticket. Fica velho por construção, e é append-only.
>
> Sem número de ticket: pedido do Rafael em 09/12/2026 e 24/12/2026, a partir da loja Dindin da Leia.

## O pedido

"ter o aplicativo executavel pra baixar no pc(windows) assim como o ifood" (09/12) e "o que teria que ser feito pra
poder ter o executavel do gestor? pra instalar no pc windows" (24/12). O protótipo é o quadro "App Gestor para
Windows" em https://claude.ai/artifact/6ZungGGKNHVFqhVqKcAsHH.

## Decidido

- **Tauri 2 abrindo o gestor da web.** O instalador é pequeno porque usa o WebView2 que já vem no Windows, e o que
  muda no gestor chega ao app sem versão nova. Electron fica como troca se imprimir a comanda virar prioridade: a
  ponte com o site (`window.beelinkDesktop`) não diz com o que o app foi feito.
- **A campainha é a da web.** O app só tira dela os limites do navegador: toca sem o clique de "Começar" e não perde
  o ritmo com a janela minimizada, coberta ou fechada.
- **Fechar guarda ao lado do relógio.** Sair é só pelo menu do ícone, que avisa que os pedidos param de tocar.
- **Pedido novo**: notificação do Windows com "Aceitar" e "Abrir o gestor", a janela vem para a frente (dá para
  desligar no menu) e um ponto vermelho na barra de tarefas.
- **Abre com o Windows** desde a primeira vez; o menu desliga. **O computador não dorme** com o gestor aberto.
- **Links do painel abrem numa janela ao lado**, e o gestor continua tocando. WhatsApp abre no navegador da pessoa.
- **Atualização** assinada, baixada em segundo plano, instalada só sem pedido esperando e sem ninguém usando a janela.
- **Download** em `/admin/<loja>/gestor/app`, com o aviso do Windows explicado.

## Fora desta primeira versão

- Certificado de assinatura do Windows: custa por ano e depende do Rafael. Sem ele o instalador mostra "editor
  desconhecido".
- Imprimir a comanda, tocar com o volume do Windows baixo, acompanhar várias lojas ao mesmo tempo, entrar por código
  (o app usa o e-mail e a senha do painel).
