/* Painel: assinantes (alerta de última hora e jornal em PDF) + compositor de alerta. */

const fAs = { q: '', canal: 'todos', pref: 'todos' };
const rotOrigem = { home: 'Página inicial', ultimas: 'Últimas da cidade', materia: 'Fim de uma matéria', portal: 'Portal' };

function telaAssinantes() {
  const todos = Assinantes.load().sort((a, b) => new Date(b.data) - new Date(a.data));
  const alertas = todos.filter(a => a.alertas), jornal = todos.filter(a => a.jornal);
  const sete = todos.filter(a => Date.now() - new Date(a.data) < 7 * 864e5).length;
  const zap = alertas.filter(a => a.canal === 'whatsapp').length, mail = alertas.filter(a => a.canal === 'email').length;
  shell('assinantes', `
    <div class="head"><div><h1>Assinantes</h1><p>Quem quer receber alerta de última hora e o jornal em PDF todo dia. Cadastro gratuito, feito no portal.</p></div>
      <div class="acts"><button class="btn ghost" id="as-csv">⭳ Baixar lista (CSV)</button></div></div>
    <div class="stats">
      <div class="stat" style="--c:#007F4B"><small>Assinantes</small><b>${todos.length}</b></div>
      <div class="stat" style="--c:#f2b705"><small>⚡ Alertas</small><b>${alertas.length}</b></div>
      <div class="stat" style="--c:#1d4ed8"><small>📰 Jornal em PDF</small><b>${jornal.length}</b></div>
      <div class="stat" style="--c:#db2777"><small>Novos em 7 dias</small><b>${sete}</b></div>
    </div>
    <div class="dash"><div class="col" style="display:grid;gap:22px;align-content:start">
      <div class="filters"><input id="aq" type="search" placeholder="Buscar nome, WhatsApp ou e-mail…" value="${esc(fAs.q)}" aria-label="Buscar assinante">
        <div class="chips">${[['todos', 'Todos'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail']].map(([k, t]) => `<button class="chip ${fAs.canal === k ? 'on' : ''}" data-ac="${k}">${t}</button>`).join('')}</div>
        <div class="chips">${[['todos', 'Tudo'], ['alertas', '⚡ Alertas'], ['jornal', '📰 Jornal']].map(([k, t]) => `<button class="chip ${fAs.pref === k ? 'on' : ''}" data-ap="${k}">${t}</button>`).join('')}</div></div>
      <div class="card2 list" id="alst"></div>
    </div><div style="display:grid;gap:22px;align-content:start">
      <div class="card2"><h2>⚡ Compor alerta de última hora</h2>
        <label class="lb" for="al-s">Escolha o assunto</label><select id="al-s" class="sel"></select>
        <label class="lb" for="al-m">Mensagem</label><textarea id="al-m" rows="5" class="ta"></textarea>
        <p class="hint">Vai para <b>${zap}</b> no WhatsApp e <b>${mail}</b> por e-mail (quem marcou alertas).</p>
        <div class="acts" style="margin-top:12px"><button class="btn grad sm" id="al-cp">Copiar mensagem</button><a class="btn ghost sm" id="al-wa" target="_blank" rel="noopener">Abrir no WhatsApp</a><a class="btn ghost sm" id="al-em">Abrir e-mail</a></div>
        <p class="hint" style="margin-top:12px">Por enquanto o envio é manual: você copia a mensagem e dispara. O envio automático para toda a lista entra quando ligarmos o servidor (WhatsApp Business e e-mail).</p></div>
      <div class="card2"><h2>📰 Jornal em PDF todo dia</h2>
        <p class="hint" style="margin:0"><b>${jornal.length}</b> pessoa(s) querem receber o jornal do dia. Com o servidor ligado, o jornal é gerado e enviado a elas automaticamente, na hora que você definir. Hoje o PDF é gerado na tela <button class="lnk" data-go="jornal" style="padding:0">Jornal impresso</button>.</p></div>
      <div class="card2"><h2>Sobre os dados</h2>
        <p class="hint" style="margin:0">Cada cadastro guarda a data e o aceite do leitor, como pede a LGPD. Os 5 contatos marcados como “exemplo” são de demonstração e podem ser excluídos.</p></div>
    </div></div>`);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));

  const filtrados = () => todos.filter(a => (fAs.canal === 'todos' || a.canal === fAs.canal) && (fAs.pref === 'todos' || a[fAs.pref])
    && ((a.nome || '') + ' ' + Assinantes.fmt(a) + ' ' + a.valor).toLowerCase().includes(fAs.q.toLowerCase()));
  const draw = () => {
    const l = filtrados();
    $('#alst').innerHTML = l.map(a => `<div class="it as-it"><div class="as-av ${a.canal}">${a.canal === 'whatsapp' ? '💬' : '✉'}</div>
      <div><span class="tt" style="cursor:default">${esc(a.nome || 'Sem nome')}</span>
        <div class="info"><span>${esc(Assinantes.fmt(a))}</span>${a.alertas ? '<span class="pill pub">⚡ alertas</span>' : ''}${a.jornal ? '<span class="pill t-video">📰 jornal</span>' : ''}<span>${esc(rotOrigem[a.origem] || a.origem)}</span><span>${dataCurta(a.data)}</span>${a.demo ? '<span class="pill">exemplo</span>' : ''}</div></div>
      <div class="ac"><button class="btn danger sm" data-r="${a.id}">Remover</button></div></div>`).join('') || '<p class="empty2">Nenhum assinante com esses filtros.</p>';
    document.querySelectorAll('#alst [data-r]').forEach(b => b.onclick = () => { const a = Assinantes.load().find(x => x.id === +b.dataset.r); if (confirm(`Remover ${a.nome || Assinantes.fmt(a)} da lista?`)) { Assinantes.remove(a.id); telaAssinantes(); aviso('Assinante removido'); } });
  };
  draw();
  $('#aq').oninput = e => { fAs.q = e.target.value; draw(); };
  document.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { fAs.canal = b.dataset.ac; telaAssinantes(); });
  document.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { fAs.pref = b.dataset.ap; telaAssinantes(); });

  /* CSV (abre direto no Excel: ponto e vírgula + acentos corretos) */
  $('#as-csv').onclick = () => {
    const l = filtrados(), q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const linhas = [['Nome', 'Contato', 'Canal', 'Alertas', 'Jornal em PDF', 'Origem', 'Data do cadastro'].map(q).join(';')]
      .concat(l.map(a => [a.nome, a.canal === 'whatsapp' ? '55' + a.valor : a.valor, a.canal, a.alertas ? 'sim' : 'não', a.jornal ? 'sim' : 'não', rotOrigem[a.origem] || a.origem, dataCurta(a.data)].map(q).join(';')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'assinantes-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); aviso(l.length + ' contato(s) exportado(s)');
  };

  /* compositor de alerta: escolhe uma Última ou uma matéria recente e monta a mensagem com o link */
  const ult = Ultimas.publicadas().slice(0, 8), mat = Store.publicadas().slice(0, 12);
  const itens = [...ult.map(u => ({ t: u.titulo, url: `${PORTAL_URL}/#/ultimas/${u.id}`, g: 'Últimas da cidade' })), ...mat.map(m => ({ t: m.titulo, url: `${PORTAL_URL}/#/noticia/${m.id}/${slugify(m.titulo)}`, g: 'Matérias' }))];
  $('#al-s').innerHTML = `<option value="-1">Escrever do zero</option>` + ['Últimas da cidade', 'Matérias'].map(g => `<optgroup label="${g}">${itens.map((x, i) => x.g === g ? `<option value="${i}">${esc(x.t.slice(0, 70))}</option>` : '').join('')}</optgroup>`).join('');
  const monta = () => {
    const i = +$('#al-s').value; $('#al-m').value = i < 0 ? '⚡ ÚLTIMA HORA\n\n' : `⚡ ÚLTIMA HORA\n${itens[i].t}\n\nVeja agora: ${itens[i].url}`;
    liga();
  };
  const liga = () => {
    const t = $('#al-m').value, emails = alertas.filter(a => a.canal === 'email').map(a => a.valor);
    $('#al-wa').href = 'https://wa.me/?text=' + encodeURIComponent(t);
    $('#al-em').href = `mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent('Última hora — Grande Prudente')}&body=${encodeURIComponent(t)}`;
  };
  $('#al-s').onchange = monta; $('#al-m').oninput = liga; monta();
  $('#al-cp').onclick = () => { navigator.clipboard.writeText($('#al-m').value); aviso('Mensagem copiada ✓'); };
}
