/* Painel do editor. ATENÇÃO: a senha abaixo é só da demonstração e fica visível no código.
   Em produção, o login deve ser feito pelo Supabase Auth. */
const SENHA_DEMO = 'prudente';
const root = document.getElementById('root');
const logado = () => sessionStorage.getItem('admin') === '1';
const $ = s => document.querySelector(s);
const filtro = { q: '', status: 'todas', cat: '' };

function aviso(t, ruim) {
  const el = $('#toast'); el.textContent = t; el.className = 'toast show' + (ruim ? ' bad' : '');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => el.className = 'toast', 2600);
}
const situacao = m => m.status !== 'publicado' ? 'rasc' : (new Date(m.data) > new Date() ? 'agn' : 'pub');
const pillSit = m => { const s = situacao(m); return `<span class="pill ${s}">${{ rasc: 'Rascunho', agn: 'Agendada', pub: 'Publicada' }[s]}</span>`; };
const thumb = (m, cls = 'th') => m.imagem ? `<img class="${cls}" src="${esc(m.imagem)}" alt="" loading="lazy">` : `<div class="ph ${cls}" style="--c:${catBy(m.categoria).cor}"></div>`;
const dataCurta = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/* ---------- login ---------- */
function telaLogin() {
  root.innerHTML = `<div class="loginbg"><form class="login" id="lf">
    <span class="logo"><img src="img/logo-cor.svg" alt="Grande Prudente"></span><p class="s">Painel do editor</p>
    <label for="s">Senha</label><input type="password" id="s" autofocus autocomplete="current-password">
    <button class="btn grad">Entrar</button><p class="err" id="er"></p>
    <p class="hint" style="margin-top:6px">Demonstração: a senha é <b>prudente</b>.</p></form></div>`;
  $('#lf').onsubmit = e => {
    e.preventDefault();
    if ($('#s').value === SENHA_DEMO) { sessionStorage.setItem('admin', '1'); ir('dash'); }
    else { $('#er').textContent = 'Senha incorreta. Tente de novo.'; $('#s').select(); }
  };
}

/* ---------- estrutura ---------- */
function shell(ativo, conteudo) {
  root.innerHTML = `<div class="shell"><aside class="side">
    <a class="logo" href="#" aria-label="Início do painel"><img src="img/logo-branca.svg" alt="Grande Prudente"></a><div class="tit">Painel do editor</div>
    <button data-go="dash" class="${ativo === 'dash' ? 'on' : ''}"><span class="ico">▦</span>Visão geral</button>
    <button data-go="lista" class="${ativo === 'lista' ? 'on' : ''}"><span class="ico">☰</span>Matérias</button>
    <button data-go="novo" class="${ativo === 'editor' ? 'on' : ''}"><span class="ico">＋</span>Nova matéria</button>
    <button data-go="ultimas" class="${ativo === 'ultimas' ? 'on' : ''}"><span class="ico">▶</span>Últimas da cidade</button>
    <button data-go="jornal" class="${ativo === 'jornal' ? 'on' : ''}"><span class="ico">▤</span>Jornal impresso</button>
    <button data-go="anuncios" class="${ativo === 'anuncios' ? 'on' : ''}"><span class="ico">◎</span>Anunciantes</button>
    <button data-go="assinantes" class="${ativo === 'assinantes' ? 'on' : ''}"><span class="ico">✉</span>Assinantes</button>
    <div class="sep"></div>
    <a class="nv" href="index.html" target="_blank" rel="noopener"><span class="ico">↗</span>Ver o portal</a>
    <div class="sp"></div>
    <button id="exp"><span class="ico">⭳</span>Baixar backup</button>
    <label class="nv" style="cursor:pointer;margin:0"><span class="ico">⭱</span>Restaurar backup<input type="file" id="imp" accept=".json" hidden></label>
    <button id="sair"><span class="ico">⎋</span>Sair</button>
  </aside><main class="main">${conteudo}</main></div>`;
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  $('#sair').onclick = () => { sessionStorage.removeItem('admin'); telaLogin(); };
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(Store.load(), null, 1)], { type: 'application/json' }));
    a.download = 'materias-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); aviso('Backup baixado');
  };
  $('#imp').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      try { const d = JSON.parse(t); if (!Array.isArray(d)) throw 0; const ok = d.map(materiaSegura).filter(Boolean); if (!ok.length) throw 0; const ign = d.length - ok.length; if (confirm(`Substituir as matérias atuais por ${ok.length} do backup?` + (ign ? `
(${ign} registro(s) inválido(s) serão ignorados.)` : ''))) { Store.save(ok); ir('lista'); aviso('Backup restaurado'); } }
      catch { aviso('Arquivo inválido', true); }
    });
  };
}
function ir(v, id) {
  if (v === 'dash') telaDash(); else if (v === 'lista') telaLista(); else if (v === 'novo') telaEditor(); else if (v === 'jornal') telaJornal(); else if (v === 'ultimas') telaUltimas(); else if (v === 'assinantes') telaAssinantes(); else if (v === 'nova-ultima') telaUltima(); else if (v === 'ultima') telaUltima(id); else if (v === 'anuncios') telaAnuncios(); else if (v === 'editor') telaEditor(id);
  window.scrollTo(0, 0);
}

/* ---------- visão geral ---------- */
function telaDash() {
  const l = Store.load(), agora = new Date();
  const pub = l.filter(m => situacao(m) === 'pub'), rasc = l.filter(m => situacao(m) === 'rasc'), agn = l.filter(m => situacao(m) === 'agn');
  const views = l.reduce((s, m) => s + (m.views || 0), 0);
  const porCat = CATS.map(c => ({ c, n: pub.filter(m => m.categoria === c.slug).length }));
  const max = Math.max(1, ...porCat.map(x => x.n));
  const rec = [...l].sort((a, b) => new Date(b.data) - new Date(a.data)).slice(0, 5);
  const top = [...pub].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  const hr = agora.getHours();
  const mini = (m, dir) => `<div class="mini">${thumb(m, '')}<div><a href="#" data-e="${m.id}">${esc(m.titulo)}</a><span class="meta">${esc(catBy(m.categoria).nome)}${dir ? ' · ' + dataCurta(m.data) : ''}</span></div><span class="v">${dir ? pillSit(m) : (m.views || 0) + ' leituras'}</span></div>`;
  shell('dash', `
    <div class="head"><div><h1>${hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'}! 👋</h1><p>Resumo do portal hoje, ${agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.</p></div>
      <div class="acts"><button class="btn ghost" data-go="jornal">▤ Gerar jornal do dia</button><button class="btn grad" data-go="novo">+ Nova matéria</button></div></div>
    <div class="stats">
      <div class="stat" style="--c:#007F4B"><small>No ar</small><b>${pub.length}</b></div>
      <div class="stat" style="--c:#f2b705"><small>Rascunhos</small><b>${rasc.length}</b></div>
      <div class="stat" style="--c:#1d4ed8"><small>Agendadas</small><b>${agn.length}</b></div>
      <div class="stat" style="--c:#c2410c"><small>Leituras</small><b>${views.toLocaleString('pt-BR')}</b></div>
    </div>
    <div class="dash"><div class="col" style="display:grid;gap:22px">
      <div class="card2"><h2>Últimas matérias</h2>${rec.map(m => mini(m, true)).join('') || '<p class="empty2">Nenhuma matéria ainda.</p>'}
        <button class="btn ghost sm" data-go="lista" style="margin-top:12px">Ver todas →</button></div>
    </div><div style="display:grid;gap:22px;align-content:start">
      <div class="card2"><h2>Mais lidas</h2>${top.map(m => mini(m, false)).join('') || '<p class="empty2">Sem dados.</p>'}</div>
      <div class="card2 bars"><h2>Matérias no ar por editoria</h2>${porCat.map(({ c, n }) => `<div class="br" style="--c:${c.cor}"><span>${c.nome}</span><div class="tr"><i style="width:${n / max * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>
      <div class="card2"><h2>Últimas de Presidente Prudente</h2>
        <p class="hint" style="margin:0 0 12px"><b>${Ultimas.publicadas().length}</b> post(s) no ar, entre vídeos, fotos e textos curtos. Poste em poucos toques, até do celular.</p>
        <div class="acts"><button class="btn grad" data-go="nova-ultima">+ Novo post</button><button class="btn ghost" data-go="ultimas">Ver todos</button></div></div>
      <div class="card2"><h2>Dados de teste</h2>
        <p class="hint" style="margin:0 0 12px">${Store.emTeste() ? 'Você está vendo <b>matérias reais copiadas do portal atual</b>, só para testar o layout e o jornal. Nada disso é publicado.' : 'Carrega as matérias reais do portal atual (texto, fotos e editorias) só para ver como o portal e o jornal ficam com dados de verdade. Suas matérias de agora ficam guardadas e voltam quando você quiser.'}</p>
        ${Store.emTeste() ? '<button class="btn ghost" id="t-volta">Voltar às matérias de antes</button>' : '<button class="btn grad" id="t-real">Carregar matérias reais para teste</button>'}</div>
    </div></div>`);
  const carregaReais = () => new Promise((ok, falha) => {
    if (window.DADOS_REAIS) return ok(window.DADOS_REAIS);
    const s = document.createElement('script'); s.src = 'js/dados-reais.js';
    s.onload = () => ok(window.DADOS_REAIS); s.onerror = falha; document.head.appendChild(s);
  });
  if ($('#t-real')) $('#t-real').onclick = async () => {
    try { const l = await carregaReais(); Store.usarDeTeste(l); aviso(l.length + ' matérias reais carregadas para teste ✓'); telaDash(); }
    catch { aviso('Não achei js/dados-reais.js. Rode a ferramenta de importação.', true); }
  };
  if ($('#t-volta')) $('#t-volta').onclick = () => { Store.voltarDoTeste(); aviso('Matérias de antes restauradas'); telaDash(); };
  document.querySelectorAll('[data-e]').forEach(a => a.onclick = e => { e.preventDefault(); ir('editor', +a.dataset.e); });
}

/* ---------- lista ---------- */
function telaLista() {
  const todas = Store.load().sort((a, b) => new Date(b.data) - new Date(a.data));
  const cnt = s => s === 'todas' ? todas.length : todas.filter(m => situacao(m) === s).length;
  shell('lista', `
    <div class="head"><div><h1>Matérias</h1><p>Edite, publique ou exclua o que está no portal.</p></div>
      <div class="acts"><button class="btn grad" data-go="novo">+ Nova matéria</button></div></div>
    <div class="filters">
      <input id="f" type="search" placeholder="Buscar pelo título…" value="${esc(filtro.q)}" aria-label="Buscar matéria">
      <select id="fc" aria-label="Editoria"><option value="">Todas as editorias</option>${CATS.map(c => `<option value="${c.slug}" ${filtro.cat === c.slug ? 'selected' : ''}>${c.nome}</option>`).join('')}</select>
      <div class="chips">${[['todas', 'Todas'], ['pub', 'No ar'], ['rasc', 'Rascunhos'], ['agn', 'Agendadas']].map(([k, t]) => `<button class="chip ${filtro.status === k ? 'on' : ''}" data-s="${k}">${t} · ${cnt(k)}</button>`).join('')}</div>
    </div>
    <div class="card2 list" id="lst"></div>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  const draw = () => {
    const l = todas.filter(m => (filtro.status === 'todas' || situacao(m) === filtro.status) && (!filtro.cat || m.categoria === filtro.cat) && m.titulo.toLowerCase().includes(filtro.q.toLowerCase()));
    $('#lst').innerHTML = l.map(m => `<div class="it">${thumb(m)}
      <div><button class="tt" data-e="${m.id}">${esc(m.titulo)}</button>
        <div class="info">${pillSit(m)}<span class="tint" style="--c:${catBy(m.categoria).cor}"><span class="tag" style="--c:${catBy(m.categoria).cor}">${esc(catBy(m.categoria).nome)}</span></span>${m.destaque ? '<span class="pill star">★ manchete</span>' : ''}<span>${dataCurta(m.data)}</span><span>${m.views || 0} leituras</span></div></div>
      <div class="ac"><button class="btn ghost sm" data-e="${m.id}">Editar</button><button class="btn danger sm" data-d="${m.id}">Excluir</button></div></div>`).join('')
      || '<p class="empty2">Nenhuma matéria encontrada com esses filtros.</p>';
    document.querySelectorAll('#lst [data-e]').forEach(b => b.onclick = () => ir('editor', +b.dataset.e));
    document.querySelectorAll('#lst [data-d]').forEach(b => b.onclick = () => { const m = Store.get(+b.dataset.d); if (confirm(`Excluir “${m.titulo}”?\nEssa ação não pode ser desfeita.`)) { Store.remove(m.id); telaLista(); aviso('Matéria excluída'); } });
  };
  draw();
  $('#f').oninput = e => { filtro.q = e.target.value; draw(); };
  $('#fc').onchange = e => { filtro.cat = e.target.value; draw(); };
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { filtro.status = b.dataset.s; telaLista(); });
}

/* ---------- editor ---------- */
const localIso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

function telaEditor(id) {
  const novo = !id;
  const m = id ? Store.get(id) : { id: Store.nextId(), titulo: '', subtitulo: '', categoria: 'local', autor: 'Redação', imagem: '', corpo: '', data: new Date().toISOString(), status: 'rascunho', destaque: false, views: 0 };
  let status = m.status, imagem = m.imagem;
  shell('editor', `
    <div class="head"><div><h1>${novo ? 'Nova matéria' : 'Editar matéria'}</h1><p>${novo ? 'Escreva e publique quando estiver pronta.' : `Última data: ${dataCurta(m.data)} · ${m.views || 0} leituras`}</p></div>
      <div class="acts"><button class="btn ghost" id="vol">← Voltar</button></div></div>
    <div class="ed"><div class="col">
      <div class="card2">
        <label for="t">Título <span class="cnt" id="ct"></span></label><input type="text" id="t" value="${esc(m.titulo)}" maxlength="140" placeholder="Um título claro e direto">
        <label for="st">Subtítulo (linha fina) <span class="cnt" id="cs"></span></label><input type="text" id="st" value="${esc(m.subtitulo)}" maxlength="220" placeholder="Uma frase que complementa o título">
      </div>
      <div class="card2"><label style="margin-top:0">Texto da matéria</label>
        <div class="tb"><button data-cmd="bold" title="Negrito"><b>N</b></button><button data-cmd="italic" title="Itálico"><i>I</i></button><span class="sp2"></span><button data-blk="H2">Intertítulo</button><button data-blk="P">Parágrafo</button><button data-blk="BLOCKQUOTE">Citação</button><span class="sp2"></span><button data-cmd="insertUnorderedList">• Lista</button><button id="lk">🔗 Link</button><button data-cmd="removeFormat">Limpar</button></div>
        <div id="corpo" contenteditable="true">${limpaHtml(m.corpo)}</div>
        <p class="hint">Dica: cole o texto do Word ou do e-mail e use os botões para formatar. <span id="pal"></span></p></div>
      <div class="card2"><h2>🎬 Vídeo da matéria</h2><div id="mv"></div></div>
      <div class="card2"><h2>📷 Galeria de fotos</h2><div id="mf"></div></div>
    </div><div class="col sticky2">
      <div class="card2"><h2>Publicação</h2>
        <div class="seg"><button data-st="rascunho" class="${status !== 'publicado' ? 'on' : ''}">Rascunho</button><button data-st="publicado" class="${status === 'publicado' ? 'on' : ''}">Publicada</button></div>
        <label for="d">Data e hora</label><input type="datetime-local" id="d" value="${localIso(m.data)}"><p class="hint">Escolha uma data futura para agendar.</p>
        <label class="sw" style="margin-top:16px!important"><input type="checkbox" id="dest" ${m.destaque ? 'checked' : ''}><i></i><span>Manchete da página inicial</span></label>
        <div class="save"><button class="btn grad" id="salvar">${novo ? 'Salvar matéria' : 'Salvar alterações'}</button><button class="btn ghost" id="prev">Pré-visualizar</button>${novo ? '' : '<button class="btn danger" id="del">Excluir matéria</button>'}</div></div>
      <div class="card2"><h2>Classificação</h2>
        <label for="c">Editoria</label><select id="c">${CATS.map(c => `<option value="${c.slug}" ${c.slug === m.categoria ? 'selected' : ''}>${c.nome}</option>`).join('')}</select>
        <label for="a">Autor</label><input type="text" id="a" value="${esc(m.autor)}"></div>
      <div class="card2"><h2>Imagem de capa</h2>
        <label class="drop" id="dz"><div id="dzc">${imagem ? `<img src="${esc(imagem)}" alt="">` : ''}<b>${imagem ? 'Trocar imagem' : 'Clique para enviar uma foto'}</b><div class="hint">JPG ou PNG. Ela é reduzida automaticamente.</div></div><input type="file" id="up" accept="image/*" hidden></label>
        <label for="img">…ou cole o endereço (URL)</label><input type="text" id="img" placeholder="https://" value="${imagem.startsWith('data:') ? '' : esc(imagem)}">
        ${imagem ? '<button class="btn ghost sm" id="rmimg" style="margin-top:10px">Remover imagem</button>' : ''}</div>
    </div></div>`);
  const pintaCapa = () => { $('#dzc').innerHTML = `${imagem ? `<img src="${esc(imagem)}" alt="">` : ''}<b>${imagem ? 'Trocar imagem' : 'Clique para enviar uma foto'}</b><div class="hint">JPG ou PNG. Ela é reduzida automaticamente.</div>`; };
  const conta = () => {
    $('#ct').textContent = `${$('#t').value.length}/140`; $('#cs').textContent = `${$('#st').value.length}/220`;
    const n = $('#corpo').innerText.trim().split(/\s+/).filter(Boolean).length; $('#pal').textContent = `${n} palavras · ~${Math.max(1, Math.round(n / 200))} min de leitura`;
  };
  conta(); ['#t', '#st', '#corpo'].forEach(s => $(s).addEventListener('input', conta));
  $('#vol').onclick = () => ir('lista');
  const midia = { video: m.video || null, fotos: [...(m.fotos || [])] };
  MidiaUI.video($('#mv'), midia); MidiaUI.fotos($('#mf'), midia);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  document.querySelectorAll('[data-cmd]').forEach(b => b.onmousedown = e => { e.preventDefault(); document.execCommand(b.dataset.cmd); });
  document.querySelectorAll('[data-blk]').forEach(b => b.onmousedown = e => { e.preventDefault(); document.execCommand('formatBlock', false, b.dataset.blk); });
  $('#lk').onmousedown = e => { e.preventDefault(); const u = prompt('Endereço do link (https://…)'); if (u && /^https?:\/\//i.test(u)) document.execCommand('createLink', false, u); };
  document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { status = b.dataset.st; document.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#img').oninput = () => { imagem = $('#img').value.trim(); pintaCapa(); };
  if ($('#rmimg')) $('#rmimg').onclick = () => { imagem = ''; $('#img').value = ''; pintaCapa(); $('#rmimg').remove(); };
  $('#up').onchange = e => {  // reduz a imagem para caber no armazenamento do navegador
    const f = e.target.files[0]; if (!f) return;
    const im = new Image(); im.onload = () => {
      const k = Math.min(1, 1400 / im.width), cv = document.createElement('canvas');
      cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      imagem = cv.toDataURL('image/jpeg', .82); $('#img').value = ''; pintaCapa();
    }; im.src = URL.createObjectURL(f);
  };
  const salvar = () => {
    const titulo = $('#t').value.trim();
    if (!titulo) { aviso('Informe o título da matéria', true); $('#t').focus(); return false; }
    const corpo = limpaHtml($('#corpo').innerHTML);
    if (status === 'publicado' && corpo.replace(/<[^>]+>/g, '').trim().length < 20) { aviso('Escreva o texto antes de publicar', true); $('#corpo').focus(); return false; }
    const dest = $('#dest').checked;
    try {
      if (dest) Store.save(Store.load().map(x => ({ ...x, destaque: false })));  // só uma manchete por vez
      Store.upsert({ ...m, titulo, subtitulo: $('#st').value.trim(), categoria: $('#c').value, autor: $('#a').value.trim() || 'Redação', imagem, corpo, data: new Date($('#d').value || Date.now()).toISOString(), status, destaque: dest, video: midia.video, fotos: midia.fotos });
    } catch { aviso('Armazenamento cheio: use uma imagem menor ou cole a URL', true); return false; }
    return true;
  };
  $('#salvar').onclick = () => { if (salvar()) { filtro.status = 'todas'; filtro.cat = ''; filtro.q = ''; aviso(status === 'publicado' ? 'Matéria publicada ✓' : 'Rascunho salvo ✓'); ir('lista'); } };
  $('#prev').onclick = () => { if (salvar()) { window.open(`index.html?preview=1#/noticia/${m.id}`, '_blank'); aviso('Salvo. Pré-visualização aberta'); } };
  if ($('#del')) $('#del').onclick = () => { if (confirm(`Excluir “${m.titulo}”?\nEssa ação não pode ser desfeita.`)) { Store.remove(m.id); aviso('Matéria excluída'); ir('lista'); } };
  document.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's' && $('#salvar')) { e.preventDefault(); $('#salvar').click(); } };
}


/* ---------- jornal impresso ---------- */
const diaLocal = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const jornal = { data: diaLocal(new Date()), sel: null, capa: null, edicao: +(localStorage.getItem('portal.jornal.edicao') || 1) };

function telaJornal() {
  const todo = () => jornal.data === 'todas';   // "todo o acervo": usado para testar o jornal com muitas matérias
  const doDia = () => Store.load().filter(m => situacao(m) === 'pub' && (todo() || diaLocal(m.data) === jornal.data)).sort((a, b) => new Date(b.data) - new Date(a.data));
  const pesoM = m => (m.destaque ? 1e9 : 0) + (m.views || 0);
  shell('jornal', `
    <div class="head"><div><h1>Jornal impresso</h1><p>Pegue as matérias do dia e o sistema diagrama um jornal em A4, com manchete, chamadas, páginas por editoria e publicidade. Matérias maiores ou menores se encaixam sozinhas.</p></div>
      <div class="acts"><a class="btn ghost" href="jornal.html?teste=1" target="_blank" title="Abre um jornal com as matérias reais copiadas do portal atual, só para teste">Ver edição de teste (dados reais)</a></div></div>
    <div class="card2" style="margin-bottom:22px"><h2>PDF da edição de teste (matérias reais do portal atual)</h2>
      <p class="hint" style="margin:0 0 12px">31 páginas A4 já prontas, geradas com 104 matérias reais do portal atual. Serve para ver, imprimir ou mostrar a clientes.</p>
      <div class="acts"><a class="btn grad" href="downloads/jornal-tela-toda-v3.pdf" download="Jornal Grande Prudente - edicao de teste.pdf">⭳ Baixar PDF (10 MB)</a></div></div>
    <div class="card2" style="margin-bottom:22px"><div class="jbar">
      <div><label for="jd">Dia da edição</label><input type="date" id="jd" value="${todo() ? '' : jornal.data}"></div>
      <div><label for="je">Nº da edição</label><input type="number" id="je" min="1" value="${jornal.edicao}" style="width:110px"></div>
      <div class="jq"><button class="btn ghost" id="jh">Hoje</button><button class="btn ghost" id="jo">Ontem</button><button class="btn ghost" id="jt" title="Todas as matérias publicadas, de qualquer dia (para testes)">Todo o acervo</button><button class="btn grad" id="jp">Pegar as matérias do dia</button></div>
    </div></div>
    <div class="card2 list" id="jl"></div>
    <div class="jfoot card2"><div id="jr"></div><button class="btn grad" id="jg">Gerar jornal</button></div>`);

  const lista = () => {
    const l = doDia();
    if (!jornal.sel) jornal.sel = new Set(l.map(m => m.id));
    jornal.sel = new Set([...jornal.sel].filter(id => l.some(m => m.id === id)));
    if (!jornal.capa || !l.some(m => m.id === jornal.capa)) jornal.capa = ([...l].filter(m => jornal.sel.has(m.id)).sort((a, b) => pesoM(b) - pesoM(a))[0] || {}).id || null;
    $('#jl').innerHTML = l.length ? l.map(m => `<div class="it jit">
      <label class="ck"><input type="checkbox" data-s="${m.id}" ${jornal.sel.has(m.id) ? 'checked' : ''}><i></i></label>${thumb(m)}
      <div><span class="tt" style="cursor:default">${esc(m.titulo)}</span><div class="info"><span class="tag" style="--c:${catBy(m.categoria).cor}">${esc(catBy(m.categoria).nome)}</span><span>${dataCurta(m.data)}</span><span>${m.views || 0} leituras</span></div></div>
      <label class="capa ${jornal.capa === m.id ? 'on' : ''}"><input type="radio" name="capa" value="${m.id}" ${jornal.capa === m.id ? 'checked' : ''} ${jornal.sel.has(m.id) ? '' : 'disabled'}><span>Manchete da capa</span></label></div>`).join('')
      : '<p class="empty2">Nenhuma matéria publicada neste dia. Escolha outra data ou publique matérias no painel.</p>';
    const n = jornal.sel.size;
    $('#jr').innerHTML = n ? `<b>${n}</b> matéria(s) selecionada(s) · cerca de ${Math.max(3, Math.ceil(n / 3.5) + 2)} páginas` : 'Selecione ao menos uma matéria.';
    $('#jg').disabled = !n;
    document.querySelectorAll('#jl [data-s]').forEach(c => c.onchange = () => { c.checked ? jornal.sel.add(+c.dataset.s) : jornal.sel.delete(+c.dataset.s); if (!jornal.sel.has(jornal.capa)) jornal.capa = null; lista(); });
    document.querySelectorAll('#jl [name=capa]').forEach(r => r.onchange = () => { jornal.capa = +r.value; lista(); });
  };
  lista();
  const novoDia = d => { jornal.data = d; jornal.sel = null; jornal.capa = null; telaJornal(); };
  $('#jd').onchange = e => e.target.value && novoDia(e.target.value);
  $('#jh').onclick = () => novoDia(diaLocal(new Date()));
  $('#jo').onclick = () => novoDia(diaLocal(Date.now() - 864e5));
  $('#jt').onclick = () => novoDia('todas');
  $('#jp').onclick = () => { jornal.sel = null; jornal.capa = null; lista(); aviso('Matérias do dia carregadas'); };
  $('#je').onchange = e => { jornal.edicao = Math.max(1, +e.target.value || 1); localStorage.setItem('portal.jornal.edicao', jornal.edicao); };
  $('#jg').onclick = () => {
    const ids = doDia().map(m => m.id).filter(id => jornal.sel.has(id));
    if (!ids.length) return;
    localStorage.setItem('portal.jornal', JSON.stringify({ data: todo() ? diaLocal(new Date()) : jornal.data, ids, capa: jornal.capa, edicao: jornal.edicao }));
    localStorage.setItem('portal.jornal.edicao', jornal.edicao);
    window.open('jornal.html', '_blank');
    aviso('Jornal gerado. Aberto em nova aba');
  };
}

logado() ? ir('dash') : telaLogin();
