/* "Brasil e Mundo": notícias de outros veículos, em alta hoje, vindas de data/externas.json
   (gerado por ferramentas/buscar-externas.js). Mostra só título, resumo curto, foto e LINK para a matéria original.
   Nada é copiado por inteiro, e tudo abre no site de origem. As matérias locais continuam sendo as do painel. */
const Externas = {
  MOSTRAR_FOTOS: true,   // desligue (false) se algum veículo não permitir o uso da foto
  _p: null,
  load() {
    return this._p ||= fetch('data/externas.json?h=' + Math.floor(Date.now() / 36e5))
      .then(r => (r.ok ? r.json() : null))
      .then(d => {   // só entram itens com link http(s): nada de "javascript:" ou outros esquemas
        if (!d) return null;
        ['brasil', 'mundo'].forEach(k => { d[k] = (Array.isArray(d[k]) ? d[k] : []).filter(x => x && typeof x.titulo === 'string' && this.ok(x.link)); });
        return d;
      })
      .catch(() => null);
  },
  ok(u) { return /^https?:\/\//i.test(u || ''); },
  hora(iso) {
    const d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  },
  foto(x, cls) {
    return this.MOSTRAR_FOTOS && this.ok(x.imagem)
      ? `<img class="${cls}" src="${esc(x.imagem)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  },
  meta(x) {
    return `<span class="xt-meta"><b class="xt-fonte">${esc(x.fonte)}</b><span>${esc(quando(x.data))}</span>${x.alta ? '<span class="xt-alta">🔥 Em alta</span>' : ''}</span>`;
  },
  /* linha compacta (página inicial) */
  linha(x) {
    return `<a class="xt-it" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer nofollow">
      <span class="xt-ph">${this.foto(x, 'xt-th') || `<b class="xt-ini">${esc((x.fonte || '?')[0])}</b>`}</span>
      <span class="xt-tx">${this.meta(x)}<h4>${esc(x.titulo)}</h4></span></a>`;
  },
  /* cartão (página própria) */
  cartao(x) {
    const tb = (x.tambem || []).length ? `<small class="xt-tb">Também em: ${x.tambem.map(esc).join(', ')}</small>` : '';
    return `<a class="xt-card" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer nofollow">
      <span class="xt-img">${this.foto(x, 'xt-cimg') || '<i class="xt-sem">🌐</i>'}<em class="xt-esc ${x.escopo}">${x.escopo === 'brasil' ? 'Brasil' : 'Mundo'}</em></span>
      <span class="xt-body">${this.meta(x)}<h3>${esc(x.titulo)}</h3>${x.resumo ? `<p>${esc(x.resumo)}</p>` : ''}${tb}
      <span class="xt-ler">Ler em ${esc(x.fonte)} ↗</span></span></a>`;
  },
  aviso: '<p class="xt-aviso">Conteúdo de terceiros, exibido em forma de chamada. Os direitos pertencem aos veículos citados, e a matéria completa abre no site de origem. As matérias do Grande Prudente, produzidas pela nossa redação, são as locais.</p>',

  /* seção na página inicial */
  async montaHome() {
    const alvo = document.getElementById('ext-home'); if (!alvo) return;
    const d = await this.load();
    if (!d || !(d.brasil || []).length || !(d.mundo || []).length || !document.body.contains(alvo)) return;
    const col = (titulo, cls, l) => `<div class="xt-col ${cls}"><h3><span>${titulo}</span></h3>${l.slice(0, 5).map(x => this.linha(x)).join('')}</div>`;
    alvo.innerHTML = `<div class="xt-head"><div><h2><span class="xt-globo">🌐</span> Brasil e Mundo</h2>
        <p>O que está em alta hoje nos principais veículos. Você lê a matéria completa no site de origem.</p></div>
        <a class="xt-todas" href="#/mundo">Ver todas →</a></div>
      <div class="xt-cols">${col('Brasil', 'br', d.brasil)}${col('Mundo', 'mu', d.mundo)}</div>
      <p class="xt-rodape">Atualizado às ${this.hora(d.atualizado)} · Fontes: ${[...new Set((d.fontes || []).map(f => f.nome))].map(esc).join(', ')}</p>`;
    alvo.hidden = false;
  },

  /* página própria: #/mundo */
  async pagina(app, filtro = 'todos') {
    document.title = 'Brasil e Mundo — Portal Grande Prudente';
    app.innerHTML = '<div class="cathead sem-fundo" style="--c:#0f2747"><small>Brasil e Mundo</small><h1>Em alta no Brasil e no mundo</h1><p>Os assuntos do dia nos principais veículos, reunidos em um só lugar.</p></div><div class="empty">Carregando…</div>';
    const d = await this.load();
    if (!d) { app.querySelector('.empty').textContent = 'Não foi possível carregar as notícias agora. Tente novamente em instantes.'; return; }
    const todas = [...d.brasil, ...d.mundo].sort((a, b) => (b.alta - a.alta) || (b.score - a.score));
    const lista = filtro === 'brasil' ? d.brasil : filtro === 'mundo' ? d.mundo : todas;
    const aba = (k, t, n) => `<button data-t="${k}" class="${filtro === k ? 'on' : ''}">${t} · ${n}</button>`;
    app.innerHTML = `<div class="cathead sem-fundo" style="--c:#0f2747"><small>Brasil e Mundo</small><h1>Em alta no Brasil e no mundo</h1><p>Os assuntos do dia nos principais veículos, reunidos em um só lugar. Atualizado às ${this.hora(d.atualizado)}.</p></div>
      <div class="uchips">${aba('todos', 'Tudo', todas.length)}${aba('brasil', '🇧🇷 Brasil', d.brasil.length)}${aba('mundo', '🌍 Mundo', d.mundo.length)}</div>
      <div class="xt-grid">${lista.map(x => this.cartao(x)).join('')}</div>${this.aviso}`;
    app.querySelectorAll('.uchips [data-t]').forEach(b => b.onclick = () => this.pagina(app, b.dataset.t));
  },
};
