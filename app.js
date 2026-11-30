// URL da implantação do Google Apps Script (Web App), terminando em /exec.
// Depois de implantar o Code.gs, cole o endereço aqui.
const API_URL = 'https://script.google.com/macros/s/AKfycbx2dvP2rAxU3NK6pZrvc4IdXJe20NtKV-Ln9jhJlkoNUCMOxzpKTESEC9krOzACjbMM/exec';

const CHECKLIST_ITENS = [
  'Farol baixo','Farol alto','Farol de milha','Lanterna dianteira','Lanterna traseira',
  'Luz de freio','Luz de ré','Seta dianteira','Seta traseira','Pisca-alerta','Luz da placa',
  'Buzina','Limpador','Esguicho','Retrovisores','Vidros','Cintos','Painel','Freio de mão',
  'Pneus','Estepe','Macaco','Chave de roda','Triângulo','Extintor','Ar-condicionado',
  'Suspensão','Vazamentos','Sistema GNV','Carroceria'
];

const SESSION_TOKEN_KEY = 'frota360_session_token';
const SESSION_USER_KEY = 'frota360_session_user';

let veiculos = [];
let condutores = [];
let historico = [];
let assinaturas = {};
let telaAtual = 'inicio';
let usuarioAtual = null;
let assinaturasInicializadas = false;

window.addEventListener('load', async () => {
  montarChecklist();
  definirDatasIniciais();
  mostrarLogin();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  await restaurarSessao();
});

function tokenSessao() {
  try { return sessionStorage.getItem(SESSION_TOKEN_KEY) || ''; }
  catch (_) { return ''; }
}
function idSeguro(prefixo = 'F360_') {
  const bytes = new Uint8Array(24);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i=0;i<bytes.length;i++) bytes[i] = Math.floor(Math.random()*256);
  return prefixo + Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('');
}
function idOperacao() { return idSeguro('F360_OP_'); }
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function dataLocalISO() {
  const d = new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function definirDatasIniciais() {
  const hoje = dataLocalISO();
  ['c_data','m_data','a_data','o_data'].forEach(id => { const el = document.getElementById(id); if (el && !el.value) el.value = hoje; });
  const hora = document.getElementById('c_hora');
  if (hora && !hora.value) hora.value = new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
}
function mostrarMensagemLogin(msg = '', tipo = 'erro') {
  const el = document.getElementById('loginMensagem');
  if (!el) return;
  el.textContent = msg;
  el.className = msg ? ('login-message ' + tipo) : 'login-message';
}
function mostrarLogin(msg = '') {
  const login = document.getElementById('loginView');
  const shell = document.getElementById('appShell');
  if (login) login.classList.remove('hidden');
  if (shell) shell.classList.add('hidden');
  mostrarMensagemLogin(msg);
}
function mostrarAplicativo(usuario) {
  usuarioAtual = usuario || null;
  const login = document.getElementById('loginView');
  const shell = document.getElementById('appShell');
  if (login) login.classList.add('hidden');
  if (shell) shell.classList.remove('hidden');
  const label = document.getElementById('usuarioConectado');
  if (label) label.textContent = usuarioAtual ? (usuarioAtual.nome + ' · ' + usuarioAtual.perfil) : '—';
  if (!assinaturasInicializadas) {
    iniciarAssinaturas();
    assinaturasInicializadas = true;
  } else {
    Object.values(assinaturas).forEach(ajustarCanvasAssinatura);
  }
  abrirTela('inicio');
}
function limparSessaoLocal(mensagem = '') {
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
  } catch (_) {}
  usuarioAtual = null;
  mostrarLogin(mensagem);
}
async function restaurarSessao() {
  const token = tokenSessao();
  if (!token) { mostrarLogin(); return; }
  try {
    const estado = await apiGet('sessaoAtual');
    if (!estado || !estado.sucesso || !estado.usuario) throw new Error('Sua sessão expirou. Entre novamente.');
    usuarioAtual = estado.usuario;
    try { sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(usuarioAtual)); } catch (_) {}
    mostrarAplicativo(usuarioAtual);
    await carregarTudo();
  } catch (e) {
    limparSessaoLocal(e && e.message ? e.message : 'Entre novamente no sistema.');
  }
}
function enviarFormularioOculto(payload) {
  const frame = document.getElementById('apiFrame');
  if (!frame) throw new Error('Não foi possível iniciar a conexão com o servidor.');
  const form = document.createElement('form');
  form.method = 'POST'; form.action = API_URL; form.target = 'apiFrame'; form.style.display = 'none';
  const input = document.createElement('input'); input.type = 'hidden'; input.name = 'payload'; input.value = JSON.stringify(payload);
  form.appendChild(input); document.body.appendChild(form); form.submit();
  setTimeout(() => form.remove(), 1200);
}
async function entrarNoSistema() {
  const usuario = (document.getElementById('loginUsuario')?.value || '').trim().toLowerCase();
  const senha = document.getElementById('loginSenha')?.value || '';
  const btn = document.getElementById('btnLogin');
  if (!usuario || !senha) { mostrarMensagemLogin('Informe usuário e senha.'); return; }
  if (!API_URL || API_URL.startsWith('COLE_')) { mostrarMensagemLogin('O aplicativo ainda não foi conectado à URL do Apps Script.'); return; }
  const original = btn ? btn.textContent : 'ENTRAR NO SISTEMA';
  if (btn) { btn.disabled = true; btn.textContent = 'VALIDANDO ACESSO...'; }
  mostrarMensagemLogin('Conectando ao sistema...', 'info');
  const requestId = idSeguro('F360_LOGIN_');
  try {
    enviarFormularioOculto({ acao:'login', usuario, senha, clientRequestId:requestId });
    const inicio = Date.now();
    while (Date.now() - inicio < 90000) {
      await delay(1000);
      const estado = await apiGet('statusLogin', { id:requestId });
      if (estado && estado.pendente) continue;
      if (!estado || !estado.sucesso || !estado.token) throw new Error((estado && estado.erro) || 'Usuário ou senha inválidos.');
      sessionStorage.setItem(SESSION_TOKEN_KEY, estado.token);
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(estado.usuario || {}));
      document.getElementById('loginSenha').value = '';
      usuarioAtual = estado.usuario || null;
      mostrarAplicativo(usuarioAtual);
      mostrarMensagemLogin('');
      await carregarTudo();
      return;
    }
    throw new Error('O servidor não confirmou o login. Verifique a implantação e tente novamente.');
  } catch (e) {
    mostrarMensagemLogin(e && e.message ? e.message : 'Não foi possível entrar.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = original; }
  }
}
async function sairDoSistema() {
  try { if (tokenSessao()) await apiGet('logout'); } catch (_) {}
  limparSessaoLocal('Você saiu do sistema. Entre novamente para continuar.');
  const user = document.getElementById('loginUsuario');
  if (user) user.focus();
}

function apiGet(action, params = {}) {
  return new Promise((resolve,reject) => {
    if (!API_URL || API_URL.startsWith('COLE_')) return reject(new Error('Configure a URL do Google Apps Script no arquivo app.js.'));
    const callback = 'frotaCb_' + Date.now() + '_' + Math.floor(Math.random()*100000);
    const script = document.createElement('script');
    let finished = false;
    const timeout = setTimeout(() => finish(new Error('A consulta demorou demais. Verifique se o Apps Script está implantado.')),25000);
    function finish(err,value) {
      if (finished) return;
      finished = true; clearTimeout(timeout); delete window[callback]; script.remove();
      err ? reject(err) : resolve(value);
    }
    window[callback] = value => {
      if (value && value.authRequired) {
        const message = value.erro || 'Sua sessão expirou. Entre novamente.';
        limparSessaoLocal(message);
        finish(new Error(message));
        return;
      }
      finish(null,value);
    };
    script.onerror = () => finish(new Error('Não foi possível acessar o Google Apps Script. Confira a URL e a implantação.'));
    const queryData = {api:'1',action,callback,...params};
    // O endpoint de consulta exige o token em toda ação, exceto no status
    // temporário do login, que usa um identificador aleatório de alta entropia.
    if (action !== 'statusLogin' && tokenSessao()) queryData.token = tokenSessao();
    const query = new URLSearchParams(queryData);
    script.src = API_URL + (API_URL.includes('?') ? '&' : '?') + query.toString();
    document.body.appendChild(script);
  });
}

async function enviarPost(payload) {
  if (!API_URL || API_URL.startsWith('COLE_')) throw new Error('Configure a URL do Google Apps Script no arquivo app.js.');
  if (payload.acao !== 'login') {
    const token = tokenSessao();
    if (!token) { limparSessaoLocal('Sua sessão expirou. Entre novamente.'); throw new Error('Faça login para continuar.'); }
    payload.token = token;
  }
  const requestId = idOperacao();
  payload.clientRequestId = requestId;
  enviarFormularioOculto(payload);

  // O Apps Script registra o resultado no cache; a consulta de status também
  // é protegida e exige uma sessão válida.
  const started = Date.now();
  while (Date.now() - started < 90000) {
    await delay(1300);
    const state = await apiGet('statusOperacao',{id:requestId});
    if (state && state.pendente) continue;
    if (!state || !state.sucesso) throw new Error((state && state.erro) || 'Não foi possível concluir o lançamento.');
    return state;
  }
  throw new Error('Tempo excedido. Antes de repetir, confira o histórico para evitar duplicidade.');
}

async function carregarTudo() {
  try {
    await Promise.all([carregarInicio(),carregarVeiculos(),carregarCondutores(),carregarHistorico()]);
  } catch (e) { mostrarErro(e); }
}
async function carregarInicio() {
  try {
    const [p, list] = await Promise.all([apiGet('carregarPainel'),apiGet('listarVeiculos')]);
    veiculos = Array.isArray(list) ? list : [];
    document.getElementById('kpiAtivos').textContent = p.veiculosAtivos ?? 0;
    document.getElementById('kpiManutencao').textContent = p.emManutencao ?? 0;
    document.getElementById('kpiChecklists').textContent = p.checklistsMes ?? 0;
    document.getElementById('kpiDocumentos').textContent = p.documentosVencendo ?? 0;
    renderUltimas(p.recentes || []);
    renderResumoVeiculos(); preencherSelectsVeiculos();
  } catch (e) { document.getElementById('ultimasMovimentacoes').innerHTML = '<div class="empty-state">Não foi possível carregar o painel. Configure o Apps Script.</div>'; throw e; }
}
async function carregarVeiculos() {
  const box = document.getElementById('listaVeiculos');
  if (box) box.innerHTML = '<div class="loading">Carregando veículos...</div>';
  veiculos = await apiGet('listarVeiculos');
  veiculos = Array.isArray(veiculos) ? veiculos : [];
  renderVeiculos(); renderResumoVeiculos(); preencherSelectsVeiculos();
}
async function carregarCondutores() {
  try {
    condutores = await apiGet('listarCondutores');
    condutores = Array.isArray(condutores) ? condutores : [];
    const box = document.getElementById('listaCondutores');
    if (box) box.innerHTML = condutores.filter(c => String(c.STATUS||'ATIVO').toUpperCase() !== 'INATIVO').map(c => `<option value="${esc(c.NOME)}"></option>`).join('');
  } catch (_) { condutores = []; }
}
async function carregarHistorico() {
  const box = document.getElementById('listaHistorico');
  if (box) box.innerHTML = '<div class="loading">Carregando histórico...</div>';
  try { historico = await apiGet('listarHistorico'); historico = Array.isArray(historico) ? historico : []; renderHistorico(); }
  catch (e) { if (box) box.innerHTML = '<div class="empty-state">Não foi possível carregar o histórico.</div>'; throw e; }
}

function abrirTela(t) {
  const keys = ['inicio','veiculos','checklist','lancamentos','historico'];
  keys.forEach(k => {
    const section = document.getElementById('tela' + k[0].toUpperCase() + k.slice(1));
    if (section) section.classList.toggle('hidden',k !== t);
    const btn = document.getElementById('m' + k[0].toUpperCase() + k.slice(1));
    if (btn) btn.classList.toggle('ativo',k === t);
  });
  telaAtual = t; esconderMensagem();
  if (t === 'veiculos') { renderVeiculos(); }
  if (t === 'historico' && !historico.length) carregarHistorico().catch(mostrarErro);
  if (t === 'checklist') preencherSelectsVeiculos();
  if (t === 'lancamentos') preencherSelectsVeiculos();
  window.scrollTo({top:0,behavior:'smooth'});
}

function renderUltimas(list) {
  const box = document.getElementById('ultimasMovimentacoes');
  if (!box) return;
  if (!list.length) { box.innerHTML = '<div class="empty-state">Nenhuma movimentação registrada ainda.</div>'; return; }
  box.innerHTML = list.slice(0,8).map(x => `<div class="latest"><div class="latest-date">${esc(x.DATA||'')}</div><div><strong>${esc(x.TIPO||'Registro')} · ${esc(x.PLACA||'')}</strong><span>${esc(x.TITULO||'')} ${x.DETALHE ? '· '+esc(x.DETALHE) : ''}</span></div></div>`).join('');
}
function renderResumoVeiculos() {
  const box = document.getElementById('resumoVeiculos'); if (!box) return;
  const list = veiculos.slice(0,4);
  if (!list.length) { box.innerHTML = '<div class="empty-state">Cadastre o primeiro veículo para começar.</div>'; return; }
  box.innerHTML = list.map(v => `<article class="vehicle-card"><div class="vehicle-head"><div><div class="vehicle-title">${esc(v.PLACA||'')}</div><div class="vehicle-sub">${esc(v.MARCA||'')} ${esc(v.MODELO||'')}</div></div>${pill(v.STATUS||'ATIVO')}</div><div class="vehicle-meta"><span>KM: ${fmtNum(v.KM_ATUAL)}</span><span>${esc(v.ANO||'')}</span></div><div class="vehicle-actions"><button class="primary" onclick="abrirFicha('${js(v.ID_VEICULO)}')">Ficha completa</button></div></article>`).join('');
}
function renderVeiculos() {
  const box = document.getElementById('listaVeiculos'); if (!box) return;
  const term = normalizar(document.getElementById('buscaVeiculo')?.value || '');
  const list = veiculos.filter(v => !term || normalizar([v.PLACA,v.MARCA,v.MODELO,v.MOTORISTA_PADRAO,v.SETOR].join(' ')).includes(term));
  if (!list.length) { box.innerHTML = '<div class="empty-state">Nenhum veículo encontrado. Cadastre um veículo acima.</div>'; return; }
  box.innerHTML = list.map(v => `<article class="vehicle-card"><div class="vehicle-head"><div><div class="vehicle-title">${esc(v.PLACA||'')}</div><div class="vehicle-sub">${esc(v.MARCA||'')} ${esc(v.MODELO||'')} · ${esc(v.ANO||'')}</div></div>${pill(v.STATUS||'ATIVO')}</div><div class="vehicle-meta"><span><b>KM:</b> ${fmtNum(v.KM_ATUAL)}</span><span><b>Cor:</b> ${esc(v.COR||'—')}</span><span><b>Motorista:</b> ${esc(v.MOTORISTA_PADRAO||'—')}</span><span><b>Setor:</b> ${esc(v.SETOR||'—')}</span></div><div class="vehicle-actions"><button onclick="editarVeiculo('${js(v.ID_VEICULO)}')">Editar</button><button class="primary" onclick="abrirFicha('${js(v.ID_VEICULO)}')">Ficha completa</button><button onclick="abrirChecklistVeiculo('${js(v.ID_VEICULO)}')">Vistoriar</button></div></article>`).join('');
}
function preencherSelectsVeiculos() {
  const ids = ['c_veiculo','m_veiculo','a_veiculo','o_veiculo','d_veiculo','h_veiculo'];
  ids.forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const current = el.value;
    const first = id === 'h_veiculo' ? '<option value="">Todos os veículos</option>' : '<option value="">Selecione um veículo...</option>';
    el.innerHTML = first + veiculos.map(v => `<option value="${esc(v.ID_VEICULO)}">${esc(v.PLACA)} — ${esc(v.MARCA)} ${esc(v.MODELO)}</option>`).join('');
    if (current) el.value = current;
  });
}
function abrirChecklistVeiculo(id) { abrirTela('checklist'); const el = document.getElementById('c_veiculo'); el.value = id; preencherDadosChecklistVeiculo(); }

function dadosFormularioVeiculo() {
  const val = id => document.getElementById(id).value.trim();
  return {
    ID_VEICULO: val('v_id'), PLACA: val('v_placa'), MARCA: val('v_marca'), MODELO: val('v_modelo'), ANO: val('v_ano'), COR: val('v_cor'),
    TIPO_VEICULO: val('v_tipo'), COMBUSTIVEL: val('v_combustivel'), GNV: val('v_gnv'), KM_ATUAL: val('v_km'), MOTORISTA_PADRAO: val('v_motorista'),
    SETOR: val('v_setor'), STATUS: val('v_status'), DATA_AQUISICAO: val('v_aquisicao'), RENAVAM: val('v_renavam'), CHASSI: val('v_chassi'),
    CRLV_VALIDADE: val('v_crlv'), SEGURO_VALIDADE: val('v_seguro'), LICENCIAMENTO_VALIDADE: val('v_licenciamento'), OBSERVACOES: val('v_obs')
  };
}
async function salvarVeiculo() {
  const btn = document.getElementById('btnSalvarVeiculo'); const original = btn.textContent;
  try {
    const payload = dadosFormularioVeiculo();
    if (!payload.PLACA || !payload.MARCA || !payload.MODELO) throw new Error('Preencha placa, marca e modelo do veículo.');
    btn.disabled = true; btn.textContent = 'SALVANDO...';
    const r = await enviarPost({acao:'salvarVeiculo',...payload});
    mostrarSucesso(r.mensagem || 'Veículo salvo com sucesso.');
    limparFormVeiculo(); await carregarVeiculos(); await carregarInicio(); await carregarCondutores();
  } catch (e) { mostrarErro(e); }
  finally { btn.disabled = false; btn.textContent = original; }
}
function editarVeiculo(id) {
  const v = veiculos.find(x => String(x.ID_VEICULO) === String(id)); if (!v) return;
  const map = {ID_VEICULO:'v_id',PLACA:'v_placa',MARCA:'v_marca',MODELO:'v_modelo',ANO:'v_ano',COR:'v_cor',TIPO_VEICULO:'v_tipo',COMBUSTIVEL:'v_combustivel',GNV:'v_gnv',KM_ATUAL:'v_km',MOTORISTA_PADRAO:'v_motorista',SETOR:'v_setor',STATUS:'v_status',RENAVAM:'v_renavam',CHASSI:'v_chassi',OBSERVACOES:'v_obs'};
  Object.keys(map).forEach(k => document.getElementById(map[k]).value = v[k] ?? '');
  ['DATA_AQUISICAO','CRLV_VALIDADE','SEGURO_VALIDADE','LICENCIAMENTO_VALIDADE'].forEach(k => document.getElementById(({DATA_AQUISICAO:'v_aquisicao',CRLV_VALIDADE:'v_crlv',SEGURO_VALIDADE:'v_seguro',LICENCIAMENTO_VALIDADE:'v_licenciamento'})[k]).value = dataParaInput(v[k]));
  document.getElementById('tituloFormVeiculo').textContent = 'Editar veículo'; document.getElementById('btnSalvarVeiculo').textContent = '✓ ATUALIZAR VEÍCULO';
  window.scrollTo({top:0,behavior:'smooth'});
}
function limparFormVeiculo() {
  ['v_id','v_placa','v_marca','v_modelo','v_ano','v_cor','v_combustivel','v_km','v_motorista','v_setor','v_aquisicao','v_renavam','v_chassi','v_crlv','v_seguro','v_licenciamento','v_obs'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('v_tipo').value = 'Carro'; document.getElementById('v_gnv').value = 'Não'; document.getElementById('v_status').value = 'ATIVO';
  document.getElementById('tituloFormVeiculo').textContent = 'Cadastro de veículos'; document.getElementById('btnSalvarVeiculo').textContent = '✓ SALVAR VEÍCULO';
}

function montarChecklist() {
  const box = document.getElementById('itensChecklist');
  box.innerHTML = CHECKLIST_ITENS.map((item,i) => `<div class="check-item"><div class="check-item-name">${i+1}. ${esc(item)}</div><div class="check-status"><label><input type="radio" name="check_${i}" value="OK" checked> OK</label><label><input type="radio" name="check_${i}" value="N.OK"> N.OK</label><label><input type="radio" name="check_${i}" value="N/A"> N/A</label></div><input id="check_obs_${i}" type="text" placeholder="Observação do item"></div>`).join('');
}
function getChecklistItens() {
  return CHECKLIST_ITENS.map((item,i) => ({ITEM:item,STATUS:document.querySelector(`input[name="check_${i}"]:checked`)?.value || 'N/A',OBSERVACAO:document.getElementById('check_obs_'+i).value.trim()}));
}
function iniciarAssinaturas() {
  ['responsavel','motorista'].forEach(key => {
    const canvas = document.getElementById(key === 'responsavel' ? 'canvasResponsavel' : 'canvasMotorista');
    const obj = {canvas,ctx:canvas.getContext('2d'),drawing:false,hasInk:false}; assinaturas[key] = obj;
    ajustarCanvasAssinatura(obj);
    canvas.addEventListener('pointerdown',e=>iniciarTraço(e,obj));
    canvas.addEventListener('pointermove',e=>desenharTraço(e,obj));
    canvas.addEventListener('pointerup',e=>finalizarTraço(e,obj));
    canvas.addEventListener('pointercancel',e=>finalizarTraço(e,obj));
    canvas.addEventListener('pointerleave',e=>finalizarTraço(e,obj));
  });
  window.addEventListener('resize',()=>Object.values(assinaturas).forEach(ajustarCanvasAssinatura));
}
function ajustarCanvasAssinatura(obj) {
  const r=obj.canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  const old=obj.hasInk ? obj.canvas.toDataURL() : '';
  obj.canvas.width=Math.max(1,Math.floor(r.width*dpr)); obj.canvas.height=Math.floor(185*dpr);
  obj.ctx=obj.canvas.getContext('2d'); obj.ctx.setTransform(dpr,0,0,dpr,0,0); obj.ctx.lineWidth=2.4; obj.ctx.lineCap='round'; obj.ctx.lineJoin='round'; obj.ctx.strokeStyle='#111';
  if (old) { const img=new Image(); img.onload=()=>obj.ctx.drawImage(img,0,0,r.width,185); img.src=old; }
}
function iniciarTraço(e,obj) { e.preventDefault(); obj.drawing=true; obj.hasInk=true; const r=obj.canvas.getBoundingClientRect(); obj.ctx.beginPath(); obj.ctx.moveTo(e.clientX-r.left,e.clientY-r.top); try{obj.canvas.setPointerCapture(e.pointerId);}catch(_){} }
function desenharTraço(e,obj) { if(!obj.drawing)return; e.preventDefault(); const r=obj.canvas.getBoundingClientRect(); obj.ctx.lineTo(e.clientX-r.left,e.clientY-r.top); obj.ctx.stroke(); }
function finalizarTraço(e,obj) { obj.drawing=false; try{obj.canvas.releasePointerCapture(e.pointerId);}catch(_){} }
function limparAssinatura(key) { const o=assinaturas[key]; o.ctx.clearRect(0,0,o.canvas.width,o.canvas.height); o.hasInk=false; }
function preencherDadosChecklistVeiculo() {
  const id=document.getElementById('c_veiculo').value, v=veiculos.find(x=>String(x.ID_VEICULO)===String(id)); if(!v)return;
  document.getElementById('c_km').value=v.KM_ATUAL||''; document.getElementById('c_combustivel').value=v.COMBUSTIVEL||''; document.getElementById('c_cor').value=v.COR||'';
  if(v.MOTORISTA_PADRAO) document.getElementById('c_motorista').value=v.MOTORISTA_PADRAO;
}
document.addEventListener('change',e=>{ if(e.target && e.target.id==='c_veiculo') preencherDadosChecklistVeiculo(); });
async function salvarChecklist() {
  const btn=document.getElementById('btnSalvarChecklist');
  try {
    const payload={acao:'salvarChecklist',ID_VEICULO:val('c_veiculo'),MOTORISTA:val('c_motorista'),RESPONSAVEL:val('c_responsavel'),DATA:val('c_data'),HORA:val('c_hora'),KM:val('c_km'),COMBUSTIVEL:val('c_combustivel'),GNV:val('c_gnv'),CRLV:val('c_crlv'),COR:val('c_cor'),OBSERVACOES:val('c_obs'),ITENS:getChecklistItens()};
    if(!payload.ID_VEICULO||!payload.MOTORISTA||!payload.RESPONSAVEL) throw new Error('Selecione o veículo e informe motorista e responsável.');
    payload.ASSINATURA_RESPONSAVEL=assinaturas.responsavel.hasInk?assinaturas.responsavel.canvas.toDataURL('image/png'):'';
    payload.ASSINATURA_MOTORISTA=assinaturas.motorista.hasInk?assinaturas.motorista.canvas.toDataURL('image/png'):'';
    payload.MIDIAS=await coletarMidias('c_midias');
    btn.disabled=true;btn.textContent='REGISTRANDO CHECKLIST...';
    const r=await enviarPost(payload);mostrarSucesso('✅ CHECKLIST REGISTRADO\n\nStatus: '+r.status+'\nArquivos enviados: '+(r.arquivos||0));
    limparChecklist();await carregarInicio();await carregarHistorico();
  } catch(e){mostrarErro(e);} finally{btn.disabled=false;btn.textContent='✓ REGISTRAR CHECKLIST';}
}
function limparChecklist(){
  ['c_veiculo','c_motorista','c_responsavel','c_km','c_combustivel','c_cor','c_obs'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('c_gnv').value='Não';document.getElementById('c_crlv').value='OK';document.getElementById('c_data').value=dataLocalISO();
  CHECKLIST_ITENS.forEach((_,i)=>{document.querySelector(`input[name="check_${i}"][value="OK"]`).checked=true;document.getElementById('check_obs_'+i).value='';});
  limparAssinatura('responsavel');limparAssinatura('motorista');limparArquivos('c_midias','c_midiasPreview');
}

function abrirTipoLancamento(type) {
  ['manutencao','abastecimento','ocorrencia','documento'].forEach(t=>{
    document.getElementById('form'+t[0].toUpperCase()+t.slice(1)).classList.toggle('hidden',t!==type);
    document.getElementById('tipo'+t[0].toUpperCase()+t.slice(1)).classList.toggle('active',t===type);
  });
}
function calcularAbastecimento(){const l=Number(val('a_litros')),unit=Number(val('a_valorLitro'));if(l>0&&unit>0)document.getElementById('a_valorTotal').value=(l*unit).toFixed(2);}
function calcularValorLitro(){const l=Number(val('a_litros')),total=Number(val('a_valorTotal'));if(l>0&&total>0)document.getElementById('a_valorLitro').value=(total/l).toFixed(3);}
async function salvarLancamento(type) {
  const cfg={
    manutencao:{acao:'salvarManutencao',ID_VEICULO:val('m_veiculo'),DATA:val('m_data'),TIPO:val('m_tipo'),STATUS:val('m_status'),KM:val('m_km'),OFICINA:val('m_oficina'),VALOR:val('m_valor'),RESPONSAVEL:val('m_responsavel'),PROXIMA_DATA:val('m_proximaData'),PROXIMA_KM:val('m_proximaKm'),SERVICO:val('m_servico'),PECAS_SERVICOS:val('m_pecas'),OBSERVACOES:val('m_obs'),fileInput:'m_midias'},
    abastecimento:{acao:'salvarAbastecimento',ID_VEICULO:val('a_veiculo'),DATA:val('a_data'),KM:val('a_km'),COMBUSTIVEL:val('a_combustivel'),LITROS:val('a_litros'),VALOR_LITRO:val('a_valorLitro'),VALOR_TOTAL:val('a_valorTotal'),POSTO:val('a_posto'),MOTORISTA:val('a_motorista'),RESPONSAVEL:val('a_responsavel'),OBSERVACOES:val('a_obs'),fileInput:'a_midias'},
    ocorrencia:{acao:'salvarOcorrencia',ID_VEICULO:val('o_veiculo'),DATA:val('o_data'),TIPO:val('o_tipo'),GRAVIDADE:val('o_gravidade'),STATUS:val('o_status'),KM:val('o_km'),MOTORISTA:val('o_motorista'),RESPONSAVEL:val('o_responsavel'),CUSTO:val('o_custo'),DESCRICAO:val('o_descricao'),OBSERVACOES:val('o_obs'),fileInput:'o_midias'}
  };
  const payload=cfg[type];if(!payload) return;
  try {
    if(!payload.ID_VEICULO) throw new Error('Selecione o veículo.');
    if(type==='manutencao'&&!payload.SERVICO) throw new Error('Descreva o serviço realizado ou solicitado.');
    if(type==='abastecimento'&&(!payload.LITROS||!payload.VALOR_TOTAL)) throw new Error('Informe litros e valor total.');
    if(type==='ocorrencia'&&!payload.DESCRICAO) throw new Error('Descreva a ocorrência.');
    const inputId=payload.fileInput;delete payload.fileInput;payload.MIDIAS=await coletarMidias(inputId);
    const btn=document.querySelector('#form'+type[0].toUpperCase()+type.slice(1)+' .primary-btn');btn.disabled=true;const label=btn.textContent;btn.textContent='SALVANDO...';
    const r=await enviarPost(payload);mostrarSucesso('✅ '+r.mensagem+'\nArquivos enviados: '+(r.arquivos||0));limparFormularioLancamento(type);await carregarInicio();await carregarHistorico();
    btn.disabled=false;btn.textContent=label;
  } catch(e){mostrarErro(e);const btn=document.querySelector('#form'+type[0].toUpperCase()+type.slice(1)+' .primary-btn');if(btn){btn.disabled=false;btn.textContent=type==='manutencao'?'✓ SALVAR MANUTENÇÃO':type==='abastecimento'?'✓ SALVAR ABASTECIMENTO':'✓ SALVAR OCORRÊNCIA';}}
}
async function salvarDocumento() {
  const btn=document.querySelector('#formDocumento .primary-btn');
  try {
    const payload={acao:'salvarDocumento',ID_VEICULO:val('d_veiculo'),TIPO:val('d_tipo'),NUMERO:val('d_numero'),EMISSAO:val('d_emissao'),VALIDADE:val('d_validade'),RESPONSAVEL:val('d_responsavel'),OBSERVACOES:val('d_obs')};
    if(!payload.ID_VEICULO||!payload.TIPO)throw new Error('Selecione o veículo e o tipo de documento.');
    const files=await coletarMidias('d_arquivo');
    if(files.length)payload.ARQUIVO={nome:files[0].nome,dataUrl:files[0].dataUrl};
    btn.disabled=true;btn.textContent='SALVANDO DOCUMENTO...';const r=await enviarPost(payload);mostrarSucesso(r.mensagem);limparFormularioLancamento('documento');await carregarInicio();await carregarHistorico();
  }catch(e){mostrarErro(e);}finally{btn.disabled=false;btn.textContent='✓ SALVAR DOCUMENTO';}
}
function limparFormularioLancamento(type){
  const ids={manutencao:['m_veiculo','m_km','m_oficina','m_valor','m_responsavel','m_proximaData','m_proximaKm','m_servico','m_pecas','m_obs'],abastecimento:['a_veiculo','a_km','a_litros','a_valorLitro','a_valorTotal','a_posto','a_motorista','a_responsavel','a_obs'],ocorrencia:['o_veiculo','o_km','o_motorista','o_responsavel','o_custo','o_descricao','o_obs'],documento:['d_veiculo','d_numero','d_emissao','d_validade','d_responsavel','d_obs']};
  (ids[type]||[]).forEach(id=>document.getElementById(id).value='');
  if(type==='manutencao')limparArquivos('m_midias','m_midiasPreview');if(type==='abastecimento')limparArquivos('a_midias','a_midiasPreview');if(type==='ocorrencia')limparArquivos('o_midias','o_midiasPreview');if(type==='documento')limparArquivos('d_arquivo','d_arquivoPreview');
}

function mostrarArquivos(inputId,previewId){
  const input=document.getElementById(inputId),box=document.getElementById(previewId);if(!input||!box)return;
  box.innerHTML=Array.from(input.files||[]).map(f=>`<span class="media-chip">${f.type.startsWith('video/')?'🎥':'📎'} ${esc(f.name)} · ${fmtBytes(f.size)}</span>`).join('');
}
function limparArquivos(inputId,previewId){const i=document.getElementById(inputId),p=document.getElementById(previewId);if(i)i.value='';if(p)p.innerHTML='';}
async function coletarMidias(inputId){
  const input=document.getElementById(inputId);if(!input||!input.files||!input.files.length)return [];
  const files=Array.from(input.files);const total=files.reduce((n,f)=>n+f.size,0);
  if(files.some(f=>f.size>20*1024*1024))throw new Error('Cada arquivo deve ter no máximo 20 MB.');
  if(total>25*1024*1024)throw new Error('O total de arquivos deste lançamento deve ser de até 25 MB. Envie em partes menores.');
  const out=[];
  for(const file of files){
    const dataUrl=file.type.startsWith('image/')?await comprimirImagem(file):await lerArquivo(file);
    out.push({nome:file.name,tipo:file.type.startsWith('video/')?'VÍDEO':file.type.startsWith('image/')?'FOTO':'DOCUMENTO',dataUrl});
  }
  return out;
}
function lerArquivo(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Falha ao ler o arquivo '+file.name));reader.readAsDataURL(file);});}
async function comprimirImagem(file){
  const data=await lerArquivo(file);const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=data;});
  const max=1600,scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(img,0,0,w,h);return canvas.toDataURL('image/jpeg',.78);
}

async function abrirFicha(id) {
  abrirTela('veiculos');const box=document.getElementById('fichaVeiculoResultado');box.innerHTML='<div class="card"><div class="loading">Carregando ficha completa...</div></div>';
  try{const d=await apiGet('obterFichaVeiculo',{id});if(d.erro)throw new Error(d.erro);renderFichaVeiculo(d);setTimeout(()=>box.scrollIntoView({behavior:'smooth',block:'start'}),100);}catch(e){mostrarErro(e);}
}
function renderFichaVeiculo(d) {
  const v=d.veiculo;
  const info=(label,value)=>`<div><b>${label}:</b> ${esc(value||'—')}</div>`;
  const table=(headers,rows)=>rows.length?`<div class="table-wrap"><table class="doc-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<div class="muted">Nenhum registro.</div>';
  let html=`<div class="card no-print ficha-acoes"><button class="primary-btn" onclick="imprimirFichaVeiculo()">🖨️ IMPRIMIR FICHA DO VEÍCULO</button><button class="outline-btn" onclick="document.getElementById('fichaVeiculoResultado').innerHTML='';window.scrollTo({top:0,behavior:'smooth'})">Fechar ficha</button></div>`;
  html+=`<article id="documentoVeiculo" class="cautela-documento"><div class="doc-header"><div class="doc-brand">GRUPO 360 MANUTENÇÃO</div><div class="doc-title">FICHA DE CONTROLE DO VEÍCULO</div><div>${esc(v.PLACA)} · ${esc(v.MARCA)} ${esc(v.MODELO)}</div></div>`;
  html+=`<div class="doc-section"><h3>1. Identificação do veículo</h3><div class="doc-info">${info('Placa',v.PLACA)}${info('Marca',v.MARCA)}${info('Modelo',v.MODELO)}${info('Ano/modelo',v.ANO)}${info('Cor',v.COR)}${info('Tipo',v.TIPO_VEICULO)}${info('Combustível',v.COMBUSTIVEL)}${info('GNV',v.GNV)}${info('Quilometragem',fmtNum(v.KM_ATUAL)+' km')}${info('Motorista padrão',v.MOTORISTA_PADRAO)}${info('Setor',v.SETOR)}${info('Status',v.STATUS)}${info('Data de aquisição',v.DATA_AQUISICAO)}${info('Renavam',v.RENAVAM)}${info('Chassi',v.CHASSI)}</div></div>`;
  html+=`<div class="doc-section"><h3>2. Documentação e vencimentos</h3>${table(['Documento','Número','Emissão','Validade','Arquivo'],(d.documentos||[]).map(x=>`<tr><td>${esc(x.TIPO)}</td><td>${esc(x.NUMERO)}</td><td>${esc(x.EMISSAO)}</td><td>${esc(x.VALIDADE)}</td><td>${x.ARQUIVO_URL?link(x.ARQUIVO_URL,'Abrir'):'—'}</td></tr>`))}<p>CRLV (cadastro): ${esc(v.CRLV_VALIDADE||'—')} · Seguro: ${esc(v.SEGURO_VALIDADE||'—')} · Licenciamento: ${esc(v.LICENCIAMENTO_VALIDADE||'—')}</p></div>`;
  html+=`<div class="doc-section"><h3>3. Histórico de checklists</h3>${table(['Data','Motorista','KM','Status','Observações'],(d.checklists||[]).map(x=>`<tr><td>${esc(x.DATA)} ${esc(x.HORA)}</td><td>${esc(x.MOTORISTA)}</td><td>${fmtNum(x.KM)}</td><td>${esc(x.STATUS_GERAL)}</td><td>${esc(x.OBSERVACOES)}</td></tr>`))}`;
  (d.checklists||[]).forEach((x,i)=>{
    html+=`<p><b>Vistoria ${i+1} — ${esc(x.DATA)} às ${esc(x.HORA)}:</b> Motorista: ${esc(x.MOTORISTA)} · Responsável: ${esc(x.RESPONSAVEL)} · KM: ${fmtNum(x.KM)} · ${esc(x.STATUS_GERAL)}<br>${x.ASSINATURA_RESPONSAVEL_URL?inlineDriveImage(x.ASSINATURA_RESPONSAVEL_URL,'Assinatura responsável'):''} ${x.ASSINATURA_MOTORISTA_URL?inlineDriveImage(x.ASSINATURA_MOTORISTA_URL,'Assinatura motorista'):''}</p>`;
    html+=table(['Item vistoriado','Resultado','Observação'],(x.ITENS||[]).map(it=>`<tr><td>${esc(it.ITEM)}</td><td>${esc(it.STATUS)}</td><td>${esc(it.OBSERVACAO)}</td></tr>`));
  });html+='</div>';
  html+=`<div class="doc-section"><h3>4. Manutenções</h3>${table(['Data','Tipo','KM','Serviço','Oficina','Valor','Status','Próxima'],(d.manutencoes||[]).map(x=>`<tr><td>${esc(x.DATA)}</td><td>${esc(x.TIPO)}</td><td>${fmtNum(x.KM)}</td><td>${esc(x.SERVICO)}</td><td>${esc(x.OFICINA)}</td><td>${fmtMoney(x.VALOR)}</td><td>${esc(x.STATUS)}</td><td>${esc(x.PROXIMA_DATA)} ${x.PROXIMA_KM?' / '+fmtNum(x.PROXIMA_KM)+' km':''}</td></tr>`))}</div>`;
  html+=`<div class="doc-section"><h3>5. Abastecimentos</h3>${table(['Data','KM','Combustível','Litros','Valor/litro','Total','Posto','Motorista'],(d.abastecimentos||[]).map(x=>`<tr><td>${esc(x.DATA)}</td><td>${fmtNum(x.KM)}</td><td>${esc(x.COMBUSTIVEL)}</td><td>${esc(x.LITROS)}</td><td>${fmtMoney(x.VALOR_LITRO)}</td><td>${fmtMoney(x.VALOR_TOTAL)}</td><td>${esc(x.POSTO)}</td><td>${esc(x.MOTORISTA)}</td></tr>`))}</div>`;
  html+=`<div class="doc-section"><h3>6. Ocorrências</h3>${table(['Data','Tipo','Motorista','Descrição','Gravidade','Status','Custo'],(d.ocorrencias||[]).map(x=>`<tr><td>${esc(x.DATA)}</td><td>${esc(x.TIPO)}</td><td>${esc(x.MOTORISTA)}</td><td>${esc(x.DESCRICAO)}</td><td>${esc(x.GRAVIDADE)}</td><td>${esc(x.STATUS)}</td><td>${fmtMoney(x.CUSTO)}</td></tr>`))}</div>`;
  html+=`<div class="doc-section"><h3>7. Fotos, vídeos e anexos registrados</h3><div class="doc-photo-list">${(d.midias||[]).map(x=>{
    const label=esc((x.TIPO||'Arquivo')+' — '+(x.NOME_ARQUIVO||''));
    const id=driveFileId(x.URL);
    if(String(x.MIME_TYPE||'').startsWith('image/')&&id) return `<figure><img class="doc-media-image" src="https://drive.google.com/uc?export=view&id=${esc(id)}" alt="${label}"><figcaption>${link(x.URL,label)}</figcaption></figure>`;
    return `<span>${link(x.URL,label)}</span>`;
  }).join('')||'<span>Nenhuma mídia registrada.</span>'}</div></div>`;
  html+=`<div class="doc-section"><h3>8. Observações gerais</h3><p>${esc(v.OBSERVACOES||'—')}</p></div><div class="doc-footer"><span>Grupo 360 Manutenção · Gestão de Frota</span><span>Emitido em ${new Date().toLocaleDateString('pt-BR')}</span></div><div class="assinaturas-finais"><div>Responsável pela frota<span>________________________________</span></div><div>Conferência<span>________________________________</span></div></div></article>`;
  document.getElementById('fichaVeiculoResultado').innerHTML=html;
}
function imprimirFichaVeiculo(){document.body.classList.add('printing-ficha');window.print();setTimeout(()=>document.body.classList.remove('printing-ficha'),800);}

function renderHistorico() {
  const box=document.getElementById('listaHistorico');if(!box)return;
  const id=document.getElementById('h_veiculo')?.value||'',term=normalizar(document.getElementById('h_busca')?.value||'');
  const list=historico.filter(x=>(!id||String(x.ID_VEICULO)===String(id))&&(!term||normalizar([x.TIPO,x.PLACA,x.TITULO,x.DETALHE,x.RESPONSAVEL].join(' ')).includes(term)));
  if(!list.length){box.innerHTML='<div class="empty-state">Nenhum registro encontrado.</div>';return;}
  box.innerHTML=list.map(x=>`<div class="history-row"><div class="history-date">${esc(x.DATA||'')}</div><div class="history-detail"><strong>${esc(x.TIPO)} · ${esc(x.PLACA)}</strong><span>${esc(x.TITULO||'')} · ${esc(x.DETALHE||'')} ${x.RESPONSAVEL?'· '+esc(x.RESPONSAVEL):''}</span></div></div>`).join('');
}

function val(id){return document.getElementById(id)?.value?.trim()||'';}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function js(v){return String(v||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/[\r\n]/g,' ');}
function normalizar(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
function pill(status){const s=normalizar(status);const cls=s==='ATIVO'||s==='OK'||s==='CONCLUIDA'?'ok':s.includes('MANUTENCAO')||s.includes('PENDENCIA')||s==='AGENDADA'?'warn':s==='INATIVO'||s==='VENDIDO'?'bad':'';return `<span class="status-pill ${cls}">${esc(status)}</span>`;}
function fmtNum(n){if(n===undefined||n===null||n==='')return '—';return Number(n).toLocaleString('pt-BR');}
function fmtMoney(n){if(n===undefined||n===null||n==='')return '—';return Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
function fmtBytes(n){return n<1024*1024?(n/1024).toFixed(0)+' KB':(n/(1024*1024)).toFixed(1)+' MB';}
function dataParaInput(s){if(!s)return '';const m=String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:String(s).slice(0,10);}
function link(url,label){return `<a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`;}
function driveFileId(url){const m=String(url||'').match(/\/d\/([a-zA-Z0-9_-]+)/);return m?m[1]:'';}
function inlineDriveImage(url,label){const id=driveFileId(url);return id?`<span class="doc-signature"><img src="https://drive.google.com/uc?export=view&id=${esc(id)}" alt="${esc(label)}"><small>${esc(label)}</small></span>`:link(url,esc(label));}
function mostrarErro(e){const msg=e&&e.message?e.message:String(e||'Erro desconhecido.');const el=document.getElementById('mensagem');el.className='message error';el.textContent='⚠️ '+msg;window.scrollTo({top:0,behavior:'smooth'});}
function mostrarSucesso(msg){const el=document.getElementById('mensagem');el.className='message success';el.textContent=msg;window.scrollTo({top:0,behavior:'smooth'});}
function esconderMensagem(){const el=document.getElementById('mensagem');el.className='message hidden';el.textContent='';}
