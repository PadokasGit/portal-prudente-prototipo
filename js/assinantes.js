/* Assinantes (gratuito): quem quer receber alerta de última hora e/ou o jornal em PDF todo dia.
   No protótipo a lista fica no navegador. No sistema real vai para o banco (Supabase) e o envio por
   WhatsApp/e-mail passa a ser feito por um servidor. Guardamos o consentimento (LGPD) e a data. */

const PORTAL_URL = 'https://grandeprudente.com.br';   // troque pelo endereço real quando o portal for ao ar

const Assinantes = {
  KEY: 'portal.assinantes.v1',
  load() {
    let raw = localStorage.getItem(this.KEY);
    if (raw === null) { this.save(SEED_ASSINANTES()); raw = localStorage.getItem(this.KEY); }
    return JSON.parse(raw);
  },
  save(l) { localStorage.setItem(this.KEY, JSON.stringify(l)); },
  /* reconhece e-mail ou WhatsApp brasileiro (DDD + 9 + 8 dígitos) */
  parse(t) {
    t = (t || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return { canal: 'email', valor: t.toLowerCase() };
    let d = t.replace(/\D/g, ''); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    return /^[1-9]\d9\d{8}$/.test(d) ? { canal: 'whatsapp', valor: d } : null;
  },
  fmt(a) { return a.canal === 'whatsapp' ? `(${a.valor.slice(0, 2)}) ${a.valor.slice(2, 7)}-${a.valor.slice(7)}` : a.valor; },
  add({ nome, contato, alertas, jornal, origem }) {
    const c = this.parse(contato); if (!c) return { erro: 'contato' };
    if (!alertas && !jornal) return { erro: 'escolha' };
    const l = this.load(), ja = l.find(x => x.valor === c.valor);
    if (ja) { ja.alertas = ja.alertas || alertas; ja.jornal = ja.jornal || jornal; if (nome && !ja.nome) ja.nome = nome; this.save(l); return { ok: true, repetido: true }; }
    l.push({ id: Math.max(0, ...l.map(x => x.id)) + 1, nome: (nome || '').trim().slice(0, 60), canal: c.canal, valor: c.valor, alertas: !!alertas, jornal: !!jornal, origem: origem || 'portal', data: new Date().toISOString(), consentimento: true });
    this.save(l); return { ok: true };
  },
  remove(id) { this.save(this.load().filter(x => x.id !== id)); },
};

function SEED_ASSINANTES() {
  const h = n => new Date(Date.now() - n * 3600e3).toISOString();
  const d = (id, nome, canal, valor, alertas, jornal, origem, hrs) => ({ id, nome, canal, valor, alertas, jornal, origem, data: h(hrs), consentimento: true, demo: true });
  return [
    d(1, 'Exemplo Um', 'whatsapp', '18900000001', true, true, 'home', 3),
    d(2, 'Exemplo Dois', 'email', 'exemplo2@example.com', true, false, 'ultimas', 20),
    d(3, '', 'whatsapp', '18900000003', false, true, 'materia', 30),
    d(4, 'Exemplo Quatro', 'email', 'exemplo4@example.com', true, true, 'home', 55),
    d(5, 'Exemplo Cinco', 'whatsapp', '18900000005', true, false, 'materia', 120),
  ];
}
