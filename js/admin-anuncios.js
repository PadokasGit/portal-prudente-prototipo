/* Painel: cadastro de anunciantes e mapa dos espaços publicitários */
const SIT = { ativo: ['pub', 'No ar'], pausado: ['rasc', 'Pausado'], agendado: ['agn', 'Agendado'], vencido: ['venc', 'Vencido'] };
const pillAd = a => { const [c, t] = SIT[Ads.situacao(a)]; return `<span class="pill ${c}">${t}</span>`; };
const dtBr = s => s ? s.split('-').reverse().join('/') : '';
const periodo = a => a.inicio || a.fim ? `${a.inicio ? dtBr(a.inicio) : 'já'} a ${a.fim ? dtBr(a.fim) : 'sem fim'}` : 'Sem prazo definido';
const prev = (size, a) => anuncioFixo(size, a, true);

/* ---------- lista + mapa dos espaços ---------- */
function telaAnuncios() {
  const l = Ads.load();
  const ocup = id => Ads.doEspaco(id).length;
  const linhaEsp = id => { const s = SPACES[id], n = ocup(id), pct = Math.min(100, n / MAX_RODIZIO * 100);
    return `<tr><td><b>${s.n}</b></td><td><span class="fmt">${s.f}×${s.f === 728 ? 90 : 300}</span></td><td class="dim">${s.onde}</td>
      <td><div class="occ"><i style="width:${pct}%"></i></div><span class="dim">${n}/${MAX_RODIZIO} ${n >= MAX_RODIZIO ? '· cheio' : '· ' + (MAX_RODIZIO - n) + ' livre(s)'}</span></td></tr>`; };
  shell('anuncios', `
    <div class="head"><div><h1>Anunciantes</h1><p>Cadastre quem anuncia, o banner, o link e onde aparece. Os espaços seguem o media kit: banners de 728×90 e quadrados de 300×300, em rodízio de 3 segundos.</p></div>
      <div class="acts"><button class="btn grad" id="novo-ad">+ Novo anunciante</button></div></div>
    <div class="card2" style="margin-bottom:22px"><h2>Mapa dos espaços</h2>
      <div class="tbl"><table class="esp"><thead><tr><th>Espaço</th><th>Formato</th><th>Onde aparece</th><th>Ocupação</th></tr></thead><tbody>${Object.keys(SPACES).map(linhaEsp).join('')}</tbody></table></div></div>
    <div class="card2 list" id="lad">${l.length ? l.map(a => {
      const ctr = a.imp ? ((a.cli || 0) / a.imp * 100).toFixed(1).replace('.', ',') + '%' : '—';
      return `<div class="it iad"><div class="pv">${prev(728, a)}</div>
        <div><button class="tt" data-e="${a.id}">${esc(a.nome)}</button>${a.demo ? ' <span class="pill">exemplo</span>' : ''}
          <div class="info">${pillAd(a)}${a.exclusivo ? '<span class="pill star">exclusivo</span>' : ''}<span>${periodo(a)}</span></div>
          <div class="info chips">${(a.espacos || []).map(id => `<span class="chp">${SPACES[id] ? SPACES[id].n : id}</span>`).join('') || '<span>Nenhum espaço escolhido</span>'}</div></div>
        <div class="stt"><b>${a.imp || 0}</b><small>exibições</small><b>${a.cli || 0}</b><small>cliques</small><b>${ctr}</b><small>CTR</small></div>
        <div class="ac"><button class="btn ghost sm" data-e="${a.id}">Editar</button><button class="btn ghost sm" data-p="${a.id}">${a.ativo ? 'Pausar' : 'Ativar'}</button><button class="btn danger sm" data-d="${a.id}">Excluir</button></div></div>`;
    }).join('') : '<p class="empty2">Nenhum anunciante cadastrado ainda.</p>'}
    </div>
    <p class="hint" style="margin-top:14px">As contagens de exibições e cliques são locais (deste navegador). No sistema final elas serão registradas no servidor, com relatório por anunciante. <button class="lnk" id="zera">Zerar contadores</button></p>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  $('#novo-ad').onclick = () => telaAnunciante();
  document.querySelectorAll('#lad [data-e]').forEach(b => b.onclick = () => telaAnunciante(b.dataset.e));
  document.querySelectorAll('#lad [data-p]').forEach(b => b.onclick = () => { const a = Ads.get(b.dataset.p); a.ativo = !a.ativo; Ads.upsert(a); telaAnuncios(); aviso(a.ativo ? 'Anunciante ativado' : 'Anunciante pausado'); });
  document.querySelectorAll('#lad [data-d]').forEach(b => b.onclick = () => { const a = Ads.get(b.dataset.d); if (confirm(`Excluir o anunciante “${a.nome}”?\nOs banners dele saem do portal e do jornal.`)) { Ads.remove(a.id); telaAnuncios(); aviso('Anunciante excluído'); } });
  $('#zera').onclick = () => { if (confirm('Zerar exibições e cliques de todos os anunciantes?')) { Ads.save(Ads.load().map(a => ({ ...a, imp: 0, cli: 0 }))); telaAnuncios(); aviso('Contadores zerados'); } };
}

/* ---------- ajusta a imagem enviada para o tamanho exato do espaço (corta ao redor) ---------- */
function recorta(file, w, h, ok) {
  const im = new Image();
  im.onload = () => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k;
    cv.getContext('2d').drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, w, h);
    const dif = Math.abs((im.width / im.height) / (w / h) - 1);
    ok(cv.toDataURL('image/jpeg', .88), dif > .06);
  };
  im.src = URL.createObjectURL(file);
}

/* ---------- cadastro / edição ---------- */
function telaAnunciante(id) {
  const novo = !id;
  const base = novo ? { id: Ads.novoId(), nome: '', link: '', ativo: true, inicio: hoje(), fim: '', exclusivo: false, espacos: [], b728: '', b300: '', modelo: { ic: '⭐', lema: '', t: '', sub: '', cta: 'Saiba mais', c1: '#0f2747', c2: '#1f4e8c', ac: '#ffd25e' }, imp: 0, cli: 0 } : Ads.get(id);
  const d = JSON.parse(JSON.stringify(base));
  d.modelo = { ic: '⭐', lema: '', t: '', sub: '', cta: 'Saiba mais', c1: '#0f2747', c2: '#1f4e8c', ac: '#ffd25e', ...d.modelo };
  const grupo = f => Object.entries(SPACES).filter(([, s]) => s.f === f).map(([k, s]) => `<label class="esc"><input type="checkbox" data-sp="${k}" ${d.espacos.includes(k) ? 'checked' : ''}><i></i><span><b>${s.n}</b><small>${s.onde}</small></span></label>`).join('');
  const campo = (rot, idc, val, extra = '') => `<label for="${idc}">${rot}</label><input type="text" id="${idc}" value="${esc(val)}" ${extra}>`;
  shell('anuncios', `
    <div class="head"><div><h1>${novo ? 'Novo anunciante' : 'Editar anunciante'}</h1><p>Envie o banner pronto ou use o modelo automático. A prévia mostra exatamente como aparece no portal.</p></div>
      <div class="acts"><button class="btn ghost" id="vol">← Voltar</button></div></div>
    <div class="ed"><div class="col">
      <div class="card2"><h2>Dados do anunciante</h2>
        ${campo('Nome da empresa', 'f-nome', d.nome, 'maxlength="40" placeholder="Ex.: Padaria Pão Quente"')}
        ${campo('Link ao clicar no banner', 'f-link', d.link, 'placeholder="https://… (site, Instagram ou WhatsApp)"')}
        <div class="f2" style="grid-template-columns:1fr 1fr;margin-top:0"><div><label for="f-ini">Início do contrato</label><input type="date" id="f-ini" value="${d.inicio}"></div><div><label for="f-fim">Fim do contrato</label><input type="date" id="f-fim" value="${d.fim}"></div></div>
        <p class="hint">Fora desse período o anúncio sai sozinho do ar. Deixe o fim vazio para não ter prazo.</p>
        <label class="sw"><input type="checkbox" id="f-ativo" ${d.ativo ? 'checked' : ''}><i></i><span>Anúncio ativo</span></label>
        <label class="sw"><input type="checkbox" id="f-ex" ${d.exclusivo ? 'checked' : ''}><i></i><span>Exclusivo nos espaços escolhidos (só ele aparece)</span></label></div>
      <div class="card2"><h2>Banner 728×90 <small class="dim">(retangular)</small></h2>
        <div class="pvbox" id="pv728"></div>
        <div class="upl"><label class="btn ghost sm" style="margin:0;cursor:pointer">Enviar imagem<input type="file" id="u728" accept="image/*" hidden></label><button class="btn ghost sm" id="r728">Usar modelo automático</button><span class="hint">Ideal: 728×90 px. Se for diferente, o sistema corta nas bordas.</span></div></div>
      <div class="card2"><h2>Banner 300×300 <small class="dim">(quadrado)</small></h2>
        <div class="pvbox sq" id="pv300"></div>
        <div class="upl"><label class="btn ghost sm" style="margin:0;cursor:pointer">Enviar imagem<input type="file" id="u300" accept="image/*" hidden></label><button class="btn ghost sm" id="r300">Usar modelo automático</button><span class="hint">Ideal: 300×300 px.</span></div></div>
      <div class="card2"><h2>Modelo automático <small class="dim">(usado quando não há imagem)</small></h2>
        <div class="mg">${campo('Ícone (emoji)', 'm-ic', d.modelo.ic, 'maxlength="4"')}${campo('Texto do botão', 'm-cta', d.modelo.cta, 'maxlength="16"')}</div>
        ${campo('Frase curta (banner 728×90)', 'm-lema', d.modelo.lema, 'maxlength="60"')}
        ${campo('Título (quadrado 300×300)', 'm-t', d.modelo.t, 'maxlength="40"')}
        ${campo('Texto de apoio (quadrado)', 'm-sub', d.modelo.sub, 'maxlength="70"')}
        <div class="mg3"><div><label for="m-c1">Cor 1</label><input type="color" id="m-c1" value="${d.modelo.c1}"></div><div><label for="m-c2">Cor 2</label><input type="color" id="m-c2" value="${d.modelo.c2}"></div><div><label for="m-ac">Cor do botão</label><input type="color" id="m-ac" value="${d.modelo.ac}"></div></div></div>
    </div><div class="col sticky2">
      <div class="card2"><h2>Espaços contratados</h2>
        <div class="gp">Banners 728×90</div>${grupo(728)}<div class="gp">Quadrados 300×300</div>${grupo(300)}
        <p class="hint">Cada espaço mostra até ${MAX_RODIZIO} anunciantes em rodízio de 3 segundos.</p>
        <div class="save"><button class="btn grad" id="salvar">${novo ? 'Cadastrar anunciante' : 'Salvar alterações'}</button>${novo ? '' : '<button class="btn danger" id="del">Excluir anunciante</button>'}</div></div>
    </div></div>`);
  const $$ = s => document.querySelector(s);
  const ler = () => {
    d.nome = $$('#f-nome').value.trim(); d.link = $$('#f-link').value.trim(); d.inicio = $$('#f-ini').value; d.fim = $$('#f-fim').value;
    d.ativo = $$('#f-ativo').checked; d.exclusivo = $$('#f-ex').checked;
    Object.assign(d.modelo, { ic: $$('#m-ic').value, cta: $$('#m-cta').value, lema: $$('#m-lema').value, t: $$('#m-t').value, sub: $$('#m-sub').value, c1: $$('#m-c1').value, c2: $$('#m-c2').value, ac: $$('#m-ac').value });
    d.espacos = [...document.querySelectorAll('[data-sp]:checked')].map(c => c.dataset.sp);
  };
  const pinta = () => {
    ler(); const a = { ...d, nome: d.nome || 'Nome da empresa' };
    $$('#pv728').innerHTML = prev(728, a); $$('#pv300').innerHTML = prev(300, a);
    $$('#r728').style.display = d.b728 ? '' : 'none'; $$('#r300').style.display = d.b300 ? '' : 'none';
  };
  pinta();
  document.querySelectorAll('.ed input[type=text],.ed input[type=color],.ed input[type=date],.ed input[type=checkbox]').forEach(el => el.addEventListener('input', pinta));
  $$('#vol').onclick = telaAnuncios;
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  const envia = (idIn, w, h, campoImg) => $$(idIn).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    recorta(f, w * 2, h * 2, (url, cortou) => { d[campoImg] = url; pinta(); aviso(cortou ? `Imagem ajustada para ${w}×${h} (cortada nas bordas)` : 'Imagem enviada'); });
  };
  envia('#u728', 728, 90, 'b728'); envia('#u300', 300, 300, 'b300');
  $$('#r728').onclick = () => { d.b728 = ''; pinta(); };
  $$('#r300').onclick = () => { d.b300 = ''; pinta(); };
  const salvar = () => {
    ler();
    if (!d.nome) { aviso('Informe o nome da empresa', true); $$('#f-nome').focus(); return; }
    if (d.link && !/^https?:\/\//i.test(d.link)) d.link = 'https://' + d.link;
    if (d.inicio && d.fim && d.fim < d.inicio) { aviso('O fim do contrato é antes do início', true); return; }
    if (!d.espacos.length) { aviso('Escolha ao menos um espaço onde o anúncio vai aparecer', true); return; }
    delete d.demo;
    try { Ads.upsert(d); } catch { aviso('Armazenamento cheio: use imagens menores', true); return; }
    aviso(novo ? 'Anunciante cadastrado ✓' : 'Alterações salvas ✓'); telaAnuncios();
  };
  $$('#salvar').onclick = salvar;
  if ($$('#del')) $$('#del').onclick = () => { if (confirm(`Excluir o anunciante “${base.nome}”?`)) { Ads.remove(base.id); aviso('Anunciante excluído'); telaAnuncios(); } };
}
