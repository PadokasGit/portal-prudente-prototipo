/* Camada de dados do portal. Hoje usa localStorage; para produção, troque
   as funções load/save por chamadas ao Supabase (mesma forma de dados). */
const CATS = [
  { slug: 'local', nome: 'Local', cor: '#007F4B' },
  { slug: 'geral', nome: 'Geral', cor: '#373435' },
  { slug: 'policia', nome: 'Polícia', cor: '#1d4ed8' },
  { slug: 'regiao', nome: 'Região', cor: '#7c3aed' },
  { slug: 'politica', nome: 'Política', cor: '#c2410c' },
  { slug: 'saude', nome: 'Saúde', cor: '#0891b2' },
  { slug: 'esportes', nome: 'Esportes', cor: '#f2b705' },
  { slug: 'entretenimento', nome: 'Entretenimento', cor: '#db2777' },
  { slug: 'edital', nome: 'Edital', cor: '#64748b' },
];
const catBy = s => CATS.find(c => c.slug === s) || CATS[1];

const Store = {
  KEY: 'portal.materias.v2',
  load() {
    let raw = localStorage.getItem(this.KEY);
    if (!raw) { this.save(SEED()); raw = localStorage.getItem(this.KEY); }
    return JSON.parse(raw);
  },
  save(list) { localStorage.setItem(this.KEY, JSON.stringify(list)); },
  publicadas() {
    const now = Date.now();
    return this.load().filter(m => m.status === 'publicado' && new Date(m.data).getTime() <= now)
      .sort((a, b) => new Date(b.data) - new Date(a.data));
  },
  get(id) { return this.load().find(m => m.id === id); },
  upsert(m) {
    const l = this.load(); const i = l.findIndex(x => x.id === m.id);
    if (i >= 0) l[i] = m; else l.push(m);
    this.save(l);
  },
  remove(id) { this.save(this.load().filter(m => m.id !== id)); },
  view(id) { const l = this.load(); const m = l.find(x => x.id === id); if (m) { m.views = (m.views || 0) + 1; this.save(l); } },
  nextId() { return Math.max(10000, ...this.load().map(m => m.id)) + 1; },
  /* modo de teste: troca as matérias por dados reais (guardando as de antes) e volta quando quiser */
  BAK: 'portal.materias.v2.antes-do-teste',
  emTeste() { return localStorage.getItem(this.BAK) !== null; },
  usarDeTeste(lista) {
    if (!this.emTeste()) localStorage.setItem(this.BAK, JSON.stringify(this.load()));
    this.save(lista);
  },
  voltarDoTeste() {
    const b = localStorage.getItem(this.BAK); if (b === null) return;
    localStorage.setItem(this.KEY, b); localStorage.removeItem(this.BAK);
  },
};

const slugify = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtData = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
const fmtHora = d => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function quando(d) {
  const min = Math.round((Date.now() - new Date(d)) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  if (min < 2880) return 'ontem';
  return fmtData(d);
}
/* Sanitizador por LISTA DE PERMITIDOS: só as tags abaixo sobrevivem e nenhum atributo é mantido, exceto o endereço
   de links (http, https ou mailto). Tags desconhecidas são "abertas" (o texto fica, a tag some); script, estilo, formulário,
   iframe etc. são descartados inteiros. O texto é lido num documento inerte (DOMParser), então nada executa durante a limpeza. */
const HTML_OK = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'DIV', 'SPAN']);
const HTML_DESCARTA = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'SVG', 'MATH', 'LINK', 'META', 'BASE', 'TITLE', 'HEAD']);
function urlSegura(v) {
  const u = String(v || '').replace(/[\u0000- \u007f-\u009f]+/g, '');   // tira espaços e caracteres de controle usados para disfarçar o esquema
  return /^(https?:|mailto:)/i.test(u) ? u : '';
}
function limpaHtml(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const dest = document.implementation.createHTMLDocument('');
  const saida = dest.createElement('div');
  const copia = (de, para) => {
    de.childNodes.forEach(n => {
      if (n.nodeType === 3) { para.appendChild(dest.createTextNode(n.nodeValue)); return; }   // texto
      if (n.nodeType !== 1) return;                                                           // comentários etc. somem
      const tag = n.nodeName.toUpperCase();
      if (HTML_DESCARTA.has(tag)) return;
      if (!HTML_OK.has(tag)) { copia(n, para); return; }                                      // tag desconhecida: fica só o conteúdo
      const el = dest.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const h = urlSegura(n.getAttribute('href'));
        if (h) { el.setAttribute('href', h); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer nofollow'); }
      }
      copia(n, el); para.appendChild(el);
    });
  };
  copia(doc.body, saida);
  return saida.innerHTML;
}
/* valida e limpa um registro de matéria vindo de fora (backup importado). Devolve null se não servir. */
function materiaSegura(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const txt = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
  const id = Number(m.id), titulo = txt(m.titulo, 300).trim();
  if (!Number.isFinite(id) || !titulo) return null;
  const dt = new Date(m.data);
  const img = typeof m.imagem === 'string' ? m.imagem.trim() : '';
  const imgOk = /^https?:\/\//i.test(img) || /^img\/[\w./-]+$/i.test(img) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(img);
  return {
    ...m,   // mantém campos extras usados pelo portal, mas os conhecidos abaixo são sempre revalidados
    id, titulo,
    subtitulo: txt(m.subtitulo, 500), autor: txt(m.autor, 120),
    categoria: CATS.some(c => c.slug === m.categoria) ? m.categoria : 'geral',
    status: m.status === 'rascunho' ? 'rascunho' : 'publicado',
    destaque: !!m.destaque,
    views: Number.isFinite(+m.views) && +m.views >= 0 ? Math.floor(+m.views) : 0,
    data: isNaN(dt) ? new Date().toISOString() : dt.toISOString(),
    imagem: imgOk ? img : '',
    url: /^https?:\/\//i.test(m.url || '') ? m.url : '',
    corpo: limpaHtml(m.corpo),
  };
}
const resumo = m => m.subtitulo || (m.corpo || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) + '…';
const tempoLeitura = m => Math.max(1, Math.round((m.corpo || '').replace(/<[^>]+>/g, ' ').split(/\s+/).length / 200));

function SEED() {
  const h = n => new Date(Date.now() - n * 3600e3).toISOString();
  const p = (...t) => t.map(x => `<p>${x}</p>`).join('');
  const L = 'Texto de exemplo para demonstrar o layout. Substitua pelas suas matérias reais no painel.';
  const rows = [
    ['Consumo de energia elétrica bate recorde e preocupa com calor intenso', 'Setor elétrico pede uso consciente nos horários de pico enquanto a região enfrenta onda de calor.', 'geral', 1, true],
    ['Prefeitura anuncia novo calendário de obras para os bairros da zona sul', 'Intervenções incluem recapeamento, drenagem e iluminação em LED.', 'local', 2],
    ['Polícia Ambiental apreende animais silvestres em operação na região', 'Ação conjunta resgatou aves e répteis mantidos em cativeiro irregular.', 'policia', 3],
    ['Unidades de saúde ampliam horário de vacinação contra a gripe', 'Postos funcionarão até as 19h durante a próxima semana.', 'saude', 4],
    ['Time da cidade vence clássico e assume a liderança do campeonato', 'Gol nos acréscimos garantiu a vitória por 2 a 1 diante da torcida.', 'esportes', 5],
    ['Câmara aprova projeto que cria programa de incentivo ao primeiro emprego', 'Texto segue agora para sanção do Executivo municipal.', 'politica', 6],
    ['Festival de música reúne artistas locais no fim de semana', 'Programação gratuita começa sexta-feira na praça central.', 'entretenimento', 7],
    ['Cidades vizinhas formam consórcio para tratar resíduos sólidos', 'Acordo deve reduzir custos e ampliar a coleta seletiva.', 'regiao', 8],
    ['Edital abre inscrições para processo seletivo com 120 vagas', 'Há oportunidades para níveis fundamental, médio e superior.', 'edital', 9],
    ['Operação prende suspeitos de furto a comércios no centro', 'Imagens de câmeras de segurança ajudaram na identificação.', 'policia', 11],
    ['Nova ciclovia liga o campus universitário ao centro da cidade', 'Trecho de 6 km tem sinalização e pontos de apoio.', 'local', 13],
    ['Especialistas orientam como se proteger da baixa umidade do ar', 'Hidratação e evitar exercícios ao meio-dia estão entre as dicas.', 'saude', 15],
    ['Clube anuncia reforços para a próxima temporada', 'Três contratações foram confirmadas nesta semana.', 'esportes', 20],
    ['Vereadores debatem reajuste do transporte coletivo', 'Audiência pública está marcada para a próxima quinta.', 'politica', 26],
    ['Hospital regional recebe novos leitos de UTI e amplia atendimento', 'Investimento permite atender mais 40 pacientes por mês.', 'saude', 30],
    ['Prefeitura abre consulta pública sobre o plano de mobilidade urbana', 'Moradores podem opinar até o fim do mês pelo site e presencialmente.', 'local', 32],
    ['Rodovia terá interdição parcial para obras de duplicação', 'Motoristas devem seguir desvios sinalizados durante a semana.', 'regiao', 34],
    ['Jovem talento da cidade é convocado para seleção de base', 'Atleta de 16 anos treina no clube desde os 9.', 'esportes', 36],
    ['Mostra de cinema gratuita ocupa o teatro municipal', 'Sessões diárias com debates e presença de diretores.', 'entretenimento', 38],
    ['Justiça determina reintegração de posse em área urbana', 'Decisão atinge 30 famílias e prevê acompanhamento social.', 'geral', 40],
    ['Polícia Militar reforça patrulhamento em escolas', 'Ação acompanha o retorno às aulas na rede estadual.', 'policia', 42],
    ['Prefeito sanciona lei que garante isenção de IPTU a idosos', 'Benefício vale para imóvel único com renda de até três salários.', 'politica', 44],
    ['Aniversário da cidade terá shows e queima de fogos silenciosa', 'Programação reúne atrações regionais por três dias.', 'entretenimento', 46],
    ['Campanha de doação de sangue atinge meta em tempo recorde', 'Hemocentro agradece e pede novas doações para o feriado.', 'saude', 48],
    ['Concurso público tem inscrições prorrogadas até sexta', 'Prazo foi estendido após pedidos de candidatos.', 'edital', 50],
    ['Chuva forte causa alagamentos em pontos da zona norte', 'Defesa Civil monitora áreas de risco e orienta moradores.', 'local', 52],
    ['Equipe local conquista o título regional de vôlei', 'Final foi decidida no tie-break diante de ginásio lotado.', 'esportes', 54],
    ['Produtores rurais discutem estratégias para a safra de verão', 'Encontro reuniu técnicos e cooperativas da região.', 'regiao', 56],
    ['Operação desarticula esquema de golpes por aplicativo', 'Vítimas foram enganadas com falsas ofertas de emprego.', 'policia', 58],
    ['Câmara realiza audiência sobre o orçamento do próximo ano', 'População pode enviar sugestões até quarta-feira.', 'politica', 60],
    ['Livro sobre a história da cidade ganha lançamento na biblioteca', 'Autor reuniu fotos inéditas do século passado.', 'entretenimento', 62],
    ['Vigilância sanitária alerta para casos de dengue na região', 'Eliminar focos de água parada continua sendo a principal medida.', 'saude', 64],
  ];
  return rows.map(([titulo, subtitulo, cat, hrs, destaque], i) => ({
    id: 10468 - i, titulo, subtitulo, categoria: cat, autor: 'Redação', imagem: 'https://picsum.photos/seed/prudente'+(10468 - i)+'/1200/750',
    corpo: p(L, 'Este é o segundo parágrafo da matéria, com o espaçamento e a largura de linha pensados para leitura confortável no celular e no computador.') + '<h2>Intertítulo de exemplo</h2>' + p(L),
    data: h(hrs), status: 'publicado', destaque: !!destaque, views: Math.floor(Math.random() * 900) + 40 * (14 - i),
  }));
}
