/* Busca as notícias do Brasil e do mundo em feeds RSS públicos e grava data/externas.json.
   Uso:  node ferramentas/buscar-externas.js
   Mostra TÍTULO, RESUMO CURTO, IMAGEM e LINK para a matéria original (como um agregador).
   O texto COMPLETO só é guardado para fontes marcadas com textoCompleto: true (hoje, só a Agência Brasil, cujo conteúdo o
   gov.br informa poder ser republicado desde que citada a fonte). Todas as outras (G1, Folha, BBC, DW...) têm direitos reservados.
   "Em alta" = a mesma notícia aparece em 2 ou mais fontes. Sem dependências: só Node 18+. */
const fs = require('fs');
const path = require('path');

const FONTES = [
  // escopo 'brasil'
  { id: 'agbr',   nome: 'Agência Brasil', escopo: 'brasil', url: 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', prioridade: 1, textoCompleto: true },
  { id: 'g1pol',  nome: 'G1',             escopo: 'brasil', url: 'https://g1.globo.com/rss/g1/politica/', prioridade: 2 },
  { id: 'g1eco',  nome: 'G1',             escopo: 'brasil', url: 'https://g1.globo.com/rss/g1/economia/', prioridade: 3 },
  { id: 'folhap', nome: 'Folha',          escopo: 'brasil', url: 'https://feeds.folha.uol.com.br/poder/rss091.xml', prioridade: 4 },
  { id: 'p360',   nome: 'Poder360',       escopo: 'brasil', url: 'https://www.poder360.com.br/feed/', prioridade: 5 },
  // escopo 'mundo'
  { id: 'bbc',    nome: 'BBC News Brasil', escopo: 'mundo', url: 'https://feeds.bbci.co.uk/portuguese/rss.xml', prioridade: 1 },
  { id: 'dw',     nome: 'DW Brasil',       escopo: 'mundo', url: 'https://rss.dw.com/rdf/rss-br-all', prioridade: 2 },
  { id: 'g1mu',   nome: 'G1',              escopo: 'mundo', url: 'https://g1.globo.com/rss/g1/mundo/', prioridade: 3 },
  { id: 'folham', nome: 'Folha',           escopo: 'mundo', url: 'https://feeds.folha.uol.com.br/mundo/rss091.xml', prioridade: 4 },
  { id: 'onu',    nome: 'ONU News',        escopo: 'mundo', url: 'https://news.un.org/feed/subscribe/pt/news/all/rss.xml', prioridade: 5 },
  { id: 'agint',  nome: 'Agência Brasil',  escopo: 'mundo', url: 'https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml', prioridade: 6, textoCompleto: true },
];
/* BBC Brasil e DW misturam notícias do Brasil com as do mundo: o que for claramente do Brasil sai da seção Mundo */
const TERMOS_BR = /\b(lula|bolsonaro|stf|planalto|congresso nacional|bras[ií]lia|haddad|petrobras|boulos|ajuste fiscal|imposto de renda|ibge|anvisa|bndes|pf prende|governo federal|presidente do brasil|no brasil|do brasil|brasileir[oa]s?)\b/i;
const MISTAS = new Set(['bbc', 'dw']);
/* e o contrário: nas fontes do Brasil, notícia claramente do exterior (sem ligação com o Brasil) sai da seção Brasil */
const TERMOS_EXT = /\b(trump|eua|estados unidos|fed|israel|ucr[aâ]nia|r[uú]ssia|china|gaza|putin|netanyahu|europa|alemanha|jap[aã]o|argentina|venezuela|fran[cç]a|reino unido|onu|otan)\b/i;
const LIGA_BR = /\b(brasil|brasileir[oa]s?|lula|stf|congresso|senado|c[aâ]mara|itamaraty)\b/i;
const POR_ESCOPO = 8;          // quantas notícias de cada escopo ficam no arquivo
const MAX_POR_FONTE = 3;       // variedade: no máximo 3 por veículo
const IDADE_MAX_H = 48;        // ignora o que for mais velho que isso
const SAIDA = path.join(__dirname, '..', 'data', 'externas.json');

/* ---------- texto ---------- */
const ENT = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•' };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { try { return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)); } catch { return m; } }
  return ENT[e.toLowerCase()] ?? m;
});
const semTags = s => decode(decode(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const corta = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
const tag = (bloco, nome) => { const m = bloco.match(new RegExp('<' + nome + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + nome + '>', 'i')); return m ? m[1] : ''; };
const attr = (bloco, nome, a) => { const m = bloco.match(new RegExp('<' + nome + '\\s[^>]*?' + a + '="([^"]+)"', 'i')); return m ? decode(m[1]) : ''; };
const urlOk = u => /^https?:\/\//i.test(u || '');

/* a Agência Brasil informa a foto principal numa tag própria: <imagem-destaque> */
function destaqueDe(item) {
  const u = decode(((item.match(/<imagem-destaque>([\s\S]*?)<\/imagem-destaque>/i) || [])[1] || '').trim());
  return urlOk(u) ? u : '';
}
function imagemDe(item) {
  let u = attr(item, 'media:content', 'url') || attr(item, 'media:thumbnail', 'url') || '';
  if (!u) { const m = item.match(/<enclosure\s[^>]*?url="([^"]+)"[^>]*?type="image/i) || item.match(/<enclosure\s[^>]*?type="image[^"]*"[^>]*?url="([^"]+)"/i); if (m) u = decode(m[1]); }
  if (!u) { const m = decode(item).match(/<img[^>]+src=["']([^"']+)["']/i); if (m) u = m[1]; }
  return urlOk(u) ? u : '';
}

/* texto completo (só para fontes com textoCompleto): fica apenas parágrafo, intertítulo, citação, lista e ênfase.
   Imagens, links, scripts e atributos são removidos. */
function corpoLimpo(raw) {
  let h = decode(String(raw || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
  if (!/<p[\s>]/i.test(h)) h = decode(h);                       // há feeds com HTML escapado duas vezes
  h = h.replace(/<(script|style|iframe|object|embed|noscript)[\s\S]*?<\/\1>/gi, ' ')
       .replace(/<img[^>]*>/gi, ' ')
       .replace(/<\/?a(\s[^>]*)?>/gi, '')
       .replace(/<h[1-6][^>]*>/gi, '<h3>').replace(/<\/h[1-6]>/gi, '</h3>')
       .replace(/<(\/?)(p|h3|strong|em|b|i|ul|ol|li|blockquote|br)(\s[^>]*)?>/gi, (m, f, t) => '<' + f + t.toLowerCase() + '>')
       .replace(/<\/?(?!p>|h3>|strong>|em>|b>|i>|ul>|ol>|li>|blockquote>|br>)[a-z][^>]*>/gi, '')
       .replace(/(<p>\s*)?<h3>[^<]*relacionad[^<]*<\/h3>\s*<ul>[\s\S]*?<\/ul>/gi, '')   // "Notícias relacionadas" da própria fonte
       .replace(/(<br>\s*)*(&gt;|>){2}\s*Siga o canal[^<]*/gi, '')   // chamada de divulgação da própria fonte (">> Siga o canal...")
       .replace(/<p>\s*(<strong>\s*<\/strong>|&nbsp;|\s)*<\/p>/gi, '')
       .replace(/\s+/g, ' ').replace(/(<p>\s*)+<p>/gi, '<p>').trim();
  // trava final: qualquer "<" que não abra/feche uma das tags permitidas vira texto (nada de HTML inesperado passa)
  h = h.replace(/<(?!\/?(?:p|h3|strong|em|b|i|ul|ol|li|blockquote|br)>)/gi, '&lt;');
  const texto = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return texto.length >= 200 ? h : '';
}

/* alguns feeds (G1) abrem a descrição com a legenda e o crédito da foto, cada um em sua linha: tira essas linhas curtas do começo */
function resumoSemLegenda(raw) {
  const txt = decode(decode(String(raw || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]+>/g, ' '));
  const linhas = txt.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let i = 0;
  while (i < Math.min(3, linhas.length - 1) && linhas[i].length < 90 && !/[.!?:”"]$/.test(linhas[i])) i++;
  return linhas.slice(i).join(' ').replace(/\s+/g, ' ').trim();
}

function parse(xml, fonte) {
  const itens = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return itens.map((it, i) => {
    const titulo = semTags(tag(it, 'title'));
    let link = semTags(tag(it, 'link')) || attr(it, 'link', 'href');
    const resumoBruto = resumoSemLegenda(tag(it, 'description') || tag(it, 'content:encoded'));
    const d = tag(it, 'pubDate') || tag(it, 'dc:date') || tag(it, 'published');
    const dt = new Date(semTags(d));
    const corpo = fonte.textoCompleto ? corpoLimpo(tag(it, 'content:encoded') || tag(it, 'description')) : '';
    return { titulo, link, resumo: resumoBruto, corpo, data: isNaN(dt) ? null : dt, imagem: destaqueDe(it) || imagemDe(it), pos: i, total: itens.length, fonte };
  }).filter(x => x.titulo && urlOk(x.link));
}

/* ---------- "em alta": mesma notícia em várias fontes ---------- */
const PARADA = new Set('para como mais pela pelo pelas pelos sobre entre depois antes apos ainda desde ate com sem sua seu suas seus que uma uns umas dos das nos nas num numa por esta este isso essa esse foi sao ser tem tinha vai vao ele ela eles elas diz dizem apos contra quando onde sera nova novo novas novos veja saiba entenda'.split(' '));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tokens = t => new Set(norm(t).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !PARADA.has(w)));
function similares(a, b) {
  let comum = 0; a.forEach(w => { if (b.has(w)) comum++; });
  const menor = Math.min(a.size, b.size) || 1;
  return comum >= 3 && comum / menor >= 0.5;
}

/* lê os bytes na codificação certa: cabeçalho HTTP, senão a declaração <?xml encoding=...?>, senão UTF-8 */
function textoDe(buf, contentType) {
  let enc = ((contentType || '').match(/charset=([\w-]+)/i) || [])[1];
  if (!enc) enc = (buf.slice(0, 200).toString('latin1').match(/encoding=["']([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(enc).decode(buf); } catch { return buf.toString('utf8'); }
}

async function baixa(f) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PortalGrandePrudente/1.0)', Accept: 'application/rss+xml, application/xml, text/xml, */*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.ok) return parse(textoDe(Buffer.from(await r.arrayBuffer()), r.headers.get('content-type')), f);
    } catch { /* tenta de novo */ }
    await new Promise(r => setTimeout(r, 1500 * t));
  }
  return null;
}

(async () => {
  const agora = Date.now();
  const resultados = await Promise.all(FONTES.map(async f => ({ f, itens: await baixa(f) })));
  const falhas = resultados.filter(r => !r.itens).map(r => r.f.id);
  if (falhas.length) console.warn('Sem resposta de:', falhas.join(', '));

  const saida = { atualizado: new Date().toISOString(), fontes: FONTES.map(f => ({ id: f.id, nome: f.nome, escopo: f.escopo })), brasil: [], mundo: [] };
  for (const escopo of ['brasil', 'mundo']) {
    let todos = resultados.filter(r => r.f.escopo === escopo && r.itens).flatMap(r => r.itens)
      .filter(x => x.data && (agora - x.data) / 36e5 <= IDADE_MAX_H && (agora - x.data) >= -36e5)
      .filter(x => !(escopo === 'mundo' && MISTAS.has(x.fonte.id) && TERMOS_BR.test(x.titulo)))
      .filter(x => !(escopo === 'brasil' && TERMOS_EXT.test(x.titulo) && !LIGA_BR.test(x.titulo)));
    todos.forEach(x => { x.tk = tokens(x.titulo); });
    // agrupa as mesmas notícias (union-find)
    const pai = todos.map((_, i) => i); const raiz = i => pai[i] === i ? i : (pai[i] = raiz(pai[i]));
    for (let i = 0; i < todos.length; i++) for (let j = i + 1; j < todos.length; j++)
      if (todos[i].fonte.id !== todos[j].fonte.id && similares(todos[i].tk, todos[j].tk)) pai[raiz(j)] = raiz(i);
    const grupos = {}; todos.forEach((x, i) => (grupos[raiz(i)] ||= []).push(x));
    const cartoes = Object.values(grupos).map(g => {
      // representante: o que tem imagem e vem da fonte de maior prioridade
      const rep = [...g].sort((a, b) => (!!b.imagem - !!a.imagem) || (!!b.corpo - !!a.corpo) || (a.fonte.prioridade - b.fonte.prioridade) || (b.data - a.data))[0];
      const fontes = [...new Map(g.map(x => [x.fonte.nome, x.fonte.nome])).values()];
      const idadeH = (agora - rep.data) / 36e5;
      const posicao = Math.max(...g.map(x => 1 - x.pos / Math.max(1, x.total)));   // 1 = no topo do feed
      const score = (fontes.length - 1) * 2 + posicao * 1.2 + Math.max(0, IDADE_MAX_H - idadeH) / IDADE_MAX_H;
      return {
        id: require('crypto').createHash('md5').update(rep.link).digest('hex').slice(0, 10),
        titulo: corta(rep.titulo, 170), resumo: corta(rep.resumo.replace(/^.{0,3}\s*—\s*/, ''), 200), resumoLongo: corta(rep.resumo.replace(/^.{0,3}\s*—\s*/, ''), 600),
        link: rep.link, fonte: rep.fonte.nome, fonteId: rep.fonte.id, escopo,
        data: rep.data.toISOString(), imagem: rep.imagem, corpo: rep.corpo || '',
        alta: fontes.length >= 2, tambem: fontes.filter(n => n !== rep.fonte.nome), score: +score.toFixed(3),
      };
    }).sort((a, b) => b.score - a.score);
    // escolhe com variedade (máx. por fonte)
    const cont = {}; const escolhidos = [];
    for (const c of cartoes) { if ((cont[c.fonteId] || 0) >= MAX_POR_FONTE) continue; cont[c.fonteId] = (cont[c.fonteId] || 0) + 1; escolhidos.push(c); if (escolhidos.length >= POR_ESCOPO) break; }
    saida[escopo] = escolhidos;
  }
  // a mesma notícia nunca aparece nas duas seções
  const tk = x => tokens(x.titulo + ' ' + (x.resumo || '').slice(0, 0));
  const doMundo = saida.mundo.map(tk);
  saida.brasil = saida.brasil.filter(b => { const t = tk(b); return !doMundo.some(m => similares(t, m)); });
  fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
  fs.writeFileSync(SAIDA, JSON.stringify(saida, null, 1));
  console.log(`ok: ${saida.brasil.length} do Brasil, ${saida.mundo.length} do mundo (${[...saida.brasil, ...saida.mundo].filter(x => x.alta).length} em alta). Arquivo: ${SAIDA}`);
})();
