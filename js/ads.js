/* Publicidade do portal, seguindo o media kit:
   - banners de 728x90 e de 300x300
   - cada espaço mostra até 5 anúncios que trocam a cada 3 segundos
   Os anunciantes ficam cadastrados no painel (hoje salvos no navegador; no sistema real, no banco). */

/* ---------- os espaços (nomes e regras do media kit) ---------- */
const SPACES = {
  e01:  { n: 'Espaço 01',          f: 728, onde: 'Abaixo do cabeçalho, em todas as páginas. No celular vira barra fixa nas matérias.' },
  e02:  { n: 'Espaço 02',          f: 728, onde: 'Nas matérias, logo abaixo da foto principal.' },
  e34:  { n: 'Espaços 3 e 4',      f: 728, onde: 'No meio das páginas (início e editorias).' },
  e511: { n: 'Espaços 5 ao 11',    f: 728, onde: 'Somente na página principal, entre as notícias.' },
  tv:   { n: 'Últimas de Prudente', f: 728, onde: 'Na página Últimas de Presidente Prudente (3 banners).' },
  q01:  { n: 'Quadrado 01',        f: 300, onde: 'Topo da barra lateral das matérias, junto da foto principal.' },
  q23:  { n: 'Banner 2 do texto',  f: 728, onde: 'Dentro do texto das matérias, depois do 2º parágrafo.' },
  q04:  { n: 'Quadrado 04',        f: 300, onde: 'Página principal e matérias, na barra lateral.' },
  q511: { n: 'Quadrados 5 ao 11',  f: 300, onde: 'Página principal e matérias, na barra lateral.' },
  meio: { n: 'Meio da reportagem', f: 728, onde: 'Dentro do texto das matérias, depois do 4º parágrafo.' },
};
const MAX_RODIZIO = 5;       // anúncios por espaço (media kit)
const WHATS = '18 99741-2154';  // contato de anúncios que consta no media kit do portal
const WHATS_LINK = 'https://wa.me/5518997412154';

/* ---------- cadastro de anunciantes ---------- */
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const luz = hex => { const h = (hex || '#000').replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
const corTexto = fundo => luz(fundo) > 150 ? '#1a1a1a' : '#ffffff';

function seedAnunciantes() {
  const m = (ic, lema, t, sub, cta, c1, c2, ac) => ({ ic, lema, t, sub, cta, c1, c2, ac });
  const base = (id, nome, modelo, espacos) => ({ id, nome, link: '', ativo: true, inicio: '', fim: '', exclusivo: false, espacos, b728: '', b300: '', modelo, demo: true, imp: 0, cli: 0 });
  return [
    base('a1', 'Pão Quente', m('🥖', 'Fornadas fresquinhas a cada 30 minutos', 'Pão quentinho a toda hora!', 'Padaria e confeitaria. Peça pelo WhatsApp.', 'Peça já', '#6b3410', '#c2761e', '#ffd25e'), ['e01', 'e34', 'q01', 'q04', 'meio']),
    base('a2', 'Sorriso Pleno', m('🦷', 'Odontologia com avaliação gratuita', 'Seu sorriso merece cuidado.', 'Clareamento, implantes e ortodontia.', 'Agendar', '#0b5d6b', '#1aa6b7', '#ffffff'), ['e01', 'e02', 'q01', 'q23', 'q511']),
    base('a3', 'Auto Center Mega', m('🚗', 'Revisão completa a partir de R$ 199', 'Seu carro em boas mãos.', 'Mecânica, freios, suspensão e elétrica.', 'Orçamento', '#17171a', '#5a1219', '#ff4040'), ['e01', 'e02', 'e511', 'q04', 'q23', 'tv']),
    base('a4', 'Casa Nova Imóveis', m('🏠', 'Realize o sonho da casa própria', 'Encontre o seu lar.', 'Venda, compra e aluguel na região.', 'Ver imóveis', '#0f2747', '#1f4e8c', '#f2c14e'), ['e34', 'e511', 'q04', 'q511', 'meio', 'tv']),
    base('a5', 'Fit Mais Academia', m('💪', 'Matrícula grátis neste mês', 'Comece hoje, sem desculpas.', 'Musculação, funcional e dança.', 'Matricule-se', '#2b1055', '#6a2fb8', '#c6f432'), ['e02', 'e34', 'e511', 'q01', 'q511', 'meio']),
    base('a6', 'Forno Real Pizzaria', m('🍕', 'Rodízio todos os dias a partir das 18h', 'Pizza de forno a lenha!', 'Delivery e retirada no balcão.', 'Pedir agora', '#7d1414', '#d63a20', '#ffe08a'), ['e34', 'e511', 'q23', 'q04', 'q511', 'tv']),
  ];
}
const Ads = {
  KEY: 'portal.anunciantes.v1',
  load() {
    let raw = localStorage.getItem(this.KEY);
    if (!raw) { this.save(seedAnunciantes()); raw = localStorage.getItem(this.KEY); }
    return JSON.parse(raw);
  },
  save(l) { localStorage.setItem(this.KEY, JSON.stringify(l)); },
  get(id) { return this.load().find(a => a.id === id); },
  upsert(a) { const l = this.load(), i = l.findIndex(x => x.id === a.id); i >= 0 ? l[i] = a : l.push(a); this.save(l); },
  remove(id) { this.save(this.load().filter(a => a.id !== id)); },
  novoId() { return 'a' + Date.now().toString(36); },
  /* situação: ativo, pausado, agendado (ainda não começou) ou vencido */
  situacao(a) {
    if (!a.ativo) return 'pausado';
    const h = hoje();
    if (a.inicio && h < a.inicio) return 'agendado';
    if (a.fim && h > a.fim) return 'vencido';
    return 'ativo';
  },
  /* quem aparece em cada espaço (respeita pausa, período e exclusividade) */
  doEspaco(id) {
    const l = this.load().filter(a => this.situacao(a) === 'ativo' && (a.espacos || []).includes(id));
    const ex = l.filter(a => a.exclusivo);
    return ex.length ? ex.slice(0, 1) : l;
  },
  conta(id, tipo) {
    if (!id || id === 'casa') return;
    const l = this.load(), a = l.find(x => x.id === id); if (!a) return;
    a[tipo] = (a[tipo] || 0) + 1; this.save(l);
  },
};
const embaralha = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- o desenho de cada anúncio ---------- */
const CASAS = [{ house: true, id: 'casa', c1: '#08603F', c2: '#007F4B' }, { house: true, id: 'casa', c1: '#a31438', c2: '#d4274f' }];

function criativo(size, a, { preview = false } = {}) {
  const e = esc, att = preview ? '' : `data-ad data-adid="${e(a.id)}"`;
  if (a.house) {
    const sty = `--c1:${a.c1};--c2:${a.c2}`;
    return size === 728
      ? `<a class="cr c728 house" href="#" ${att} style="${sty}" aria-label="Anuncie aqui"><img src="img/logo-branca.svg" alt="Grande Prudente"><span class="hh">DIVULGUE SUA<br>MARCA AQUI</span><span class="hw">MANDE UM <b>WHATSAPP</b><br>${WHATS}</span></a>`
      : `<a class="cr c300 house" href="#" ${att} style="${sty}" aria-label="Anuncie aqui"><span class="hh">DIVULGUE SUA<br>MARCA AQUI</span><span class="hw">MANDE UM <b>WHATSAPP</b><br>${WHATS}</span><img src="img/logo-branca.svg" alt="Grande Prudente"></a>`;
  }
  const img = size === 728 ? a.b728 : a.b300;
  if (img) return `<a class="cr cimg" href="#" ${att} aria-label="Anúncio: ${e(a.nome)}"><img src="${e(img)}" alt="Anúncio: ${e(a.nome)}"></a>`;
  const m = a.modelo || {}, acfg = corTexto(m.ac || '#ffffff');
  const sty = `--c1:${m.c1 || '#0f2747'};--c2:${m.c2 || '#1f4e8c'};--ac:${m.ac || '#ffd25e'};--acfg:${acfg}`;
  return size === 728
    ? `<a class="cr c728" href="#" ${att} data-ic="${e(m.ic || '')}" style="${sty}" aria-label="Anúncio: ${e(a.nome)}"><span class="ic">${e(m.ic || '★')}</span><span class="tx"><b>${e(a.nome)}</b><i>${e(m.lema || '')}</i></span><span class="bt">${e(m.cta || 'Saiba mais')}</span></a>`
    : `<a class="cr c300" href="#" ${att} data-ic="${e(m.ic || '')}" style="${sty}" aria-label="Anúncio: ${e(a.nome)}"><span class="tp"><span class="ic">${e(m.ic || '★')}</span><b>${e(a.nome)}</b></span><div><h4>${e(m.t || a.nome)}</h4><p>${e(m.sub || '')}</p></div><span class="bt">${e(m.cta || 'Saiba mais')}</span></a>`;
}
/* anúncio avulso em tamanho exato, sem rodízio (prévia no painel e jornal impresso) */
const anuncioFixo = (size, a, preview) => `<div class="slot s${size}">${criativo(size, a, { preview }).replace('class="cr', 'class="cr on')}</div>`;

/* ---------- um espaço publicitário: até 5 anúncios em rodízio ---------- */
let _casa = 0;
function slot(id, cls = '') {
  const sp = SPACES[id]; if (!sp) return '';
  const size = sp.f;
  let lista = embaralha(Ads.doEspaco(id)).slice(0, MAX_RODIZIO);
  const exclusivo = lista.length === 1 && lista[0].exclusivo;
  if (!exclusivo && lista.length < MAX_RODIZIO) lista.push(CASAS[_casa++ % CASAS.length]);  // "divulgue sua marca aqui", como no media kit
  return `<div class="advw ${cls}" data-esp="${id}"><span class="adv-tag">Publicidade</span><div class="slot s${size}" data-rot="0">${lista.map((a, i) => criativo(size, a).replace('class="cr', `class="cr${i === 0 ? ' on' : ''}`)).join('')}</div></div>`;
}

/* ---------- anúncio NATIVO no feed (padrão das grandes plataformas) ----------
   Mesmo formato dos cards de vídeo (9:14), com avatar e nome do anunciante, selo "Patrocinado" e botão de ação.
   A impressão só é contada quando pelo menos metade do card aparece na tela. */
function criativoNativo(a, pos = 0) {
  const e = esc;
  if (a.house) {
    return `<a class="ucard uad house" href="#" data-ad data-adid="casa" data-pos="${pos}" style="--c1:${a.c1};--c2:${a.c2};--ac:#FFCC29;--acfg:#08311f" aria-label="Espaço publicitário: anuncie aqui">
      <div class="uad-top"><span class="uad-av"><img src="img/simbolo.svg" alt=""></span><span class="uad-nm"><b>Grande Prudente</b><small>Espaço publicitário</small></span></div>
      <div class="uad-body"><h3>Divulgue sua marca aqui</h3><p>Sua empresa diante de quem acompanha a cidade todos os dias.</p></div>
      <span class="uad-cta">Falar no WhatsApp <i>›</i></span></a>`;
  }
  const m = a.modelo || {}, sty = `--c1:${m.c1 || '#0f2747'};--c2:${m.c2 || '#1f4e8c'};--ac:${m.ac || '#ffd25e'};--acfg:${corTexto(m.ac || '#ffd25e')}`;
  const img = a.b300 || a.b728 || '';
  return `<a class="ucard uad${img ? ' com-img' : ''}" href="#" data-ad data-adid="${e(a.id)}" data-pos="${pos}" style="${sty}" aria-label="Patrocinado: ${e(a.nome)}">
    ${img ? `<div class="uimg" style="background-image:url('${e(img)}')"></div>` : ''}
    <div class="uad-top"><span class="uad-av">${e(m.ic || '★')}</span><span class="uad-nm"><b>${e(a.nome)}</b><small>Patrocinado</small></span></div>
    <div class="uad-body"><h3>${e(m.t || m.lema || a.nome)}</h3><p>${e(m.sub || m.lema || '')}</p></div>
    <span class="uad-cta">${e(m.cta || 'Saiba mais')} <i>›</i></span></a>`;
}
/* escolhe o anunciante da posição n (rodízio entre os ativos do espaço "tv"; sem anunciante, mostra o espaço da casa) */
function anuncioNativo(n) {
  const l = Ads.doEspaco('tv');
  return criativoNativo(l.length ? l[n % l.length] : CASAS[n % CASAS.length], n);
}
let _uadIO; const _uadContado = new Set();   // uma impressão por anúncio e posição a cada visita (redesenhar a grade não conta de novo)
function contaUad(el) { const k = el.dataset.adid + ":" + (el.dataset.pos || 0); if (_uadContado.has(k)) return; _uadContado.add(k); Ads.conta(el.dataset.adid, "imp"); }
function uadObserva(raiz = document) {
  const novos = raiz.querySelectorAll('.uad[data-adid]:not([data-v])');
  if (!('IntersectionObserver' in window)) { novos.forEach(el => { el.dataset.v = '1'; contaUad(el); }); return; }
  _uadIO ||= new IntersectionObserver((es, ob) => es.forEach(en => { if (en.isIntersecting) { ob.unobserve(en.target); contaUad(en.target); } }), { threshold: .5 });
  novos.forEach(el => { el.dataset.v = '1'; _uadIO.observe(el); });
}

/* ---------- rodízio a cada 3 segundos, contagem e cliques ---------- */
const reduzMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
function contaNovos() {   // conta a primeira exibição de cada espaço recém-desenhado
  document.querySelectorAll('.slot[data-rot]:not([data-v])').forEach(s => { s.dataset.v = '1'; Ads.conta(s.querySelector('.cr.on')?.dataset.adid, 'imp'); });
}
if (!reduzMov) setInterval(() => {
  if (document.hidden) return;
  document.querySelectorAll('.slot[data-rot]').forEach(s => {
    if (s.matches(':hover')) return;
    const cs = s.querySelectorAll('.cr'); if (cs.length < 2) return;
    const i = +s.dataset.rot, j = (i + 1) % cs.length;
    cs[i].classList.remove('on'); cs[j].classList.add('on'); s.dataset.rot = j;
    Ads.conta(cs[j].dataset.adid, 'imp');
  });
}, 3000);
document.addEventListener('click', e => {
  const x = e.target.closest('.stickyad button'); if (x) { x.closest('.stickyad').remove(); return; }
  const ad = e.target.closest('[data-ad]'); if (!ad) return;
  e.preventDefault();
  const id = ad.dataset.adid;
  if (id === 'casa') { window.open(WHATS_LINK, '_blank', 'noopener'); return; }
  Ads.conta(id, 'cli');
  const a = Ads.get(id);
  if (a && a.link) window.open(a.link, '_blank', 'noopener');
});
