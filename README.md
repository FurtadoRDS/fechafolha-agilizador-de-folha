# FechaFolha

Aplicação web para fechar salários e comissões de redes de lojas no fim do mês, sem depender de planilha manual.

**No ar:** [fechafolha-phi.vercel.app](https://fechafolha-phi.vercel.app/)

## O que ela faz

- Confere a conta: a folha de uma loja só fecha quando as vendas da loja, menos as vendas lançadas pelos vendedores, dão zero.
- Calcula a comissão de cada vendedor, em porcentagem ou valor fixo, e soma o salário base.
- Guarda uma folha por mês. Abrir o mês seguinte copia lojas, equipe, taxas e salários, e só as vendas são digitadas de novo.
- Aceita digitação de planilha: Enter desce uma linha, e os valores podem ser uma soma, como `12.000+8.350`.
- Envia a folha fechada como imagem para o WhatsApp, recibo de cada vendedor ou planilha do Excel com as fórmulas.
- Funciona no computador e no celular.
- Salva os dados no próprio navegador (localStorage). Nada vai para um servidor, e os dados não sincronizam entre aparelhos. Para levar a folha a outro computador, há "Baixar cópia" e "abrir uma cópia".

## Tecnologias

React, TypeScript, Tailwind CSS e Vite. As planilhas são geradas com xlsx-js-style, e as imagens são desenhadas em canvas. As fontes, Source Serif 4 e Source Sans 3, vão junto com o projeto pelo Fontsource.

## Como rodar

Requisitos: Node.js 22.12 ou mais recente.

```sh
npm ci
npm run dev
```

Para gerar e testar a versão de produção:

```sh
npm run build
npm run preview
```

`npm run lint` faz a checagem de tipos do TypeScript. `npm test` testa as contas, a leitura de valores, os meses e a conversão dos dados salvos pela versão anterior.

## Estrutura

```text
src/
  components/         telas do computador e peças usadas nas duas versões
  components/phone/   telas do celular
  hooks/              dados salvos, endereço de cada tela e ações da folha
  types/              tipos da folha
  utils/              contas, meses, leitura de valores, imagens e planilha
```

As regras do visual estão em [DESIGN.md](DESIGN.md).
