# APP GESTÃO DE FROTA 360

Aplicativo de gestão da frota do Grupo 360 Manutenção. A interface reutiliza a linguagem visual do aplicativo de EPI 360 (cabeçalho azul, cartões, navegação, formulários, tipografia, botões e adaptação para celular). O backend é Google Apps Script, os dados ficam no Google Sheets e as fotos/vídeos/documentos no Google Drive.

## Arquivos

- `Code.gs` — backend Apps Script. Cria as abas e pastas, recebe cadastros, gravações, anexos e disponibiliza a API.
- `index.html` — interface do aplicativo para GitHub Pages.
- `style.css` — folha de estilos baseada no CSS do EPI 360, com os componentes específicos da frota.
- `app.js` — navegação, formulários, chamadas ao Apps Script, anexos e impressão da ficha individual.
- `manifest.json` — metadados para instalação como aplicativo.

## 1. Configurar o Google Apps Script

1. Abra a planilha `Gestão de Frota da 360 Manutenção`.
2. Acesse **Extensões → Apps Script**. O ideal é que o projeto fique vinculado a essa planilha.
3. Abra `Código.gs` e substitua o conteúdo pelo arquivo `Code.gs` deste pacote.
4. Salve o projeto.
5. No seletor de funções, escolha `configurarSistemaFrota` e clique em **Executar**.
6. Autorize o acesso à planilha e ao Google Drive.

A função cria automaticamente estas abas:

`VEICULOS`, `CONDUTORES`, `CHECKLISTS`, `ITENS_CHECKLIST`, `MANUTENCOES`, `ABASTECIMENTOS`, `OCORRENCIAS`, `DOCUMENTOS`, `MIDIAS` e `LISTAS`.

Ela também cria no Drive a pasta `GESTÃO DE FROTA - GRUPO 360`, com organização por veículo e tipo de registro. A aba `LISTAS` fica oculta porque é de apoio.

> A aba original `Página1` não é apagada nem renomeada. A configuração preserva o que já existir e cria as abas da frota ao lado dela.

### Se o Apps Script não estiver vinculado à planilha

No arquivo `Code.gs`, selecione a função `definirIdPlanilhaFrota` e execute informando o ID da planilha. Exemplo no editor:

```javascript
definirIdPlanilhaFrota('COLE_AQUI_O_ID_DA_PLANILHA');
```

O ID é o trecho entre `/d/` e `/edit` no endereço da planilha. Depois disso, a função configura as abas.

## 2. Publicar o Apps Script como API

1. No Apps Script, clique em **Implantar → Nova implantação**.
2. Tipo: **Aplicativo da Web**.
3. Executar como: **sua conta**.
4. Defina o acesso de acordo com a política de segurança da empresa. O app está hospedado no GitHub Pages e precisa conseguir consultar a API.
5. Clique em **Implantar** e copie a URL que termina em `/exec`.

O endereço `/exec` deve ser usado no frontend. Não use o endereço `/dev` para a publicação final.

**Atenção à segurança:** este projeto registra placas, nomes de condutores, documentos e ocorrências. Não publique dados reais no repositório GitHub. A URL de uma implantação aberta pode permitir acesso aos dados da API a quem a conhecer. Antes de usar com dados reais, restrinja o acesso aos usuários autorizados e mantenha o repositório/arquivos de dados protegidos conforme a política da 360.

## 3. Conectar o frontend

1. Abra `app.js`.
2. Na primeira linha, substitua:

```javascript
const API_URL = 'COLE_AQUI_A_URL_DO_APPS_SCRIPT_EXEC';
```

pela URL `/exec` copiada no passo anterior.
3. No repositório `APP_GESTAO_FROTA_360`, envie os arquivos `index.html`, `style.css`, `app.js` e `manifest.json` para a raiz da branch `main`.
4. Copie também do repositório do EPI os arquivos originais `logo-360.png`, `icon-192.png` e `icon-512.png`, mantendo esses nomes. Assim o cabeçalho e o ícone ficam iguais aos do aplicativo de EPI.
5. Em **Settings → Pages**, configure a publicação a partir da branch `main`, pasta `/root`.

## 4. Funções incluídas

- Cadastro e edição de veículos, incluindo placa, marca, modelo, ano, cor, tipo, combustível, GNV, quilometragem, motorista, setor, status, Renavam, chassi, CRLV, seguro e licenciamento.
- Cadastro automático de condutores a partir dos nomes utilizados nos registros.
- Checklist digital baseado nos 30 itens do formulário de vistoria enviado, com OK, N.OK, N/A, observação por item, observações gerais, duas assinaturas e anexos de foto/vídeo.
- Manutenção preventiva e corretiva, oficina, peças/serviços, valores, status e próxima revisão por data ou KM.
- Abastecimento, litros, preço por litro, valor total, posto, motorista e comprovante.
- Ocorrências, multas, acidentes, avarias, panes, gravidade, status, custo e anexos.
- Documentos por veículo, com tipo, número, emissão, validade e arquivo.
- Histórico cronológico e painel com indicadores.
- Ficha individual imprimível com cadastro, documentos, checklists (incluindo todos os itens vistoriados), manutenções, abastecimentos, ocorrências e links de fotos/vídeos/anexos.

## 5. Limites de anexos

O frontend comprime fotos automaticamente. Cada arquivo pode ter até 20 MB e o total por lançamento fica limitado a 25 MB. Vídeos são enviados sem recompressão; prefira clipes curtos para manter a gravação rápida e confiável.

## 6. Primeiro teste

1. Execute `configurarSistemaFrota` no Apps Script.
2. Implante como Aplicativo da Web e configure a URL em `app.js`.
3. Abra o GitHub Pages.
4. Cadastre um veículo de teste.
5. Faça um checklist de teste com fotos e assinaturas.
6. Abra a ficha do veículo e teste a impressão.
7. Confirme se os registros foram gravados nas abas e os arquivos na pasta do Drive.

O pacote está preparado para a primeira implantação; a URL `/exec` e os três arquivos de imagem da marca precisam ser copiados/preenchidos na conta da empresa.

### Compartilhamento da pasta de mídia

A pasta do Drive é criada privada, seguindo a permissão da conta que executa o Apps Script. Compartilhe `GESTÃO DE FROTA - GRUPO 360` somente com os colaboradores que precisam consultar ou anexar mídias. Não torne a pasta pública para a web.
