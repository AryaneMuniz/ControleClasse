# Controle de Classe

Chamada do dever de casa no celular ou tablet, com rascunho das mensagens para as famílias e um resumo do dia para a direção.

## Como funciona

1. **Turma**: no primeiro acesso, a professora escreve como assina, o nome da turma e a lista de alunos (pode colar a lista inteira). A lista fica sempre em ordem alfabética.
2. **Chamada**: para cada aluno, as caixinhas *Presente* e *Fez o dever*, e um menu de observações (*Não fez a lição de casa*, *Caderno incompleto*, outras que a professora cadastrar, ou *Outra (escrever)*).
3. **Mensagens**: o app monta um rascunho para cada aluno com observação. A professora pode editar, depois toca em *Copiar* (ou *Enviar*, no celular) e cola no ClassApp. Embaixo fica a mensagem geral do dia, para a direção.

Também dá para ter várias turmas, rever chamadas de outros dias e baixar ou restaurar uma cópia de segurança.

## Privacidade

Os dados (nomes, chamadas, mensagens) ficam **só no aparelho**, no armazenamento do navegador. Nada vai para a internet nem para este repositório, que guarda apenas o código. Para trocar de aparelho, use *Turma › Cópia de segurança*.

> No iPhone, o app instalado na Tela de Início tem um armazenamento separado do Safari. Configure depois de instalar, ou restaure a cópia de segurança.

## Instalar no celular

Abra o site no navegador. No iPhone: *Compartilhar › Adicionar à Tela de Início*. No Android: menu › *Instalar app*.

## Para quem mexe no código

HTML, CSS e JavaScript puros, sem build.

- `js/textos.js`: monta as mensagens (funções puras, com testes)
- `js/dados.js`: armazenamento e backup
- `js/telas.js`: desenha as telas
- `js/app.js`: reage aos toques
- `sw.js`: permite abrir sem internet (ao criar um arquivo novo, inclua-o na lista e suba o número do `CACHE`)

Testes: `node --test testes/`. Use só nomes inventados, porque o repositório é público.
