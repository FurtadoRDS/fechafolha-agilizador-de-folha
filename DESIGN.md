---
version: alpha
name: FechaFolha
colors:
  background: "#ffffff"
  foreground: "#000000"
  muted: "#4a4a4a"
  placeholder: "#5c5c5c"
  hairline: "#d9d9d9"
  field: "#f1f1f1"
  field-hover: "#e6e6e6"
  pending: "#ffe08a"
  primary: "#000000"
  on-primary: "#ffffff"
typography:
  title: { fontFamily: Source Serif 4, fontSize: 34px, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.01em }
  result: { fontFamily: Source Serif 4, fontSize: 32px, fontWeight: 700, lineHeight: 1 }
  amount: { fontFamily: Source Serif 4, fontSize: 17px, fontWeight: 400, lineHeight: 1.35 }
  body: { fontFamily: Source Sans 3, fontSize: 17px, fontWeight: 400, lineHeight: 1.35 }
  support: { fontFamily: Source Sans 3, fontSize: 16px, fontWeight: 400, lineHeight: 1.35 }
rounded: { controle: 2px }
spacing: { linha: 5px, bloco: 26px, secao: 34px }
components:
  page: { backgroundColor: "{colors.background}", textColor: "{colors.foreground}" }
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.controle}", height: 44px }
  field: { backgroundColor: "{colors.field}", textColor: "{colors.foreground}", rounded: "{rounded.controle}", height: 32px }
  field-hover: { backgroundColor: "{colors.field-hover}", textColor: "{colors.foreground}" }
  field-example: { backgroundColor: "{colors.field}", textColor: "{colors.placeholder}" }
  pending-mark: { backgroundColor: "{colors.pending}", textColor: "{colors.foreground}" }
  support-text: { backgroundColor: "{colors.background}", textColor: "{colors.muted}" }
  row-line: { backgroundColor: "{colors.hairline}", height: 1px }
---

# FechaFolha: regras do visual

Antes de mexer na interface, ler este arquivo. As cores e os tamanhos estão em `src/index.css`.

## Overview

Sistema que fecha, uma vez por mês, a folha de comissões de uma rede de lojas. A folha só fecha quando vendas da loja menos vendas lançadas dá zero.

Preto no branco. A cor só aparece onde falta alguma coisa.

## Colors

| Cor | Uso |
| --- | --- |
| `#ffffff` | Fundo |
| `#000000` | Texto, linhas de soma, loja em que a pessoa está, botão principal |
| `#4a4a4a` | Texto de apoio (contraste 8,86) |
| `#5c5c5c` | Exemplo dentro do campo (contraste 5,92 no cinza e 5,18 no amarelo) |
| `#d9d9d9` | Linha fina entre as pessoas |
| `#f1f1f1` | Campo que se digita. Com o mouse em cima, `#e6e6e6` |
| `#ffe08a` | Falta ou precisa de correção. Nenhum outro uso |

Loja fechada não tem cor nenhuma.

## Typography

- Source Serif 4: nomes de loja e todos os valores. Título 34 px, resultado 32 px, valores 20 e 17 px.
- Source Sans 3: todo o resto. Texto 17 px, apoio 16 px.
- No celular: título 29 px, resultado 28 px.
- Valores sempre com `tabular-nums`, alinhados à direita.
- As duas vêm do Fontsource, junto com o projeto. A serifada é a variável com o eixo `opsz`: o desenho da letra muda com o tamanho.
- Tamanhos de letra em `rem`, para respeitar a escolha do aparelho.

## Layout

- A partir de 1024 px: meses no topo, lojas numa coluna de 246 a 280 px com rolagem própria, folha com no máximo 1320 px.
- Abaixo de 1024 px, o que inclui um monitor de 1920 px com zoom de 200%: uma coluna de no máximo 640 px, uma tela por tarefa.
- A troca entre os dois desenhos é em `useIsWide()`. No CSS, `lg:` é o mesmo limite.
- Barra de baixo sempre visível, com o recado e as ações. O campo com foco nunca fica atrás dela (`scroll-padding`).
- O cabeçalho da tabela acompanha a rolagem.

## Elevation & Depth

Sem sombra, a não ser no menu "Enviar a folha", que fica por cima da tabela.

## Shapes

Cantos de 2 px em campos e botões. Linha preta de 1 px separa parcelas do resultado. Dois traços embaixo do total significam fechado, e também assinam o logo.

## Motion & Micro-interaction

Um movimento só, ao fechar: os dois traços se desenham (340 ms) e o cinza dos campos some (300 ms). Com "reduzir movimento" ligado, o resultado aparece direto.

- Clicar num valor seleciona tudo. Enter desce, Shift+Enter sobe, Esc desfaz o que foi digitado.
- Os valores aceitam soma: `12.000+8.350`. `1.850` é mil oitocentos e cinquenta.
- Valor que não dá para entender: o campo fica amarelo e o texto continua lá. Com Enter, o foco não sai do campo.
- Nada do que foi digitado se perde ao sair da tela: o vendedor novo fica guardado, e uma alteração sem salvar vira aviso.
- Ao fechar um formulário ou trocar de tela, o foco vai para o botão que o abriu ou para o título.

## Voice & Content Strategy

- Vocabulário contábil, com o sinal da conta: Vendas da loja, (−) Vendas lançadas, (=) Diferença a lançar, (×) Taxa, (+) Salário base, (=) A receber.
- O rótulo muda com o resultado: Diferença a lançar, Lançado a mais, Diferença.
- Erro diz como resolver: "Digite o valor em números, como 1.850,00."
- "Falta 1,00", mas "Faltam 30.900,00". "1º de dezembro", não "1 de dezembro".
- Recado curto na barra de baixo, sem gênero: "Ana entrou na folha", "Conta de Ana atualizada". Trocar de tela apaga o recado.
- O recibo avisa que não substitui o holerite. A observação do vendedor fica só na tela e na planilha, nunca no recibo nem na imagem.

## Components

- **Campo:** fundo cinza, sem borda. Com foco, fundo branco e contorno preto de 2 px. Altura de 32 px na tabela e de 44 a 48 px no celular.
- **Botão principal:** preto só quando a ação já pode ser feita. Antes, só contorno. 44 px, e 52 px no celular. Os menores: Editar loja com 38 px e Lançar com 32 px.
- **Situação da loja:** Faltam…, … a mais e Faltam as vendas da loja em amarelo. Pronta para fechar, Fechada e Sem lançamentos em cinza-escuro.
- **Tirar vendedor, excluir loja, abrir mês e abrir uma cópia:** acontecem na hora e oferecem "Desfazer". Sem janela de confirmação.
- **Vendedor com nome repetido:** aviso amarelo ao lado do nome. Um lançamento novo com nome repetido é recusado.
- **Recibos:** lista à esquerda e o recibo à direita. No celular, um botão "Enviar" por pessoa. Quem já recebeu fica marcado.
- **Nomes:** até 80 letras, mais a observação entre parênteses. Quebram linha, nunca são cortados.

## Do's and Don'ts

- Fazer: calcular em centavos inteiros, para a soma das linhas bater com o total.
- Fazer: dar endereço próprio a cada loja e mês, para o botão voltar do navegador funcionar.
- Fazer: testar com dados ruins: nome de 55 letras, venda de sete dígitos, valor negativo, nome repetido, 40 vendedores, 24 lojas, uma loja só e nenhuma.
- Fazer: testar a digitação também no Safari, que trata a seleção de texto de outro jeito.
- Não fazer: usar amarelo como enfeite, ou qualquer outra cor.
- Não fazer: fechar com campo errado, linha pela metade ou diferença.
- Não fazer: cortar valor ou nome com reticências.
