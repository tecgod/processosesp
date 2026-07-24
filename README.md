# Relatório de Processos — Produtividade de Analistas

Ferramenta em um único arquivo HTML (sem instalação, sem build) para
acompanhar a produtividade diária/mensal dos analistas, com ranking
animado, gráficos e relatórios executivos imprimíveis/exportáveis em PDF.
Os dados ficam salvos numa planilha do Google Sheets, via um backend em
Google Apps Script (`Code.gs`).

## Estrutura deste repositório

- `index.html` — o app inteiro (HTML + CSS + JS), pronto para ser servido
  como página estática.
- `Code.gs` — o backend, para colar no editor do Google Apps Script.

## 1. Publicar o backend (Google Apps Script)

1. Crie uma planilha nova no Google Sheets (pode ficar em branco — as
   abas necessárias são criadas sozinhas na primeira execução).
2. Nela, abra **Extensões > Apps Script**.
3. Apague o conteúdo padrão do editor e cole todo o conteúdo de `Code.gs`.
4. Clique em **Implantar > Nova implantação**.
   - Tipo: **App da Web**.
   - Executar como: **Eu**.
   - Quem pode acessar: **Qualquer pessoa** (necessário para o app
     funcionar sem pedir login a cada uso).
5. Autorize as permissões pedidas (é a sua própria planilha).
6. Copie a URL do app da Web gerada (termina em `/exec`) — você vai usar
   essa URL dentro do app, depois de publicá-lo.

Sempre que editar o `Code.gs`, gere uma **nova implantação** (ou
**Gerenciar implantações > Editar > Nova versão**) para as mudanças
valerem na URL já configurada no app.

## 2. Publicar o front-end no GitHub Pages

1. Crie um repositório no GitHub (pode ser público ou privado — privado
   também funciona com GitHub Pages em contas Pro/Team/organização; em
   conta gratuita, Pages só publica repositórios públicos).
2. Suba os dois arquivos deste pacote (`index.html` e `Code.gs`) para a
   raiz do repositório.
3. Vá em **Settings > Pages**.
4. Em **Source**, selecione **Deploy from a branch**.
5. Em **Branch**, selecione `main` (ou a branch onde estão os arquivos) e
   a pasta `/ (root)`. Salve.
6. Aguarde um ou dois minutos — o GitHub mostra a URL pública, algo como:
   `https://seu-usuario.github.io/nome-do-repositorio/`
7. Abra essa URL, entre na tela de configuração do app (⚙) e cole a URL
   do Apps Script (`/exec`) que você copiou no passo 1.

Pronto — o app passa a rodar direto do GitHub Pages, gravando e lendo os
dados na sua planilha do Google Sheets.

## Recuperação de senha

- **Usuário comum esqueceu a senha:** um administrador (ou operador, no
  caso de usuário "consulta") entra na aba **Usuários** e clica em
  **"Redefinir senha"** ao lado do nome da pessoa. Não precisa saber a
  senha antiga.
- **Nenhum administrador tem mais acesso:** abra a planilha > **Extensões
  > Apps Script**, selecione a função `resetEmergenciaAdmin` no seletor
  de funções do topo e clique em **Executar**. Ela redefine a senha do
  usuário `admin` (ou cria um administrador novo, se não existir) e
  mostra a senha temporária em **Ver > Registros**. Essa função não fica
  exposta pela internet — só quem tem acesso ao editor do Apps Script
  consegue rodá-la.

## Observações

- O app é 100% client-side (não precisa de servidor próprio nem de
  build): tudo roda no navegador de quem acessa a página.
- Os dados de sessão/preferências ficam em `localStorage` do navegador —
  cada dispositivo guarda os seus.
- Fontes (Fraunces/Inter/JetBrains Mono) são carregadas do Google Fonts
  via HTTPS; não há outras dependências externas.
- Se quiser um domínio próprio, configure em **Settings > Pages > Custom
  domain** depois de publicar.
