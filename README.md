# Gestão de Frota — Grupo 360

## Atualização desta versão
Esta versão inclui a tela administrativa **Usuários**, visível somente para contas com perfil `ADMINISTRADOR`.

Na tela, o administrador pode consultar os oito acessos, redefinir senhas para `123456`, ativar/bloquear contas e alterar o perfil entre `ADMINISTRADOR` e `OPERADOR`. A redefinição exige nova senha no próximo login.

## Arquivos do GitHub Pages
Envie para a raiz do repositório os arquivos `index.html`, `style.css`, `app.js`, `manifest.json`, `sw.js`, `logo-login.png`, `logo-360.png`, `icon-192.png` e `icon-512.png`.

## Google Apps Script
O arquivo `Code.gs` deve ser colado no projeto de Apps Script que está vinculado à planilha da frota. Salve o projeto e depois publique uma **Nova versão** da implantação Web App.

As funções existentes `configurarSistemaFrota()` e `configurarUsuariosIniciaisFrota()` permanecem válidas. Não é necessário executar novamente o cadastro inicial se os oito usuários já foram criados.

## Sobre a aba USUARIOS
A aba `USUARIOS` é criada pelo Apps Script e fica oculta de propósito, pois contém os hashes e salts das senhas. A tela `Usuários` dentro do aplicativo é a interface para administrar as contas e nunca exibe senhas, hashes ou salts.

## Proteção
- Todas as consultas e gravações da frota exigem sessão válida.
- O servidor revalida o status e o perfil do usuário nas chamadas protegidas. Bloqueios e mudanças de perfil passam a valer imediatamente.
- Somente administradores podem listar e gerenciar usuários.
- Senhas não são armazenadas em texto aberto.
- A senha inicial é `123456` e deve ser trocada no primeiro acesso.
- A sessão tem duração máxima de 6 horas, sujeita ao prazo do cache do Apps Script.

## Publicação
1. Atualize os arquivos de interface no repositório `APP_GESTAO_FROTA_360`.
2. Substitua o conteúdo do `Code.gs` no Apps Script pelo arquivo desta versão.
3. No Apps Script, use **Implantar → Gerenciar implantações → Editar → Nova versão → Implantar**.
4. Abra o GitHub Pages, entre com `fernando` e a senha atual. A tela `Usuários` aparecerá para o perfil administrador.


### Ajuste do cabeçalho (logo horizontal)

- O cabeçalho da página inicial usa `logo-360.png` (logo horizontal sobre fundo azul), no estilo do app de EPI.
- `icon-192.png` e `icon-512.png` permanecem como ícones do aplicativo instalado.
- O cartão de login continua usando `logo-login.png`, com fundo branco.
- O cache do service worker foi atualizado para `frota-360-v4-logo-horizontal`, para forçar a atualização dos arquivos.
