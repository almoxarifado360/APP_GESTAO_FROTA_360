# APP GESTÃO DE FROTA 360

Aplicativo de gestão da frota do Grupo 360 Manutenção. A interface segue a identidade visual e os padrões de interação do aplicativo de EPI 360. O backend é Google Apps Script, os dados ficam no Google Sheets e as fotos, vídeos e documentos no Google Drive.

## Arquivos

- `Code.gs` — backend, autenticação, estrutura das abas, gravações, uploads e API.
- `index.html` — interface principal e tela de login.
- `style.css` — visual do EPI 360 adaptado aos módulos da frota.
- `app.js` — formulários, navegação, autenticação, consultas e impressão.
- `manifest.json`, `sw.js`, `logo-360.png`, `icon-192.png`, `icon-512.png` — instalação e identidade visual oficial da 360.

## 1. Configurar o Google Apps Script

1. Abra a planilha `Gestão de Frota da 360 Manutenção`.
2. Acesse **Extensões → Apps Script**.
3. Abra `Código.gs` e substitua todo o conteúdo pelo `Code.gs` deste pacote.
4. Salve o projeto.
5. Selecione `configurarSistemaFrota` e clique em **Executar**. Autorize o acesso à planilha e ao Google Drive.

A função prepara as abas `VEICULOS`, `CONDUTORES`, `CHECKLISTS`, `ITENS_CHECKLIST`, `MANUTENCOES`, `ABASTECIMENTOS`, `OCORRENCIAS`, `DOCUMENTOS`, `MIDIAS`, `LISTAS` e `USUARIOS`. A aba `USUARIOS` fica oculta. As pastas de mídia são criadas no Drive sem tornar os arquivos públicos.

A aba original `Página1` é preservada. As abas existentes não são apagadas.

## 2. Criar o primeiro usuário administrador

1. Volte à planilha e atualize a página do Google Sheets.
2. Abra o menu **Frota 360** que aparece na barra superior.
3. Escolha **Criar primeiro administrador**.
4. Informe nome de usuário, nome completo e uma senha com pelo menos 10 caracteres.
5. Guarde a senha em local seguro. Ela não será exibida novamente.

Para cadastrar novos acessos, use **Frota 360 → Cadastrar / atualizar usuário**. Cada pessoa deve ter seu próprio usuário. Escolha o perfil `ADMIN` ou `OPERADOR` e deixe o usuário como ativo (`SIM`). Para bloquear alguém, atualize a situação para `NÃO`.

As senhas são guardadas como hash com salt; não são armazenadas em texto aberto. Após 6 tentativas inválidas para o mesmo usuário, novas tentativas são bloqueadas por 15 minutos. A sessão expira após 6 horas e também pode ser encerrada pelo botão **Sair**.

## 3. Publicar o Apps Script como API

1. Clique em **Implantar → Nova implantação**.
2. Tipo: **App da Web**.
3. **Executar como:** sua conta (proprietário do projeto).
4. **Quem pode acessar:** `Qualquer pessoa`.
5. Clique em **Implantar** e copie a URL que termina em `/exec`.

**Por que “Qualquer pessoa” se o app tem login?** O GitHub Pages precisa conseguir alcançar o endpoint do Apps Script sem exigir uma segunda autenticação Google. A proteção de acesso aos dados é feita dentro do próprio Apps Script: todas as consultas e gravações exigem um token de sessão válido; somente a operação de login fica disponível sem sessão. Não escolha `Somente eu`, pois isso bloqueia o acesso dos demais usuários e do frontend publicado no GitHub Pages.

O Apps Script executa como a conta da empresa e grava os dados na planilha e no Drive dessa conta. A URL `/exec` não é uma senha e não concede acesso aos dados sem uma sessão válida. Ainda assim, não publique placas, dados pessoais, documentos, credenciais ou arquivos reais no repositório público.

## 4. Conectar o frontend

1. A URL `/exec` informada já está configurada no `app.js`. Se publicar uma nova implantação com outro endereço, atualize a constante `API_URL`.
2. Envie para a raiz da branch `main` do repositório `APP_GESTAO_FROTA_360` os arquivos: `index.html`, `style.css`, `app.js`, `manifest.json`, `sw.js`, `logo-360.png`, `icon-192.png` e `icon-512.png`.
3. Em **Settings → Pages**, configure a publicação pela branch `main` e pasta `/root`.
4. Abra o GitHub Pages e entre com o usuário e senha cadastrados no passo 2.

Ao alterar o `Code.gs`, publique uma **Nova versão** da implantação existente em **Implantar → Gerenciar implantações → Editar → Nova versão → Implantar**. Se a URL `/exec` não mudar, não é necessário alterar `API_URL` novamente.

## 5. Segurança do login

- A tela do app fica oculta até validar a sessão no servidor.
- Todas as consultas do `doGet` exigem token; todas as operações do `doPost`, exceto login, também exigem token.
- O token fica em `sessionStorage` do navegador, não em uma URL persistente nem em `localStorage`.
- O endpoint de login usa um identificador aleatório para recuperar o resultado temporário da autenticação.
- O botão **Sair** revoga a sessão no Apps Script e limpa a sessão local.
- Não compartilhe a conta Google proprietária do Apps Script com os operadores. Crie um usuário próprio para cada pessoa.

## 6. Módulos incluídos

- Cadastro/edição de veículos e condutores.
- Checklist de vistoria com os 30 itens do formulário da 360, opções OK / N.OK / N/A, observações por item e observações gerais.
- Assinaturas do motorista e responsável pela vistoria.
- Fotos e vídeos em registros de checklist, manutenções e ocorrências.
- Manutenção preventiva/corretiva, custos, oficina e próxima revisão por data ou KM.
- Abastecimentos, litros, preço por litro, total, posto e motorista.
- Ocorrências, multas, acidentes, avarias, panes e custos.
- Documentos e vencimentos.
- Histórico cronológico e ficha individual imprimível do veículo.

## 7. Primeiro teste

1. Crie o administrador e publique o Apps Script como App da Web.
2. Configure a URL `/exec` em `app.js` e publique o GitHub Pages.
3. Entre com o usuário administrador.
4. Cadastre um veículo de teste.
5. Faça um checklist com assinatura e uma foto de teste.
6. Abra a ficha do veículo e confira os registros e a impressão.
7. Confirme as gravações nas abas da planilha e os arquivos na pasta privada do Drive.

## 8. Anexos

Fotos são comprimidas no frontend; vídeos são enviados sem recompressão. Cada arquivo tem limite de 20 MB e cada lançamento tem limite total. Para vídeo, prefira clipes curtos para manter os envios confiáveis.


### Identidade visual
- `logo-login.png`: logotipo horizontal oficial usado no cartão branco da tela de login.
- `icon-512.png`: símbolo quadrado com fundo azul usado no cabeçalho azul.
