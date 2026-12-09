/* Painel: envio de vídeo e fotos (usado nas matérias e nas Últimas de Presidente Prudente)
   e as telas da seção "Últimas da cidade". */

const MB = n => n < 1e6 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(n > 1e7 ? 0 : 1) + ' MB';

const MidiaUI = {
  /* ----- vídeo: enviar arquivo do celular/computador OU colar link (YouTube, Vimeo, MP4) ----- */
  video(host, est, { capa = false } = {}) {
    const pinta = () => {
      const v = est.video;
      host.innerHTML = `
        ${v ? `<div class="mu-prev"><div class="mu-pl">${Video.html(v)}</div>
          <div class="mu-meta"><b>${Video.rotulo(v)}</b>${v.nome ? `<span>${esc(v.nome)}${v.tam ? ' · ' + MB(v.tam) : ''}</span>` : v.tipo === 'url' ? `<span>${esc(v.ref.slice(0, 60))}</span>` : ''}
          <button class="btn danger sm" data-mv="rm">Remover vídeo</button></div></div>` : ''}
        <div class="mu-opts">
          <label class="drop mu-file"><b>${v ? 'Trocar o vídeo' : '🎬 Enviar vídeo'}</b><div class="hint">Do celular ou do computador (MP4, MOV, WebM)</div><input type="file" accept="video/*" data-mv="file" hidden></label>
          <div class="mu-link"><label>…ou cole o link (YouTube, Vimeo ou arquivo MP4)</label>
            <div class="mu-row"><input type="text" placeholder="https://www.youtube.com/watch?v=…" data-mv="url"><button class="btn ghost sm" data-mv="usar">Usar link</button></div></div>
        </div><div class="mu-st hint" aria-live="polite"></div>`;
      Midia.hidrata(host);
      const st = t => host.querySelector('.mu-st').textContent = t || '';
      const limpaVideo = async () => {
        if (est.video && est.video.tipo === 'arquivo') await Midia.remover(est.video.ref);
        if (est.capaAuto && est.capa) { await Midia.remover(est.capa); est.capa = ''; est.capaAuto = false; }
        est.video = null;
      };
      host.querySelector('[data-mv=rm]')?.addEventListener('click', async () => { await limpaVideo(); pinta(); est.mudou?.(); });
      host.querySelector('[data-mv=usar]').onclick = async () => {
        const v = Video.ler(host.querySelector('[data-mv=url]').value);
        if (!v) { st('Cole um endereço que comece com https://'); return; }
        await limpaVideo(); est.video = v;
        if (capa && !est.capa) { est.capaAuto = false; }   // YouTube já tem capa automática; os demais usam placeholder
        pinta(); est.mudou?.(); aviso('Link do vídeo adicionado ✓');
      };
      host.querySelector('[data-mv=file]').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name)) { st('Esse arquivo não parece ser um vídeo.'); return; }
        st(`Preparando “${f.name}” (${MB(f.size)})…`);
        try {
          await limpaVideo();
          const ref = await Midia.salvar(f);
          est.video = { tipo: 'arquivo', ref, nome: f.name, tam: f.size, mime: f.type };
          if (capa && !est.capa) {
            const b = await Midia.capaDoVideo(f);
            if (b) { est.capa = await Midia.salvar(b); est.capaAuto = true; }
          }
          pinta(); est.mudou?.(); aviso('Vídeo pronto ✓');
        } catch { st('Não foi possível guardar o vídeo (armazenamento do navegador cheio?).'); }
      };
    };
    pinta();
  },

  /* ----- fotos: várias de uma vez, com ordem e remoção ----- */
  fotos(host, est, { max = 30 } = {}) {
    const pinta = () => {
      const f = est.fotos;
      host.innerHTML = `${f.length ? `<div class="mu-fotos">${f.map((r, i) => `<div class="mu-f"><div class="mu-t" data-m="${esc(r)}"></div>
          <div class="mu-b"><button data-i="${i}" data-a="e" title="Mover para trás" ${i === 0 ? 'disabled' : ''}>←</button><button data-i="${i}" data-a="d" title="Mover para frente" ${i === f.length - 1 ? 'disabled' : ''}>→</button><button data-i="${i}" data-a="x" title="Remover foto">✕</button></div>
          ${i === 0 ? '<span class="mu-1">1ª</span>' : ''}</div>`).join('')}</div>` : ''}
        <label class="drop mu-file"><b>📷 ${f.length ? 'Adicionar mais fotos' : 'Enviar fotos'}</b><div class="hint">Pode escolher várias de uma vez. Elas são reduzidas automaticamente. ${f.length}/${max}</div><input type="file" accept="image/*" multiple hidden data-mf></label>
        <div class="mu-st hint" aria-live="polite"></div>`;
      Midia.hidrata(host);
      const st = t => host.querySelector('.mu-st').textContent = t || '';
      host.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
        const i = +b.dataset.i, a = b.dataset.a;
        if (a === 'x') { await Midia.remover(f[i]); f.splice(i, 1); }
        else { const j = a === 'e' ? i - 1 : i + 1; [f[i], f[j]] = [f[j], f[i]]; }
        pinta(); est.mudou?.();
      });
      host.querySelector('[data-mf]').onchange = async e => {
        const files = [...e.target.files]; let ok = 0, ruim = 0;
        for (const file of files) {
          if (f.length >= max) { st(`Limite de ${max} fotos.`); break; }
          st(`Preparando foto ${ok + ruim + 1} de ${files.length}…`);
          try { f.push(await Midia.salvar(await Midia.reduzirImagem(file))); ok++; } catch { ruim++; }
        }
        pinta(); est.mudou?.();
        if (ruim) host.querySelector('.mu-st').textContent = `${ruim} arquivo(s) não puderam ser lidos (formato não suportado, como HEIC).`;
        else if (ok) aviso(ok + ' foto(s) adicionada(s) ✓');
      };
    };
    pinta();
  },
};

/* ---------- Últimas da cidade: lista ---------- */
const fUlt = { q: '', tipo: 'todos', st: 'todas' };
const thumbU = u => { const c = Ultimas.capa(u); return c ? `<div class="th umth" data-m="${esc(c)}"></div>` : `<div class="th umth sem">${Ultimas.tipo(u) === 'texto' ? '✎' : '▶'}</div>`; };
const pillTipo = u => { const t = Ultimas.tipo(u); return `<span class="pill t-${t}">${{ video: '▶ Vídeo', fotos: '📷 ' + (u.fotos || []).length + ' fotos', texto: '✎ Texto' }[t]}</span>`; };

function telaUltimas() {
  const todas = Ultimas.load().sort((a, b) => new Date(b.data) - new Date(a.data));
  const no = todas.filter(u => situacao(u) === 'pub');
  const cnt = k => k === 'todas' ? todas.length : todas.filter(u => situacao(u) === k).length;
  shell('ultimas', `
    <div class="head"><div><h1>Últimas de Presidente Prudente</h1><p>Vídeos, fotos e flashes rápidos da cidade. Publique em poucos toques, até do celular.</p></div>
      <div class="acts"><a class="btn ghost" href="index.html#/ultimas" target="_blank" rel="noopener">Ver no portal ↗</a><button class="btn grad" data-go="nova-ultima">+ Novo post</button></div></div>
    <div class="stats">
      <div class="stat" style="--c:#007F4B"><small>No ar</small><b>${no.length}</b></div>
      <div class="stat" style="--c:#1d4ed8"><small>Vídeos</small><b>${no.filter(u => Ultimas.tipo(u) === 'video').length}</b></div>
      <div class="stat" style="--c:#db2777"><small>Com fotos</small><b>${no.filter(u => Ultimas.tipo(u) === 'fotos').length}</b></div>
      <div class="stat" style="--c:#c2410c"><small>Visualizações</small><b>${todas.reduce((s, u) => s + (u.views || 0), 0).toLocaleString('pt-BR')}</b></div>
    </div>
    <div class="filters"><input id="uf" type="search" placeholder="Buscar pelo título ou local…" value="${esc(fUlt.q)}" aria-label="Buscar post">
      <div class="chips">${[['todos', 'Tudo'], ['video', '▶ Vídeos'], ['fotos', '📷 Fotos'], ['texto', '✎ Texto']].map(([k, t]) => `<button class="chip ${fUlt.tipo === k ? 'on' : ''}" data-ut="${k}">${t}</button>`).join('')}</div>
      <div class="chips">${[['todas', 'Todas'], ['pub', 'No ar'], ['rasc', 'Rascunhos'], ['agn', 'Agendadas']].map(([k, t]) => `<button class="chip ${fUlt.st === k ? 'on' : ''}" data-us="${k}">${t} · ${cnt(k)}</button>`).join('')}</div></div>
    <div class="card2 list" id="ulst"></div>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  const draw = () => {
    const l = todas.filter(u => (fUlt.tipo === 'todos' || Ultimas.tipo(u) === fUlt.tipo) && (fUlt.st === 'todas' || situacao(u) === fUlt.st)
      && (u.titulo + ' ' + (u.local || '')).toLowerCase().includes(fUlt.q.toLowerCase()));
    $('#ulst').innerHTML = l.map(u => `<div class="it">${thumbU(u)}
      <div><button class="tt" data-e="${u.id}">${esc(u.titulo)}</button>
        <div class="info">${pillSit(u)}${pillTipo(u)}${u.local ? `<span>📍 ${esc(u.local)}</span>` : ''}<span>${dataCurta(u.data)}</span><span>${u.views || 0} visualizações</span>${u.demo ? '<span class="pill">exemplo</span>' : ''}</div></div>
      <div class="ac"><button class="btn ghost sm" data-e="${u.id}">Editar</button><button class="btn danger sm" data-d="${u.id}">Excluir</button></div></div>`).join('')
      || '<p class="empty2">Nenhum post com esses filtros.</p>';
    Midia.hidrata($('#ulst'));
    document.querySelectorAll('#ulst [data-e]').forEach(b => b.onclick = () => ir('ultima', +b.dataset.e));
    document.querySelectorAll('#ulst [data-d]').forEach(b => b.onclick = async () => { const u = Ultimas.get(+b.dataset.d); if (confirm(`Excluir “${u.titulo}”?\nO vídeo e as fotos enviados também serão apagados.`)) { await Ultimas.remover(u.id); telaUltimas(); aviso('Post excluído'); } });
  };
  draw();
  $('#uf').oninput = e => { fUlt.q = e.target.value; draw(); };
  document.querySelectorAll('[data-ut]').forEach(b => b.onclick = () => { fUlt.tipo = b.dataset.ut; telaUltimas(); });
  document.querySelectorAll('[data-us]').forEach(b => b.onclick = () => { fUlt.st = b.dataset.us; telaUltimas(); });
}

/* ---------- Últimas da cidade: novo post / editar ---------- */
function telaUltima(id) {
  const novo = !id;
  const u = id ? Ultimas.get(id) : { id: Ultimas.nextId(), titulo: '', texto: '', local: '', data: new Date().toISOString(), status: 'publicado', video: null, fotos: [], capa: '', views: 0 };
  let status = u.status;
  const est = { video: u.video || null, fotos: [...(u.fotos || [])], capa: u.capa || '', capaAuto: !!u.capaAuto };
  shell('ultimas', `
    <div class="head"><div><h1>${novo ? 'Novo post' : 'Editar post'}</h1><p>${novo ? 'Título, um vídeo ou fotos, e publicar. Só isso.' : `Postado em ${dataCurta(u.data)} · ${u.views || 0} visualizações`}</p></div>
      <div class="acts"><button class="btn ghost" id="vol">← Voltar</button></div></div>
    <div class="ed"><div class="col">
      <div class="card2"><label for="ut">O que está acontecendo? <span class="cnt" id="uct"></span></label><input type="text" id="ut" maxlength="110" value="${esc(u.titulo)}" placeholder="Ex.: Chuva forte alaga cruzamento na zona norte">
        <label for="ux">Texto curto (opcional) <span class="cnt" id="ucx"></span></label><textarea id="ux" maxlength="500" rows="3" placeholder="Uma ou duas frases com o que aconteceu">${esc(u.texto)}</textarea>
        <label for="ul">Local / bairro (opcional)</label><input type="text" id="ul" maxlength="60" value="${esc(u.local)}" placeholder="Ex.: Parque do Povo"></div>
      <div class="card2"><h2>🎬 Vídeo</h2><div id="umv"></div></div>
      <div class="card2"><h2>📷 Fotos</h2><div id="umf"></div></div>
    </div><div class="col sticky2">
      <div class="card2"><h2>Publicação</h2>
        <div class="seg"><button data-st="rascunho" class="${status !== 'publicado' ? 'on' : ''}">Rascunho</button><button data-st="publicado" class="${status === 'publicado' ? 'on' : ''}">No ar</button></div>
        <label for="ud">Data e hora</label><input type="datetime-local" id="ud" value="${localIso(u.data)}"><p class="hint">Data futura agenda o post.</p>
        <div class="save"><button class="btn grad" id="usalvar">${novo ? 'Publicar agora' : 'Salvar alterações'}</button>${novo ? '' : '<button class="btn danger" id="udel">Excluir post</button>'}</div></div>
      <div class="card2"><h2>Como vai aparecer</h2><div id="upv"></div></div>
    </div></div>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  $('#vol').onclick = () => ir('ultimas');
  const pv = () => {
    const x = { ...u, titulo: $('#ut').value.trim() || 'Título do post', texto: $('#ux').value.trim(), local: $('#ul').value.trim(), video: est.video, fotos: est.fotos, capa: est.capa, data: new Date().toISOString() };
    $('#upv').innerHTML = `<div class="upv-box">${ucardAdmin(x)}</div>`; Midia.hidrata($('#upv'));
    $('#uct').textContent = $('#ut').value.length + '/110'; $('#ucx').textContent = $('#ux').value.length + '/500';
  };
  est.mudou = pv;
  MidiaUI.video($('#umv'), est, { capa: true }); MidiaUI.fotos($('#umf'), est);
  ['#ut', '#ux', '#ul'].forEach(s => $(s).addEventListener('input', pv)); pv();
  document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { status = b.dataset.st; document.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b)); });
  const salvar = () => {
    const titulo = $('#ut').value.trim();
    if (!titulo) { aviso('Escreva o título do post', true); $('#ut').focus(); return false; }
    if (status === 'publicado' && !est.video && !est.fotos.length && !$('#ux').value.trim()) { aviso('Adicione um vídeo, fotos ou um texto curto', true); return false; }
    try { Ultimas.upsert({ ...u, titulo, texto: $('#ux').value.trim(), local: $('#ul').value.trim(), data: new Date($('#ud').value || Date.now()).toISOString(), status, video: est.video, fotos: est.fotos, capa: est.capa, capaAuto: est.capaAuto, demo: false }); }
    catch { aviso('Armazenamento cheio. Use link de vídeo ou menos fotos.', true); return false; }
    return true;
  };
  $('#usalvar').onclick = () => { if (salvar()) { fUlt.st = 'todas'; fUlt.tipo = 'todos'; fUlt.q = ''; aviso(status === 'publicado' ? 'Post publicado ✓' : 'Rascunho salvo ✓'); ir('ultimas'); } };
  if ($('#udel')) $('#udel').onclick = async () => { if (confirm(`Excluir “${u.titulo}”?\nO vídeo e as fotos enviados também serão apagados.`)) { await Ultimas.remover(u.id); aviso('Post excluído'); ir('ultimas'); } };
  document.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); $('#usalvar').click(); } };
}

/* miniatura do jeito que o leitor vê (cartão vertical) */
function ucardAdmin(u) {
  const t = Ultimas.tipo(u), cap = Ultimas.capa(u);
  return `<div class="ucard" style="pointer-events:none">${cap ? `<div class="uimg" data-m="${esc(cap)}"></div>` : `<div class="utxt">${esc(u.texto || '')}</div>`}
    <span class="when">agora</span>${t === 'video' ? '<span class="play">▶</span>' : t === 'fotos' ? `<span class="nf">📷 ${u.fotos.length}</span>` : ''}
    <div class="ut">${u.local ? `<small>${esc(u.local)}</small>` : ''}<h3>${esc(u.titulo)}</h3></div></div>`;
}
