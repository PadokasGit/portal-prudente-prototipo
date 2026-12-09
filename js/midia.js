/* Mídia (vídeos e fotos) e o cadastro das "Últimas de Presidente Prudente".
   No protótipo, vídeos e fotos enviados ficam guardados no próprio navegador (IndexedDB), porque o
   localStorage não comporta vídeo. No sistema real, os arquivos vão para o Supabase Storage e o
   banco guarda só o endereço: as funções abaixo (salvar, url, remover) é que seriam trocadas. */

const Midia = {
  _db: null, _urls: {},
  db() {
    return this._db || (this._db = new Promise((ok, no) => {
      const r = indexedDB.open('portal-midia', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('b');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    }));
  },
  async _tx(modo, fn) {
    const d = await this.db();
    return new Promise((ok, no) => { const t = d.transaction('b', modo), r = fn(t.objectStore('b')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  },
  async salvar(blob) {
    const ref = 'idb:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    await this._tx('readwrite', s => s.put(blob, ref)); return ref;
  },
  ler(ref) { return this._tx('readonly', s => s.get(ref)); },
  async remover(ref) { if (ref && ref.startsWith('idb:')) { await this._tx('readwrite', s => s.delete(ref)); delete this._urls[ref]; } },
  /* endereço que o navegador consegue abrir: refs "idb:" viram um link temporário; o resto passa direto */
  async url(ref) {
    if (!ref) return '';
    if (!ref.startsWith('idb:')) return ref;
    if (this._urls[ref]) return this._urls[ref];
    const b = await this.ler(ref); return b ? (this._urls[ref] = URL.createObjectURL(b)) : '';
  },
  /* preenche todo elemento com data-m="ref": <img>/<video> ganham src, os demais ganham background-image */
  hidrata(raiz = document) {
    raiz.querySelectorAll('[data-m]').forEach(el => {
      const ref = el.dataset.m; if (!ref || el.dataset.ok === ref) return; el.dataset.ok = ref;
      this.url(ref).then(u => {
        if (!u) { el.dispatchEvent(new Event('error')); return; }
        if (/^(IMG|VIDEO|SOURCE)$/.test(el.tagName)) el.src = u; else el.style.backgroundImage = `url("${u}")`;
      }).catch(() => el.dispatchEvent(new Event('error')));
    });
  },
  /* foto do celular (às vezes 12 MP): reduz para a tela e converte em JPEG leve */
  async reduzirImagem(file, max = 1400, q = .82) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(bmp, 0, 0, cv.width, cv.height);
    return new Promise(res => cv.toBlob(res, 'image/jpeg', q));
  },
  /* quadro do vídeo para servir de capa (se o navegador conseguir ler o arquivo) */
  capaDoVideo(file) {
    return new Promise(res => {
      const v = document.createElement('video'), u = URL.createObjectURL(file); let fim = false;
      const acaba = b => { if (fim) return; fim = true; URL.revokeObjectURL(u); res(b); };
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
      v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
      v.onseeked = () => {
        const w = Math.min(720, v.videoWidth || 720), h = Math.round(w * (v.videoHeight || 1280) / (v.videoWidth || 720));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(v, 0, 0, w, h);
        cv.toBlob(b => acaba(b), 'image/jpeg', .8);
      };
      v.onerror = () => acaba(null); setTimeout(() => acaba(null), 9000);
    });
  },
};

/* ---------- vídeo: reconhece YouTube, Vimeo e arquivo direto (MP4/WebM) ---------- */
const Video = {
  ler(texto) {
    const t = (texto || '').trim(); if (!/^https?:\/\//i.test(t)) return null;
    let m = t.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/i);
    if (m) return { tipo: 'youtube', ref: m[1] };
    m = t.match(/vimeo\.com\/(?:video\/)?(\d{5,})/i);
    if (m) return { tipo: 'vimeo', ref: m[1] };
    return { tipo: 'url', ref: t };
  },
  capaAuto(v) { return v && v.tipo === 'youtube' ? `https://img.youtube.com/vi/${v.ref}/hqdefault.jpg` : ''; },
  rotulo(v) { return !v ? '' : v.tipo === 'youtube' ? 'YouTube' : v.tipo === 'vimeo' ? 'Vimeo' : v.tipo === 'url' ? 'Link do vídeo' : 'Arquivo enviado'; },
  html(v, auto = false) {
    if (!v) return '';
    if (v.tipo === 'youtube') return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.ref)}?rel=0${auto ? '&autoplay=1' : ''}" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
    if (v.tipo === 'vimeo') return `<iframe src="https://player.vimeo.com/video/${encodeURIComponent(v.ref)}${auto ? '?autoplay=1' : ''}" title="Vídeo" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    return `<video controls playsinline preload="metadata" ${auto ? 'autoplay' : ''} data-m="${esc(v.ref)}"></video>`;
  },
};

/* ---------- Últimas de Presidente Prudente ---------- */
const Ultimas = {
  KEY: 'portal.ultimas.v1',
  load() {
    let raw = localStorage.getItem(this.KEY);
    if (raw === null) { this.save(SEED_ULTIMAS()); raw = localStorage.getItem(this.KEY); }
    return JSON.parse(raw);
  },
  save(l) { localStorage.setItem(this.KEY, JSON.stringify(l)); },
  publicadas() {
    const agora = Date.now();
    return this.load().filter(u => u.status === 'publicado' && new Date(u.data).getTime() <= agora).sort((a, b) => new Date(b.data) - new Date(a.data));
  },
  get(id) { return this.load().find(u => u.id === id); },
  upsert(u) { const l = this.load(), i = l.findIndex(x => x.id === u.id); if (i >= 0) l[i] = u; else l.push(u); this.save(l); },
  async remover(id) {
    const u = this.get(id); this.save(this.load().filter(x => x.id !== id));
    if (u) for (const r of [u.capa, u.video && u.video.tipo === 'arquivo' ? u.video.ref : '', ...(u.fotos || [])]) await Midia.remover(r);
  },
  view(id) { const l = this.load(), u = l.find(x => x.id === id); if (u) { u.views = (u.views || 0) + 1; this.save(l); } },
  nextId() { return Math.max(0, ...this.load().map(u => u.id)) + 1; },
  tipo: u => u.video ? 'video' : (u.fotos && u.fotos.length ? 'fotos' : 'texto'),
  capa: u => u.capa || (u.fotos && u.fotos[0]) || Video.capaAuto(u.video) || '',
};

function SEED_ULTIMAS() {
  const h = n => new Date(Date.now() - n * 3600e3).toISOString();
  const foto = (s, w = 900, hh = 1400) => `https://picsum.photos/seed/${s}/${w}/${hh}`;
  const MP4 = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
  const v = { tipo: 'url', ref: MP4 };
  const base = { status: 'publicado', demo: true, views: 0 };
  return [
    { ...base, id: 1, titulo: 'Movimento intenso no Calçadão nesta manhã', texto: 'Comércio abriu cedo e o centro já tem grande circulação de pessoas.', local: 'Centro', data: h(.3), video: v, fotos: [], capa: foto('ult1'), views: 312 },
    { ...base, id: 2, titulo: 'Pôr do sol colore o céu no Parque do Povo', texto: 'Quem passou pelo parque no fim da tarde registrou o espetáculo.', local: 'Parque do Povo', data: h(1), video: null, fotos: [foto('ult2a'), foto('ult2b'), foto('ult2c'), foto('ult2d')], capa: '', views: 540 },
    { ...base, id: 3, titulo: 'Chuva forte deixa cruzamento alagado na zona norte', texto: 'Motoristas precisaram desviar. A Defesa Civil acompanha a situação.', local: 'Zona Norte', data: h(2), video: v, fotos: [], capa: foto('ult3'), views: 890 },
    { ...base, id: 4, titulo: 'Trânsito lento na avenida após acidente sem vítimas', texto: 'Dois veículos se envolveram em colisão. Quem passa pelo local deve ter atenção e paciência. Atualizamos assim que houver novidades.', local: 'Av. Washington Luís', data: h(2.5), video: null, fotos: [], capa: '', views: 205 },
    { ...base, id: 5, titulo: 'Time da cidade faz treino aberto antes do clássico', texto: 'Torcedores acompanharam a preparação e levaram faixas ao estádio.', local: 'Estádio', data: h(4), video: v, fotos: [], capa: foto('ult5'), views: 421 },
    { ...base, id: 6, titulo: 'Feira de artesanato reúne famílias no fim de semana', texto: 'Mais de 60 expositores, música ao vivo e área de alimentação.', local: 'Praça Central', data: h(5), video: null, fotos: [foto('ult6a'), foto('ult6b'), foto('ult6c')], capa: '', views: 177 },
    { ...base, id: 7, titulo: 'Movimento é grande no terminal rodoviário', texto: 'Véspera de feriado leva centenas de passageiros ao local.', local: 'Terminal Rodoviário', data: h(7), video: v, fotos: [], capa: foto('ult7'), views: 366 },
    { ...base, id: 8, titulo: 'Último dia: inscrições terminam hoje às 17h', texto: 'Interessados devem se apresentar com documento de identificação.', local: 'Prefeitura', data: h(9), video: null, fotos: [], capa: '', views: 98 },
  ];
}
