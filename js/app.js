const $ = s => document.querySelector(s);
const app = $('#app');
$('#hoje').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
$('#ano').textContent = new Date().getFullYear();
$('#menu .mn').innerHTML = `<a href="#/" data-c="">Início</a><a href="#/ultimas" data-c="ultimas" class="mu"><i></i>Últimas de Prudente</a><a href="#/mundo" data-c="mundo" style="--c:#0f2747"><i></i>Brasil e Mundo</a>` + CATS.map(c => `<a href="#/categoria/${c.slug}" data-c="${c.slug}" style="--c:${c.cor}"><i></i>${c.nome}</a>`).join('');
$('#fcats').innerHTML = CATS.map(c => `<a href="#/categoria/${c.slug}">${c.nome}</a>`).join('');
$('#busca').onsubmit = e => { e.preventDefault(); const q = $('#q').value.trim(); if (q) location.hash = '#/busca/' + encodeURIComponent(q); };

/* conteúdo de demonstração (colunas, galeria, enquete): no sistema real virá do painel */
const COLUNAS = [
  { nome: 'Fatos & Fofocas', autor: 'Marina Alves', cor: '#db2777', texto: 'O que andam comentando nos bastidores da cidade' },
  { nome: 'Jurídico Política', autor: 'Dr. Pedro Lima', cor: '#c2410c', texto: 'O que muda com a nova lei para o pequeno comércio' },
  { nome: 'Turismo', autor: 'Carla Nogueira', cor: '#007F4B', texto: 'Cinco passeios de fim de semana a menos de 100 km' },
  { nome: 'Literatura', autor: 'Henrique Salles', cor: '#0891b2', texto: 'Um romance que merece ser lido neste verão' },
];
const GALERIA = ['Festival de música na praça central', 'Obras da nova ciclovia', 'Time campeão comemora', 'Feira de artesanato', 'Pôr do sol no parque'];
const ENQUETE = { id: 'e1', pergunta: 'Você aprova o novo calendário de obras da prefeitura?', ops: ['Sim, é necessário', 'Não, falta planejamento', 'Preciso saber mais'], base: [128, 74, 41] };


const href = m => `#/noticia/${m.id}/${slugify(m.titulo)}`;
const media = (m, cls = 'thumb') => {
  const c = catBy(m.categoria);
  return m.imagem ? `<img class="${cls}" src="${esc(m.imagem)}" alt="" loading="lazy">`
    : `<div class="ph" style="--c:${c.cor}" data-l="${esc(c.nome)}"></div>`;
};
const tag = m => `<span class="tag" style="--c:${catBy(m.categoria).cor}">${esc(catBy(m.categoria).nome)}</span>`;
const card = m => `<a class="card" href="${href(m)}"><div class="imgbox">${media(m)}</div>${tag(m)}<h3>${esc(m.titulo)}</h3><p>${esc(resumo(m))}</p><div class="meta" style="margin-top:6px">${quando(m.data)}</div></a>`;
const row = m => `<a class="row" href="${href(m)}"><div class="imgbox">${media(m)}</div><div>${tag(m)}<h3>${esc(m.titulo)}</h3><p class="meta">${esc(resumo(m))}</p><div class="meta" style="margin-top:4px">${quando(m.data)}</div></div></a>`;
const ad = (t = 'Publicidade', cls = '') => `<div class="ad ${cls}" aria-label="Espaço publicitário">${t}</div>`;

function maisLidas(list) {
  const top = [...list].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  return `<div class="box top"><h2 class="sec">Mais lidas</h2><ol>${top.map((m, i) => `<li><b>${i + 1}</b><a href="${href(m)}">${esc(m.titulo)}</a></li>`).join('')}</ol></div>`;
}

function enqueteHtml() {
  const votos = JSON.parse(localStorage.getItem('portal.enquete') || 'null');
  const total = ENQUETE.base.map((b, i) => b + (votos?.[i] || 0));
  const soma = total.reduce((a, b) => a + b, 0);
  const jaVotou = localStorage.getItem('portal.enquete.voto') !== null;
  return `<div class="box poll" id="enquete"><h2 class="sec" style="--c:#1d4ed8">Enquete</h2><h3>${ENQUETE.pergunta}</h3>
    ${ENQUETE.ops.map((o, i) => jaVotou
      ? `<div class="opt"><div class="bar" style="width:${Math.round(total[i] / soma * 100)}%"></div><span>${o}<b>${Math.round(total[i] / soma * 100)}%</b></span></div>`
      : `<button class="opt" data-v="${i}"><span>${o}</span></button>`).join('')}
    <p class="meta">${jaVotou ? `${soma} votos. Obrigado por participar!` : 'Escolha uma opção para ver o resultado.'}</p></div>`;
}
function bindEnquete() {
  document.querySelectorAll('#enquete [data-v]').forEach(b => b.onclick = () => {
    const v = JSON.parse(localStorage.getItem('portal.enquete') || '[0,0,0]'); v[+b.dataset.v]++;
    localStorage.setItem('portal.enquete', JSON.stringify(v)); localStorage.setItem('portal.enquete.voto', b.dataset.v);
    $('#enquete').outerHTML = enqueteHtml();
  });
}

function ultimasHome() {
  const l = Ultimas.publicadas().slice(0, 10); if (!l.length) return '';
  return `<section class="secao" style="margin-top:34px"><h2 class="sec" style="--c:#e8b400">Últimas de Presidente Prudente<a href="#/ultimas">Ver todas →</a></h2><div class="urail">${l.map(ultCard).join('')}</div></section>`;
}

function home() {
  const all = Store.publicadas();
  if (!all.length) return app.innerHTML = `<div class="empty">Nenhuma matéria publicada ainda. Entre no <a href="admin.html" style="color:var(--brand)">painel</a> para começar.</div>`;
  const hero = all.find(m => m.destaque) || all[0];
  const resto = all.filter(m => m !== hero);
  const ultimas = resto.slice(0, 5);
  const destaques = resto.slice(5, 9);
  const usados = new Set([hero.id, ...ultimas.map(m => m.id), ...destaques.map(m => m.id)]);
  // só mostra editorias com 3+ matérias, para os blocos ficarem sempre iguais; em número par
  let blocos = CATS.map(c => ({ c, l: all.filter(m => m.categoria === c.slug && !usados.has(m.id)).slice(0, 3) })).filter(b => b.l.length === 3);
  if (blocos.length % 2) blocos = blocos.slice(0, -1);
  const cc = catBy(hero.categoria);
  const lead = m => `<a class="lead" href="${href(m)}"><div class="imgbox">${media(m)}</div><h3>${esc(m.titulo)}</h3></a>`;
  const item = m => `<a class="item" href="${href(m)}"><div><h4>${esc(m.titulo)}</h4><span class="meta">${quando(m.data)}</span></div></a>`;
  const bloco = ({ c, l }) => `<section class="bloco" style="--c:${c.cor}"><h2 class="sec">${c.nome}<a href="#/categoria/${c.slug}">Ver tudo →</a></h2>${lead(l[0])}<div class="items">${l.slice(1).map(item).join('')}</div></section>`;
  const metade = Math.ceil(blocos.length / 2);
  app.innerHTML = `
  <section class="hero">
    <a class="hero-main" href="${href(hero)}">
      ${hero.imagem ? `<div class="bg"><img src="${esc(hero.imagem)}" alt=""></div>` : `<div class="bg ph" style="--c:${cc.cor}"></div>`}
      <div class="txt"><span class="tag">${esc(cc.nome)}</span><h1>${esc(hero.titulo)}</h1><p>${esc(resumo(hero))}</p><div class="meta">${quando(hero.data)}</div></div>
    </a>
    <div class="latest"><h2><i></i>Últimas notícias</h2>
      <ul>${ultimas.map(m => `<li><a href="${href(m)}"><span class="meta"><b>${fmtHora(m.data)}</b> · ${esc(catBy(m.categoria).nome)}</span><h3>${esc(m.titulo)}</h3></a></li>`).join('')}</ul>
      <a class="more" href="#/busca/">Ver todas as notícias →</a>
    </div>
  </section>
  <section class="destaques">${destaques.map(card).join('')}</section>
  ${ultimasHome()}
  <section class="ext" id="ext-home" hidden></section>
  ${slot('e34')}
  <div class="two">
    <div>
      <div class="blocks">${blocos.slice(0, metade).map(bloco).join('')}</div>
      ${assineBox('home')}
      <div class="blocks">${blocos.slice(metade).map(bloco).join('')}</div>
    </div>
    <aside><div class="sticky">${slot('q04')}${maisLidas(all)}${enqueteHtml()}${slot('q511')}</div></aside>
  </div>
  ${slot('e511')}
  <section class="secao"><h2 class="sec" style="--c:#c2410c">Opinião e colunas</h2>
    <div class="cols">${COLUNAS.map(c => `<a class="colcard" href="#/" style="--c:${c.cor}"><div class="av">${c.nome[0]}</div><div class="nome">${c.nome}</div><div class="aut">por ${c.autor}</div><q>${c.texto}</q></a>`).join('')}</div>
  </section>
  <section class="secao"><h2 class="sec" style="--c:#db2777">Galeria de fotos<a href="#/">Ver todas →</a></h2>
    <div class="galeria">${GALERIA.map((t, i) => `<a href="#/"><img src="https://picsum.photos/seed/gal${i}/${i === 0 ? 900 : 500}/${i === 0 ? 700 : 340}" alt="" loading="lazy"><span>${t}</span></a>`).join('')}</div>
  </section>
  ${slot('e511')}`;
  bindEnquete();
  Externas.montaHome();
}


/* ===== Últimas de Presidente Prudente: faixa da home, página e visualizador ===== */
const ultCard = u => {
  const t = Ultimas.tipo(u), cap = Ultimas.capa(u);
  return `<a class="ucard" href="#/ultimas/${u.id}" aria-label="${esc(u.titulo)}">
    ${cap ? `<div class="uimg" data-m="${esc(cap)}"></div>` : `<div class="utxt">${esc(u.texto || '')}</div>`}
    <span class="when">${quando(u.data)}</span>
    ${t === 'video' ? '<span class="play">▶</span>' : t === 'fotos' ? `<span class="nf">📷 ${u.fotos.length}</span>` : ''}
    <div class="ut">${u.local ? `<small>${esc(u.local)}</small>` : ''}<h3>${esc(u.titulo)}</h3></div></a>`;
};

/* cadastro grátis: alerta de última hora e jornal em PDF todo dia */
const assineBox = origem => `<section class="assine" data-origem="${origem}">
  <div class="as-t"><span class="as-k">100% grátis</span><h3>Receba as notícias de Presidente Prudente no seu celular</h3><p>Informe seu WhatsApp ou e-mail, escolha o que quer receber e pronto. Você sai quando quiser.</p></div>
  <form class="as-f" novalidate>
    <input name="nome" type="hidden" value="">
    <div class="as-campo"><label class="as-l" for="as-contato-${origem}">Seu WhatsApp (com DDD) ou e-mail</label>
    <input id="as-contato-${origem}" name="contato" type="text" inputmode="email" placeholder="Ex.: 18 99999-9999" autocomplete="off"></div>
    <div class="as-o">
      <label><input type="checkbox" name="alertas" checked><span><b>⚡ Avisos de última hora</b><small>Só quando acontecer algo importante</small></span></label>
      <label><input type="checkbox" name="jornal" checked><span><b>📰 Jornal do dia em PDF</b><small>Para ler e compartilhar</small></span></label>
    </div>
    <button class="btn">Quero receber</button>
    <label class="as-c"><input type="checkbox" name="ok"><span>Concordo em receber essas mensagens e com a <a href="#/pagina/privacidade">Política de Privacidade</a>.</span></label>
    <p class="as-m" aria-live="polite"></p></form></section>`;
document.addEventListener('submit', e => {
  const f = e.target.closest('.as-f'); if (!f) return; e.preventDefault();
  const q = n => f.elements[n], msg = t => { f.querySelector('.as-m').textContent = t; f.querySelector('.as-m').className = 'as-m ruim'; };
  if (!q('ok').checked) return msg('Marque a caixa de concordância para continuar.');
  const r = Assinantes.add({ nome: q('nome').value, contato: q('contato').value, alertas: q('alertas').checked, jornal: q('jornal').checked, origem: f.closest('.assine').dataset.origem });
  if (r.erro === 'contato') return msg('Digite um WhatsApp com DDD (ex.: 18 99999-9999) ou um e-mail válido.');
  if (r.erro === 'escolha') return msg('Escolha o que quer receber: alertas, jornal ou os dois.');
  f.closest('.assine').innerHTML = `<div class="as-ok"><b>✓ Tudo certo!</b><p>${r.repetido ? 'Você já estava na lista. Atualizamos suas preferências.' : 'Pronto. Você vai receber as notícias em primeira mão.'}</p></div>`;
});

const ULT_PAG = 12;
const ultEstado = { tipo: 'todos', qtd: ULT_PAG };
function ultimasPagina(id) {
  const naPagina = app.dataset.pg === 'ultimas';
  if (!naPagina) { ultEstado.tipo = 'todos'; ultEstado.qtd = ULT_PAG; ultDesenha(); app.dataset.pg = 'ultimas'; }
  if (id) {
    const l = Ultimas.publicadas(), i = l.findIndex(x => x.id === +id);
    if (i < 0) { uvFechar(); return naoEncontrada(); }
    uvAbrir(l, i, { hash: true });
  } else uvFechar();
}
function ultDesenha() {
  const todas = Ultimas.publicadas();
  const l = ultEstado.tipo === 'todos' ? todas : todas.filter(u => Ultimas.tipo(u) === ultEstado.tipo);
  const n = t => t === 'todos' ? todas.length : todas.filter(u => Ultimas.tipo(u) === t).length;
  const vis = l.slice(0, ultEstado.qtd);
  // publicidade no padrão das plataformas: nada de banner antes do conteúdo; cards patrocinados DENTRO do feed
  // (depois do 4º card e a cada 8 seguintes) e um banner só no fim da página
  const celulas = []; let nAd = 0;
  vis.forEach((u, i) => { if (i === 4 || (i > 4 && (i - 4) % 8 === 0)) celulas.push(anuncioNativo(nAd++)); celulas.push(ultCard(u)); });
  if (vis.length && vis.length <= 4) celulas.push(anuncioNativo(nAd++));
  app.innerHTML = `<div class="cathead sem-fundo" style="--c:#08603F"><small>Agora na cidade</small><h1>Últimas de Presidente Prudente</h1><p>Vídeos, fotos e flashes da redação, do jeito que acontece.</p></div>
    <div class="uchips">${[['todos', 'Tudo'], ['video', '▶ Vídeos'], ['fotos', '📷 Fotos'], ['texto', 'Só texto']].map(([k, t]) => `<button data-t="${k}" class="${ultEstado.tipo === k ? 'on' : ''}">${t} · ${n(k)}</button>`).join('')}</div>
    ${vis.length ? `<div class="ugrid">${celulas.join('')}</div>` : '<div class="empty">Nada por aqui ainda.</div>'}
    ${l.length > ultEstado.qtd ? '<button class="btn more-btn" id="umais">Carregar mais</button>' : ''}
    ${vis.length ? slot('tv') : ''}
    ${assineBox('ultimas')}`;
  document.querySelectorAll('.uchips [data-t]').forEach(b => b.onclick = () => { ultEstado.tipo = b.dataset.t; ultEstado.qtd = ULT_PAG; ultDesenha(); });
  const m = $('#umais'); if (m) m.onclick = () => { ultEstado.qtd += ULT_PAG; ultDesenha(); };
  Midia.hidrata(app);
  uadObserva(app);
}

/* visualizador: itens = [{titulo, texto, local, data, video, fotos, id?}] */
const UV = { itens: [], i: 0, foto: 0, hash: false };
function uvAbrir(itens, i, op = {}) {
  UV.itens = itens; UV.i = i; UV.foto = op.foto || 0; UV.hash = !!op.hash;
  document.body.classList.add('uv-on'); $('#uv').hidden = false; uvDesenha(true);
}
function uvFechar() {
  const el = $('#uv'); if (el.hidden) return;
  el.hidden = true; el.innerHTML = ''; document.body.classList.remove('uv-on');
}
function uvDesenha(novo) {
  const u = UV.itens[UV.i], t = Ultimas.tipo(u), el = $('#uv');
  if (novo && u.id && UV.hash) Ultimas.view(u.id);
  const link = u.id && UV.hash ? location.href.split('#')[0] + '#/ultimas/' + u.id : '';
  const midia = t === 'video' ? Video.html(u.video, true)
    : t === 'fotos' ? `<div class="uf"><img data-m="${esc(u.fotos[UV.foto])}" alt="">${u.fotos.length > 1 ? `<button class="p" aria-label="Foto anterior">‹</button><button class="n" aria-label="Próxima foto">›</button><span class="c">${UV.foto + 1} / ${u.fotos.length}</span>` : ''}</div>`
    : `<div class="ult">${esc(u.texto || u.titulo)}</div>`;
  el.innerHTML = `<button class="uv-x" aria-label="Fechar">×</button><div class="uv-box" role="dialog" aria-modal="true" aria-label="${esc(u.titulo)}">
    <div class="uv-m">${midia}</div>
    <div class="uv-i">${u.local ? `<span class="lc">${esc(u.local)}</span>` : ''}<h2>${esc(u.titulo)}</h2>
      <span class="meta">${quando(u.data)}</span>
      ${u.texto && t !== 'texto' ? `<p class="tx">${esc(u.texto)}</p>` : t === 'texto' && u.texto && u.texto !== u.titulo ? '' : ''}
      ${link ? `<div class="sh"><a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(u.titulo + ' ' + link)}">WhatsApp</a><button id="uv-cp">Copiar link</button></div>` : ''}
      ${UV.itens.length > 1 ? `<div class="uv-nav"><button id="uv-a" ${UV.i === 0 ? 'disabled' : ''}>← Mais nova</button><span>${UV.i + 1} de ${UV.itens.length}</span><button id="uv-p" ${UV.i === UV.itens.length - 1 ? 'disabled' : ''}>Mais antiga →</button></div>` : ''}
    </div></div>`;
  Midia.hidrata(el);
  const vai = d => { const j = UV.i + d; if (j < 0 || j >= UV.itens.length) return; UV.i = j; UV.foto = 0; if (UV.hash) history.replaceState(null, '', '#/ultimas/' + UV.itens[j].id); uvDesenha(true); };
  const foto = d => { const n = u.fotos.length; UV.foto = (UV.foto + d + n) % n; uvDesenha(); };
  $('#uv .uv-x').onclick = sai;
  if ($('#uv-a')) { $('#uv-a').onclick = () => vai(-1); $('#uv-p').onclick = () => vai(1); }
  if ($('#uv .uf .p')) { $('#uv .uf .p').onclick = () => foto(-1); $('#uv .uf .n').onclick = () => foto(1); }
  if ($('#uv-cp')) $('#uv-cp').onclick = e => { navigator.clipboard.writeText(link); e.target.textContent = 'Link copiado ✓'; };
}
function sai() { if (UV.hash) location.hash = '#/ultimas'; else uvFechar(); }
$('#uv').addEventListener('click', e => { if (e.target.id === 'uv') sai(); });
addEventListener('keydown', e => {
  if ($('#uv').hidden) return;
  if (e.key === 'Escape') sai();
  else if (e.key === 'ArrowRight' && $('#uv-p')) $('#uv-p').click();
  else if (e.key === 'ArrowLeft' && $('#uv-a')) $('#uv-a').click();
});

const PAGINA = 9;
function categoria(slug, qtd = PAGINA) {
  const c = CATS.find(x => x.slug === slug); if (!c) return naoEncontrada();
  const l = Store.publicadas().filter(m => m.categoria === slug);
  document.title = `${c.nome} — Portal Grande Prudente`;
  const [f, ...resto] = l;
  const vis = resto.slice(0, qtd);
  app.innerHTML = `<div class="cathead" style="--c:${c.cor}"><small>Editoria</small><h1>${c.nome}</h1><p>${l.length} matéria(s)</p></div>
    ${l.length ? `<div class="two"><div>
      <a class="feature" href="${href(f)}"><div class="imgbox">${media(f)}</div><div class="txt">${tag(f)}<h2>${esc(f.titulo)}</h2><p>${esc(resumo(f))}</p><div class="meta" style="margin-top:10px">${quando(f.data)}</div></div></a>
      ${slot('e34')}
      <div class="grid" style="grid-template-columns:repeat(2,1fr)">${vis.map(card).join('')}</div>
      ${resto.length > qtd ? `<button class="btn more-btn" id="mais">Carregar mais matérias</button>` : ''}
    </div><aside><div class="sticky">${slot('q04')}${maisLidas(Store.publicadas())}${slot('q511')}</div></aside></div>`
      : `<div class="empty">Ainda não há matérias em ${c.nome}.</div>`}`;
  const b = $('#mais'); if (b) b.onclick = () => { categoria(slug, qtd + PAGINA); };
}

function busca(q) {
  const t = q.toLowerCase();
  const l = Store.publicadas().filter(m => (m.titulo + ' ' + (m.subtitulo || '') + ' ' + m.corpo.replace(/<[^>]+>/g, ' ')).toLowerCase().includes(t));
  app.innerHTML = `<div class="pagehead"><span class="tag">Busca</span><h1>${q ? `Resultados para “${esc(q)}”` : 'Todas as notícias'}</h1></div>
    <form class="searchbox" onsubmit="event.preventDefault();location.hash='#/busca/'+encodeURIComponent(this.q.value.trim())"><input name="q" value="${esc(q)}" placeholder="O que você procura?" aria-label="Buscar"><button class="btn">Buscar</button></form>
    <p class="meta" style="margin-bottom:12px">${l.length} resultado(s)</p>
    ${l.length ? `<div class="resultados">${l.slice(0, 30).map(row).join('')}</div>` : `<div class="empty">Nada encontrado. Tente outra palavra.</div>`}`;
}

/* "meio da reportagem": até 2 banners largos (728x90) dentro do texto (depois do 2º e do 4º parágrafo) */
/* UM único anúncio no meio do texto (no meio dos parágrafos; textos com menos de 4 parágrafos ficam sem) */
function corpoComAnuncios(html) {
  const total = (html.match(/<\/p>/g) || []).length;
  if (total < 4) return html;
  const meio = Math.ceil(total / 2);
  let n = 0;
  return html.replace(/<\/p>/g, m => (++n === meio) ? m + '<div class="corpo-ad">' + slot('meio') + '</div>' : m);
}

function noticia(id) {
  const m = Store.get(+id);
  const preview = new URLSearchParams(location.search).has('preview');
  if (!m || (m.status !== 'publicado' && !preview)) return naoEncontrada();
  if (m.status === 'publicado') Store.view(m.id);
  const c = catBy(m.categoria);
  const rel = Store.publicadas().filter(x => x.categoria === m.categoria && x.id !== m.id).slice(0, 3);
  const all = Store.publicadas();
  document.title = `${m.titulo} — Portal Grande Prudente`;
  const url = encodeURIComponent(location.href.split('#')[0] + href(m));
  app.innerHTML = `<div class="two"><article class="art" style="--c:${c.cor}">
    <a href="#/categoria/${c.slug}" class="tag">${esc(c.nome)}</a>
    <h1>${esc(m.titulo)}</h1>
    ${m.subtitulo ? `<p class="sub">${esc(m.subtitulo)}</p>` : ''}
    <div class="byline"><span>Por <strong>${esc(m.autor || 'Redação')}</strong></span><span>${fmtData(m.data)} às ${fmtHora(m.data)}</span><span>${tempoLeitura(m)} min de leitura</span></div>
    <figure>${media(m, '')}</figure>
    ${m.video ? `<div class="mvid">${Video.html(m.video)}</div>` : ''}
    <div class="body">${corpoComAnuncios(limpaHtml(m.corpo))}</div>
    <div class="corpo-ad fim">${slot('e02')}</div>
    ${assineBox('materia')}
    ${m.fotos && m.fotos.length ? `<div class="mgal"><h3>Galeria de fotos (${m.fotos.length})</h3>${m.fotos.map((f, i) => `<button data-g="${i}" aria-label="Abrir foto ${i + 1}"><div data-m="${esc(f)}"></div></button>`).join('')}</div>` : ''}
    <div class="share"><a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m.titulo)}%20${url}">WhatsApp</a><a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${url}">Facebook</a><a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=${url}&text=${encodeURIComponent(m.titulo)}">X</a><button onclick="navigator.clipboard.writeText(decodeURIComponent('${url}'));this.textContent='Link copiado ✓'">Copiar link</button></div>
    ${rel.length ? `<h2 class="sec" style="margin-top:40px;--c:${c.cor}">Leia também</h2><div class="grid g3">${rel.map(card).join('')}</div>` : ''}
  </article><aside><div class="sticky">${slot('q01')}${maisLidas(all)}</div></aside></div>
  <div class="stickyad"><button aria-label="Fechar publicidade">×</button>${slot('e01')}</div>`;
  document.querySelectorAll('.mgal [data-g]').forEach(b => b.onclick = () => uvAbrir([{ titulo: m.titulo, data: m.data, fotos: m.fotos }], 0, { foto: +b.dataset.g }));
}

function pagina(s) {
  const t = { contato: 'Contato', privacidade: 'Política de Privacidade', cookies: 'Política de Cookies' }[s]; if (!t) return naoEncontrada();
  document.title = `${t} — Portal Grande Prudente`;
  const corpo = s === 'privacidade' ? paginaPrivacidade() : '<p>Conteúdo da página a ser preenchido.</p>';
  app.innerHTML = `<div class="art pv" style="max-width:780px;margin:0 auto"><div class="pagehead"><h1>${t}</h1></div><div class="body">${corpo}</div></div>`;
}
function naoEncontrada() { app.innerHTML = `<div class="empty"><h2>Página não encontrada</h2><p><a href="#/" style="color:var(--brand)">Voltar ao início</a></p></div>`; }

function rota() {
  const [, a, b] = location.hash.split('/');
  document.title = 'Portal Grande Prudente';
  document.querySelectorAll('#menu a').forEach(x => x.classList.toggle('on', (a === 'categoria' && x.dataset.c === b) || (a === 'ultimas' && x.dataset.c === 'ultimas') || ((a === 'mundo' || a === 'externa') && x.dataset.c === 'mundo')));
  $('#topad').hidden = a === 'ultimas';   // na página de vídeos o conteúdo vem primeiro, sem banner no topo
  if (a !== 'ultimas') { app.dataset.pg = ''; uvFechar(); }
  if (!(a === 'ultimas' && app.dataset.pg === 'ultimas')) window.scrollTo(0, 0);
  if (a === 'categoria') categoria(b);
  else if (a === 'noticia') noticia(b);
  else if (a === 'busca') busca(decodeURIComponent(b || ''));
  else if (a === 'ultimas') ultimasPagina(b);
  else if (a === 'mundo') Externas.pagina(app);
  else if (a === 'externa') Externas.artigo(app, b);
  else if (a === 'tv') location.replace('#/ultimas');
  else if (a === 'pagina') pagina(b);
  else home();
  ticker();
  contaNovos();
  Midia.hidrata(document);
}
function ticker() {
  const l = Store.publicadas().slice(0, 3);
  $('#ticker').innerHTML = l.length ? `<div class="wrap"><strong>Agora</strong>${l.map(m => `<a href="${href(m)}">${esc(m.titulo)}</a>`).join('<span>·</span>')}</div>` : '';
}
document.querySelector('#topad').innerHTML = slot('e01');
addEventListener('hashchange', rota);
addEventListener('scroll', () => { const h = document.documentElement; $('#progress').style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight || 1) * 100) + '%'; }, { passive: true });
rota();

/* logo compacta em uma linha: aparece na barra de menu quando o cabeçalho grande sai da tela */
{ const mh = document.querySelector('.masthead'); const rola = () => document.body.classList.toggle('rolou', mh.getBoundingClientRect().bottom <= 0); addEventListener('scroll', rola, { passive: true }); addEventListener('resize', rola); rola(); }

/* balão flutuante do WhatsApp: usa o mesmo número do contato do portal (js/ads.js) */
{ const wa = document.getElementById('wa-flut'); if (wa) wa.href = WHATS_LINK + '?text=' + encodeURIComponent('Olá! Vim pelo portal Grande Prudente.'); }
