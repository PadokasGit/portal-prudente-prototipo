/* Diagramação automática do jornal impresso (A4).
   1) monta as páginas com uma estrutura fixa (grade de 6 colunas, publicidade, rodapé);
   2) "ajustaTudo" mede cada matéria e reparte a altura disponível entre foto e texto, corta o texto sempre
      numa linha inteira e escolhe o tamanho do título pelo comprimento. Por isso matérias maiores ou menores
      se encaixam sozinhas, sem estourar a página. */
const root = document.getElementById('np-root');
let cfg = JSON.parse(localStorage.getItem('portal.jornal') || 'null');
const ORDEM = ['politica', 'local', 'policia', 'regiao', 'saude', 'esportes', 'entretenimento', 'geral', 'edital'];

function vazio(msg) { root.innerHTML = `<div class="np-vazio"><h2>${msg}</h2><p style="margin-top:10px">Abra o <a href="admin.html">painel</a>, escolha <b>Jornal impresso</b> e clique em “Gerar jornal”.</p></div>`; document.getElementById('np-info').textContent = ''; }

if (new URLSearchParams(location.search).has('teste')) {
  /* edição de TESTE: usa todas as matérias de js/dados-reais.js (copiadas do portal atual), sem mexer nas matérias salvas */
  const s = document.createElement('script'); s.src = 'js/dados-reais.js';
  s.onerror = () => vazio('Não achei js/dados-reais.js. Rode: node ferramentas/importar-real.js');
  s.onload = () => {
    /* usa as miniaturas locais (img/teste/ID.jpg, ~1000 px) quando existem: o PDF sai leve e não depende do portal antigo */
    const l = window.DADOS_REAIS.map(m => ({ ...m, imagem: m.imagem ? 'img/teste/' + m.id + '.jpg' : '', imagemOriginal: m.imagem })).sort((a, b) => new Date(b.data) - new Date(a.data));
    window.__fotosLocais = true;
    Store.load = () => l;
    const hoje = new Date();
    cfg = { data: hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0'), ids: l.map(m => m.id), capa: l[0].id, edicao: 1 };
    montar();
  };
  document.head.appendChild(s);
}
else if (!cfg || !cfg.ids || !cfg.ids.length) vazio('Nenhuma edição foi montada ainda.');
else montar();

function montar() {
  const todas = Store.load();
  const mats = cfg.ids.map(id => todas.find(m => m.id === id)).filter(Boolean);
  if (!mats.length) return vazio('As matérias escolhidas não foram encontradas.');
  const dt = new Date(cfg.data + 'T12:00:00');
  const semana = dt.toLocaleDateString('pt-BR', { weekday: 'long' });
  const dataExt = dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const dataCaixa = `${semana}, ${dataExt}`;
  document.title = `Jornal Grande Prudente — ${dataExt}`;
  document.getElementById('np-info').textContent = `Edição nº ${cfg.edicao || 1} · ${dataCaixa} · ${mats.length} matérias`;

  /* ---------- utilidades de texto ---------- */
  const blocos = m => {
    const d = new DOMParser().parseFromString(m.corpo || '', 'text/html'); const out = [];
    const lim = n => (n.textContent || '').replace(/\s+/g, ' ').trim();
    d.body.childNodes.forEach(n => {
      if (n.nodeName === 'UL' || n.nodeName === 'OL') { n.querySelectorAll('li').forEach(li => { const s = lim(li); if (s) out.push({ s: '• ' + s }); }); return; }
      const s = lim(n); if (!s) return;
      out.push({ h: /^H[1-6]$/.test(n.nodeName), q: n.nodeName === 'BLOCKQUOTE', s });
    });
    return out.length ? out : [{ s: resumo(m) }];
  };
  const paras = m => blocos(m).map(b => b.h ? `<h5>${esc(b.s)}</h5>` : b.q ? `<blockquote>${esc(b.s)}</blockquote>` : `<p>${esc(b.s)}</p>`).join('');
  const plano = m => blocos(m).filter(b => !b.h).map(b => b.s).join(' ');
  const foto = m => m.imagem
    ? `<img src="${esc(m.imagem)}" alt="" referrerpolicy="no-referrer" loading="eager" data-o="${esc(m.imagemOriginal || '')}" data-c="${catBy(m.categoria).cor}" data-n="${esc(catBy(m.categoria).nome)}">`
    : `<div class="np-ph" style="--c:${catBy(m.categoria).cor}">${esc(catBy(m.categoria).nome)}</div>`;
  const kick = m => `<span class="np-kick" style="--c:${catBy(m.categoria).cor}">${esc(catBy(m.categoria).nome)}</span>`;
  const z = (t, lim) => 'z' + (1 + lim.filter(x => t.length > x).length);   // tamanho do título pelo comprimento
  const credito = m => `${esc(catBy(m.categoria).nome)} · ${esc(m.autor || 'Redação')}`;

  /* ---------- anúncios: anunciantes cadastrados no painel, nos mesmos formatos do site ---------- */
  /* Por enquanto o jornal sai só com a marca Grande Prudente ("divulgue sua marca aqui"). Quando houver anunciantes reais, troque para true. */
  const USAR_ANUNCIANTES = false;
  const vigentes = USAR_ANUNCIANTES ? Ads.load().filter(a => Ads.situacao(a) === 'ativo') : [];
  const porFormato = f => vigentes.filter(a => (a.espacos || []).some(id => SPACES[id] && SPACES[id].f === f));
  const cont = { 728: 0, 300: 0 };
  const anuncio = size => {
    const l = porFormato(size);
    const a = l.length ? l[cont[size]++ % l.length] : CASAS[cont[size]++ % CASAS.length];
    return `<div class="np-ad np-ad${size}"><span class="adv-tag">Publicidade</span>${anuncioFixo(size, a, true)}</div>`;
  };
  const faixa = (cls = '') => `<div class="np-strip ${cls}">${anuncio(728)}</div>`;

  /* ---------- escolha da manchete e prioridades ---------- */
  const peso = m => (m.destaque ? 1e9 : 0) + (m.views || 0);
  const capa = mats.find(m => m.id === cfg.capa) || [...mats].sort((a, b) => peso(b) - peso(a))[0];

  /* ---------- páginas internas: uma sequência por editoria, páginas equilibradas (até 4 matérias) ---------- */
  const porCat = {};
  mats.forEach(m => (porCat[m.categoria] ||= []).push(m));
  const grupos = []; const sobras = [];
  ORDEM.forEach(slug => {
    const l = porCat[slug]; if (!l) return;
    if (l.length >= 2) grupos.push({ titulo: catBy(slug).nome, l }); else sobras.push(...l);
  });
  if (sobras.length) grupos.push({ titulo: 'Outras notícias', l: sobras });
  const paginas = [];
  grupos.forEach(g => {
    const l = [...g.l].sort((a, b) => (b === capa) - (a === capa) || peso(b) - peso(a));
    const k = Math.ceil(l.length / 4); let ini = 0;
    for (let q = 0; q < k; q++) { const tam = Math.ceil((l.length - ini) / (k - q)); paginas.push({ titulo: g.titulo, l: l.slice(ini, ini + tam) }); ini += tam; }
  });
  const ref = {};  // id -> página (a capa é a 1, então as internas começam na 2)
  paginas.forEach((p, i) => p.l.forEach(m => ref[m.id] = { n: i + 2, t: p.titulo }));
  const total = paginas.length + 2;

  const cabeca = (titulo, n) => `<div class="np-head"><span></span><span class="np-sec">${esc(titulo)}</span><span class="np-num"><img src="img/simbolo.svg" alt="">${n}</span></div>`;
  
/* QR code: aponta para a página "Últimas de Presidente Prudente". Troque pelo endereço real quando o portal for ao ar. */
const PORTAL_URL = 'https://grandeprudente.com.br';
const QR_URL = PORTAL_URL + '/#/ultimas';
function qrSvg() {
  try { const q = qrcode(0, 'M'); q.addData(QR_URL); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  catch { return ''; }
}
const qrBloco = (texto, mm, grande) => { const s = qrSvg(); return s ? `<div class="np-qr${grande ? ' g' : ''}"><span>${texto}</span><i style="width:${mm}mm;height:${mm}mm">${s}</i></div>` : ''; };

  const pe = n => `<div class="np-foot"><span>grandeprudente.com.br</span><span>Edição nº ${esc(cfg.edicao || 1)} · ${esc(dataCaixa)}</span><span>Página ${n} de ${total}</span></div>`;

  /* ---------- peças de diagramação ---------- */
  const sub = m => m.subtitulo ? `<p class="np-sub">${esc(m.subtitulo)}</p>` : '';
  const pg = m => `<span class="np-pg">${esc(ref[m.id].t)} · pág. ${ref[m.id].n}</span>`;
  const rodape = (m, capaMode) => capaMode ? pg(m) : '<span class="np-more">Continua no portal ▸</span>';
  /* matéria principal: manchete, foto larga e texto corrido em colunas */
  const lead = m => `<article class="np-main np-lead">${kick(m)}<h2 class="${z(m.titulo, [55, 72, 90])}">${esc(m.titulo)}</h2>${sub(m)}<figure class="np-fig" style="--ar:2.2/1">${foto(m)}<figcaption>${credito(m)}</figcaption></figure><div class="np-cols">${paras(m)}</div><span class="np-more">Leia a matéria completa em grandeprudente.com.br ▸</span></article>`;
  /* lateral: uma com foto e outra só texto (ritmo de jornal) */
  const sideFoto = (m, c) => `<article class="np-st">${kick(m)}<h3 class="${z(m.titulo, [58, 75, 95])}">${esc(m.titulo)}</h3><figure class="np-fig">${foto(m)}</figure><p class="np-tx">${esc(plano(m))}</p>${rodape(m, c)}</article>`;
  const sideTexto = (m, c) => `<article class="np-st">${kick(m)}<h3 class="${z(m.titulo, [58, 75, 95])}">${esc(m.titulo)}</h3><p class="np-tx">${esc(plano(m))}</p>${rodape(m, c)}</article>`;
  /* faixa de baixo: título largo, foto pequena e texto em duas colunas */
  const wide = m => `<article class="np-wide">${kick(m)}<h2 class="${z(m.titulo, [70, 84, 100])}">${esc(m.titulo)}</h2><div class="np-wbody"><figure class="np-fig">${foto(m)}</figure><div class="np-cols">${paras(m)}</div></div><span class="np-more">Continua no portal ▸</span></article>`;

  const htmlInterna = (p, n) => {
    const [a, b, c, d] = p.l, rev = n % 2 === 1;   // ordem de importância: manchete, lateral com foto, faixa larga, lateral só texto
    const lado = [b ? sideFoto(b) : anuncio(300), d ? sideTexto(d) : anuncio(300)].join('');
    const baixo = c
      ? `<div class="np-bot${rev ? ' rev' : ''}">${rev ? anuncio(300) + wide(c) : wide(c) + anuncio(300)}</div>`
      : `<div class="np-bot">${anuncio(300)}${anuncio(300)}${anuncio(300)}</div>`;
    return `<section class="np-page">${cabeca(p.titulo, n)}<div class="np-body"><div class="np-grid${rev ? ' rev' : ''}">${lead(a)}<div class="np-side">${lado}</div></div>${baixo}${faixa()}</div>${pe(n)}</section>`;
  };

  /* ---------- capa ---------- */
  const cham = [...mats].filter(m => m !== capa).sort((a, b) => peso(b) - peso(a)).slice(0, 3);
  const maisLidas = [...mats].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3);
  const sumario = [...new Map(paginas.map((p, i) => [p.titulo, i + 2])).entries()];
  const [c1, c2, c3] = cham;
  const htmlCapa = `<section class="np-page np-capa">
    <header class="np-mast"><img src="img/logo-cor.svg" alt="Grande Prudente — o portal de Presidente Prudente e região">${qrBloco('Vídeos e fotos<br>de hoje', 15)}</header>
    <div class="np-datebar"><span>Edição nº ${esc(cfg.edicao || 1)}</span><b>${esc(dataCaixa)}</b><span>Presidente Prudente-SP e região</span></div>
    <div class="np-body">
      ${faixa('topo')}
      <div class="np-grid">
        <article class="np-main np-lead"><div class="np-kickbar">${esc(catBy(capa.categoria).nome)}</div>
          <h1 class="np-h1 ${z(capa.titulo, [48, 62, 78])}">${esc(capa.titulo)}</h1>${sub(capa)}
          <figure class="np-hero">${foto(capa)}<figcaption>${credito(capa)}</figcaption></figure>
          <div class="np-cols">${paras(capa)}</div>${pg(capa)}</article>
        <div class="np-side">${c1 ? sideFoto(c1, true) : ''}${c2 ? sideTexto(c2, true) : ''}</div>
      </div>
      <div class="np-cbot">
        <div class="np-sum"><h4>Nesta edição</h4><ul>${sumario.map(([t, n]) => `<li><span>${esc(t)}</span><b>${n}</b></li>`).join('')}<li><span>Publicidade e expediente</span><b>${total}</b></li></ul></div>
        <div class="np-ml"><h4>Mais lidas</h4><ol>${maisLidas.map((m, i) => `<li><b>${i + 1}</b><span>${esc(m.titulo)}</span></li>`).join('')}</ol></div>
        <article class="np-cc">${c3 ? `${kick(c3)}<h3 class="${z(c3.titulo, [58, 75, 95])}">${esc(c3.titulo)}</h3><p class="np-tx">${esc(plano(c3))}</p>${pg(c3)}` : ''}</article>
      </div>
      ${faixa()}
    </div>${pe(1)}</section>`;

  /* ---------- última página: publicidade e expediente ---------- */
  const htmlFim = `<section class="np-page np-back-page">${cabeca('Publicidade', total)}
    <div class="np-body np-back">${faixa()}<div class="np-adrow">${anuncio(300)}${anuncio(300)}${anuncio(300)}</div>${faixa()}<div class="np-adrow">${anuncio(300)}${anuncio(300)}${anuncio(300)}</div>${faixa()}
    <div class="np-expediente"><img src="img/logo-cor.svg" alt="Grande Prudente">${qrBloco('Aponte a câmera e veja os vídeos e fotos<br>das Últimas de Presidente Prudente', 22, true)}<div><b>Expediente</b><br>Grande Prudente · O portal de Presidente Prudente e região<br>Anuncie: WhatsApp ${esc(WHATS)} · grandeprudente.com.br<br>Edição nº ${esc(cfg.edicao || 1)} · ${esc(dataCaixa)}</div></div></div>${pe(total)}</section>`;

  root.innerHTML = htmlCapa + paginas.map((p, i) => htmlInterna(p, i + 2)).join('') + htmlFim;

  /* foto que não carrega (endereço quebrado ou fora do ar) vira o bloco colorido da editoria, sem ícone quebrado */
  const semFoto = img => {
    if (!img.isConnected) return;
    const d = document.createElement('div'); d.className = 'np-ph';
    d.setAttribute('style', (img.getAttribute('style') || '') + ';--c:' + img.dataset.c); d.textContent = img.dataset.n;
    img.replaceWith(d);
  };
  root.querySelectorAll('img[data-c]').forEach(img => { img.addEventListener('error', () => { if (img.dataset.o && !img.dataset.t) { img.dataset.t = 1; img.src = img.dataset.o; return; } semFoto(img); ajustaTudo(); }); if (img.complete && img.naturalWidth === 0) semFoto(img); });

  /* ================= ajuste automático ================= */
  const PX = 96 / 25.4;
  const pxn = v => parseFloat(v) || 0;
  const outer = e => { const c = getComputedStyle(e); return e.offsetHeight + pxn(c.marginTop) + pxn(c.marginBottom); };
  const usado = c => [...c.children].filter(e => !e.hidden).reduce((s, e) => s + outer(e), 0);
  const linha = e => pxn(getComputedStyle(e).lineHeight);
  const setH = (e, px) => e.style.setProperty('--h', Math.max(0, px).toFixed(2) + 'px');
  const clrH = e => e.style.removeProperty('--h');
  const solta = e => { e.hidden = false; clrH(e); e.classList.remove('cl'); e.style.removeProperty('--n'); };
  const natural = e => { solta(e); return e.offsetHeight; };
  const clampa = (e, n) => { if (n >= 2) { e.hidden = false; clrH(e); e.classList.add('cl'); e.style.setProperty('--n', n); } else { e.hidden = true; } };

  /* matéria principal: foto com altura preferida; o texto leva o resto (cortado em linha inteira) */
  function fitMain(main, o) {
    const fig = main.querySelector('.np-fig img,.np-fig .np-ph,.np-hero img,.np-hero .np-ph');
    const cols = main.querySelector('.np-cols'); if (!fig) return;
    clrH(fig);
    const L = cols ? linha(cols) : 16, nat = cols ? natural(cols) : 0;
    if (cols) setH(cols, 0);
    setH(fig, 0);
    const free = main.clientHeight - usado(main) - 1;
    const minP = o.min * PX, prefP = o.pref * PX, maxP = o.max * PX;
    let H = nat, P;
    if (nat + prefP <= free) P = Math.min(maxP, free - nat);          // cabe tudo: a foto cresce com a folga
    else {
      P = Math.max(Math.min(minP, free), Math.min(prefP, free - 3 * L));
      H = Math.min(nat, Math.floor(Math.max(0, free - P) / L) * L);      // texto cortado numa linha inteira
      P = Math.min(maxP, free - H);
    }
    if (cols) {
      if (H < 3 * L) { cols.hidden = true; P = Math.min(maxP, free + pxn(getComputedStyle(cols).marginTop)); }
      else setH(cols, H);
    }
    setH(fig, P);
  }

  /* lateral: reparte as linhas entre os textos (quem precisa de menos leva menos) e usa a sobra para crescer a foto */
  function fitSide(side) {
    const sts = [...side.querySelectorAll(':scope > .np-st')];
    const figs = sts.map(s => s.querySelector('.np-fig img,.np-fig .np-ph')).filter(Boolean);
    figs.forEach(clrH);
    const info = sts.map(s => ({ s, t: s.querySelector('.np-tx'), mais: s.querySelector('.np-more') })).filter(x => x.t);
    info.forEach(x => { x.L = linha(x.t); x.nat = Math.round(natural(x.t) / x.L); setH(x.t, 0); });
    if (!info.length) return;
    const L = info[0].L;
    let left = Math.floor((side.clientHeight - usado(side) - 1) / L);
    const ord = info.map((_, i) => i).sort((a, b) => info[a].nat - info[b].nat); let resta = ord.length;
    ord.forEach(i => { const g = Math.min(info[i].nat, Math.floor(left / resta)); info[i].g = g; left -= g; resta--; });
    info.forEach(x => { if (x.g === 1) x.g = 0; });
    let sobra = Math.floor((side.clientHeight - usado(side) - 1) / L) - info.reduce((s, x) => s + x.g, 0);   // devolve a linha solta
    info.forEach(x => { const q = Math.min(sobra, x.nat - x.g); if (q > 0 && x.g > 0) { x.g += q; sobra -= q; } });
    info.forEach(x => { clampa(x.t, x.g); if (x.mais) x.mais.hidden = x.g >= x.nat; });
    /* a sobra só vira foto maior se todos os textos já aparecem inteiros (o texto tem prioridade) */
    const f0 = figs[0]; if (f0 && info.every(x => x.g >= x.nat)) {
      const resto = side.clientHeight - usado(side) - 1;
      if (resto > 4) setH(f0, Math.min(f0.offsetWidth * .85, f0.offsetHeight + resto));
    }
  }

  /* matéria larga da faixa de baixo: altura definida pelo quadrado de publicidade ao lado */
  function fitWide(w) {
    const cols = w.querySelector('.np-cols'), mais = w.querySelector('.np-more'), body = w.querySelector('.np-wbody');
    const L = linha(cols), nat = natural(cols);
    setH(cols, 0);
    const bodyH = body.offsetHeight;
    const free = w.clientHeight - usado(w) - 1;
    const H = Math.min(nat, Math.floor((free + bodyH) / L) * L);
    if (H < 3 * L) cols.hidden = true; else setH(cols, H);
    if (mais) mais.hidden = nat <= H + 1;
  }

  /* chamada da capa dentro de uma célula de altura fixa */
  function fitCell(cc) {
    const t = cc.querySelector('.np-tx'); if (!t) return;
    const L = linha(t); natural(t); setH(t, 0);
    clampa(t, Math.floor((cc.clientHeight - usado(cc) - 1) / L));
  }

  const INT = { min: 30, pref: 42, max: 100 }, CAPA = { min: 22, pref: 32, max: 70 };
  function ajustaTudo() {
    root.classList.add('np-semzoom');
    const rel = [];
    document.querySelectorAll('.np-page').forEach((pgEl, i) => {
      const o = pgEl.classList.contains('np-capa') ? CAPA : INT;
      pgEl.querySelectorAll('.np-grid > .np-main').forEach(m => fitMain(m, o));
      pgEl.querySelectorAll('.np-side').forEach(fitSide);
      pgEl.querySelectorAll('.np-wide').forEach(fitWide);
      pgEl.querySelectorAll('.np-cc').forEach(fitCell);
      rel.push({ pagina: i + 1, estouro: Math.round((pgEl.scrollHeight - pgEl.clientHeight) / PX * 10) / 10 });
    });
    root.classList.remove('np-semzoom');
    window.__npRelatorio = rel;
    document.body.dataset.fit = 'ok';
  }
  const fontes = ['900 28pt "Playfair Display"', '800 14pt "Playfair Display"', 'italic 800 14pt "Playfair Display"', '400 9pt "Source Serif 4"', 'italic 400 9pt "Source Serif 4"', '600 8pt "Barlow Condensed"', '700 8pt "Barlow Condensed"'];
  Promise.allSettled(fontes.map(f => document.fonts.load(f))).then(() => document.fonts.ready).then(ajustaTudo);
  addEventListener('load', ajustaTudo);

  /* ---------- zoom para caber na tela ---------- */
  let zoom = null;
  const ajusta = () => {
    const larg = 210 * 96 / 25.4;                       // largura de uma página em px
    const colunas = innerWidth >= larg * 2 * 1.02 + 60 ? 2 : 1;
    const zz = zoom ?? Math.min(1.3, (innerWidth - 40 - (colunas - 1) * 22) / (larg * colunas));
    root.style.setProperty('--z', zz.toFixed(3));
  };
  document.getElementById('np-zp').onclick = () => { zoom = Math.min(2, (zoom ?? +getComputedStyle(root).getPropertyValue('--z')) + .1); ajusta(); };
  document.getElementById('np-zm').onclick = () => { zoom = Math.max(.3, (zoom ?? +getComputedStyle(root).getPropertyValue('--z')) - .1); ajusta(); };
  addEventListener('resize', () => { zoom = null; ajusta(); });
  ajusta();
  document.getElementById('np-print').onclick = () => print();
  /* textura do papel: ligada por padrão; desligue para imprimir em papel comum sem gastar tinta */
  const bp = document.getElementById('np-paper');
  const papel = on => { document.body.classList.toggle('limpo', !on); bp.setAttribute('aria-pressed', on); bp.textContent = on ? 'Textura do papel: ligada' : 'Papel liso'; localStorage.setItem('portal.jornal.papel', on ? '1' : '0'); };
  bp.onclick = () => papel(document.body.classList.contains('limpo'));
  papel(localStorage.getItem('portal.jornal.papel') !== '0' && !new URLSearchParams(location.search).has('liso'));   // ?liso força papel branco liso (PDFs menores)
}
