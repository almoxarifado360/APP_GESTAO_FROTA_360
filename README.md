# Gestão de Frota — Grupo 360

Interface web do aplicativo Gestão de Frota 360.

## Arquivos
- `index.html`, `style.css`, `app.js`: interface, formulários e fluxo de login.
- `manifest.json`, `sw.js`: instalação PWA e cache da interface.
- `logo-login.png`, `logo-360.png`, `icon-192.png`, `icon-512.png`: identidade visual.

## Publicação no GitHub Pages
1. Envie o conteúdo deste pacote para a raiz do repositório `APP_GESTAO_FROTA_360`.
2. Confirme em Settings → Pages que a publicação está habilitada para a branch `main` e a pasta raiz.
3. O `app.js` já aponta para a implantação atual do Google Apps Script da Frota 360.

## Backend Google Apps Script
O arquivo `Code.gs` é fornecido separadamente para ser colado no projeto do Apps Script. Não publique o backend nem dados de usuários em um repositório público.

Depois de atualizar o Apps Script:
1. Execute `configurarSistemaFrota()`.
2. Execute uma única vez `configurarUsuariosIniciaisFrota()` para gerar as contas que ainda não existem.
3. Em Implantar → Gerenciar implantações, edite a implantação como Nova versão.
4. A aplicação exige sessão válida para consultar dados e realizar gravações.

## Segurança
- Senhas não são gravadas em texto na planilha.
- O hash HMAC-SHA256 com salt individual fica na aba oculta `USUARIOS`.
- A chave HMAC fica nas Script Properties do Apps Script.
- Senha provisória exige troca no primeiro acesso.
- Sessões duram até 6 horas e podem expirar antes conforme o cache do Apps Script.
- `ping` e a consulta técnica do estado de autenticação não retornam dados da frota.
- Nunca coloque dados de veículos, documentos ou credenciais neste repositório público.

A tela administrativa para redefinir/bloquear usuários ainda não está incluída nesta versão.
