# Controle de Classe

Chamada do dever de casa no celular ou tablet, com rascunho das mensagens para as famílias e um resumo do dia para a direção.

## Como funciona

0. **Início**: o dia de hoje e as estatísticas da turma por mês, bimestre, semestre, ano letivo ou datas escolhidas (presença, dever, observações, quem precisa de atenção). Tocando no nome do aluno abre a ficha dele, com o dia a dia e um resumo para copiar. Embaixo, **Baixar relatório** da turma, de um aluno ou geral (todas as turmas) do período escolhido: um arquivo que abre no navegador e pode ser impresso ou salvo em PDF.
1. **Turma**: no primeiro acesso, a professora escreve como assina, o nome da turma e a lista de alunos (pode colar a lista inteira). A lista fica sempre em ordem alfabética.
2. **Chamada**: para cada aluno, as caixinhas *Presente* e *Não fez o dever* (quem está presente conta como fez; marca só quem não fez), e um menu de observações (*Não fez a lição de casa*, *Caderno incompleto*, outras que a professora cadastrar, ou *Outra (escrever)*).
3. **Mensagens**: o app monta um rascunho para cada aluno com observação. A professora pode editar, depois toca em *Copiar* (ou *Enviar*, no celular) e cola no ClassApp. Embaixo fica a mensagem geral do dia, para a direção.

4. **Provas**: o gerador de provas adaptadas. Abre a prova do Word, revisa as questões e adapta para cada aluno da turma (letra, espaço, cores nas alternativas, só questões de marcar...). Sai em Word, PDF ou por **link** para o celular/tablet do aluno, com leitura em voz alta e a prova travada na tela (só sai com a senha da professora). As respostas voltam corrigidas (aba Respostas), a prova pode ser mandada para a **aprovação da direção** por e-mail, e cada aluno guarda as adaptações dele (aba Alunos, a mesma turma da Chamada). Nenhum diagnóstico é salvo.

Também dá para ter várias turmas, rever chamadas de outros dias pelo calendário e procurar aluno pelo nome na chamada. O Início avisa quem está há várias aulas seguidas sem fazer o dever ou faltando, e cada observação pode ter seu próprio fim de mensagem. Em **Ajustes** (engrenagem no topo) ficam a assinatura, como a chamada começa, as colunas, o mês de início do ano letivo, as observações, os textos das mensagens, tema, tamanho da letra e a cópia de segurança.

## Privacidade

Os dados (nomes, chamadas, mensagens) ficam **só no aparelho**, no armazenamento do navegador. Nada vai para a internet nem para este repositório, que guarda apenas o código. Para trocar de aparelho, use *Ajustes › Cópia de segurança*.

> No iPhone, o app instalado na Tela de Início tem um armazenamento separado do Safari. Configure depois de instalar, ou restaure a cópia de segurança.

## Instalar no celular

Abra o site no navegador. No iPhone: *Compartilhar › Adicionar à Tela de Início*. No Android: menu › *Instalar app*.

## Para quem mexe no código

HTML, CSS e JavaScript puros, sem build.

- `js/textos.js`: monta as mensagens (funções puras, com testes)
- `js/dados.js`: armazenamento e backup
- `js/telas.js`: desenha as telas
- `js/provas/`: a área Provas (gerador de provas adaptadas). `provas/app.js` é chamado pelo `js/app.js` quando o endereço é da área (`#provas...` ou os links `#p=` prova, `#r=` resposta, `#a=` pedido de aprovação, `#d=` resposta da direção). Os dados das provas ficam no IndexedDB do aparelho; a cópia de segurança leva tudo junto. Testes em `testes/provas/`.
- `js/app.js`: reage aos toques
- `sw.js`: permite abrir sem internet (ao criar um arquivo novo, inclua-o na lista e suba o número do `CACHE`)

Testes: `node --test testes/`. Use só nomes inventados, porque o repositório é público.
