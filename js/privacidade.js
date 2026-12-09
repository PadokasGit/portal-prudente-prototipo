/* Política de Privacidade (LGPD, Lei 13.709/2018).
   Os campos entre colchetes em EMPRESA são dados que só o dono do portal conhece: preencha antes de publicar.
   Este texto descreve o que o portal faz hoje (cadastro de assinantes, enquetes, contagem de leituras e de
   cliques em anúncios, vídeos incorporados e fontes). Se o portal passar a coletar algo novo, atualize aqui.
   Recomenda-se que um advogado revise o texto final. */

const EMPRESA = {
  razao: '[Razão social da empresa]',
  fantasia: 'Grande Prudente',
  cnpj: '[CNPJ]',
  endereco: '[Endereço completo], Presidente Prudente-SP',
  emailPrivacidade: '[e-mail para assuntos de privacidade]',
  atualizado: '9 de dezembro de 2026',
};

const campo = v => /^\[/.test(v) ? `<mark class="pv-campo">${esc(v)}</mark>` : esc(v);

function paginaPrivacidade() {
  const E = EMPRESA;
  return `
  <p class="pv-meta">Última atualização: ${esc(E.atualizado)}</p>

  <div class="pv-resumo"><h2>Em resumo</h2><ul>
    <li><b>Para ler as notícias você não precisa se identificar.</b></li>
    <li>Se você <b>se cadastrar</b> para receber alertas de última hora e/ou o jornal em PDF, guardamos o seu nome (se informar), o seu WhatsApp ou e-mail e as suas preferências. Só usamos isso para enviar o que você pediu.</li>
    <li><b>Não vendemos</b> os seus dados e <b>não os entregamos a anunciantes.</b></li>
    <li>Você pode <b>sair quando quiser</b> e pedir para apagar o seu cadastro.</li>
  </ul></div>

  <h2>1. Quem é o responsável pelos seus dados</h2>
  <p>O portal <b>${esc(E.fantasia)}</b> (grandeprudente.com.br) é mantido por <b>${campo(E.razao)}</b>, CNPJ ${campo(E.cnpj)}, com sede em ${campo(E.endereco)}. Ela é a <b>controladora</b> dos dados pessoais tratados neste portal, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).</p>
  <p>Para qualquer assunto sobre privacidade, fale com a gente pelo e-mail ${campo(E.emailPrivacidade)}.</p>

  <h2>2. Quais dados coletamos</h2>
  <h3>Quando você se cadastra para receber alertas ou o jornal</h3>
  <ul>
    <li>nome (opcional);</li>
    <li>número de WhatsApp ou e-mail;</li>
    <li>o que você escolheu receber: alertas de última hora, jornal em PDF ou os dois;</li>
    <li>a data do cadastro, a página em que ele foi feito e o registro do seu aceite.</li>
  </ul>
  <h3>Quando você navega no portal</h3>
  <ul>
    <li>dados técnicos que o seu navegador envia: endereço IP, tipo de aparelho e navegador, páginas acessadas, data e hora;</li>
    <li>quantas vezes cada notícia foi lida e quantas vezes cada anúncio foi exibido ou clicado. Essa contagem é <b>somada</b>, sem identificar você;</li>
    <li>o seu voto em enquetes, guardado no seu próprio navegador para que o mesmo aparelho não vote duas vezes.</li>
  </ul>
  <h3>Quando você fala com a gente</h3>
  <p>Se você enviar uma mensagem por e-mail ou WhatsApp, por exemplo para sugerir uma pauta, tirar uma dúvida ou pedir informações de anúncio, guardamos o conteúdo da conversa e os seus dados de contato para poder responder.</p>
  <p><b>Não pedimos dados sensíveis</b> (como saúde, religião ou opinião política), nem documentos, endereço ou dados bancários para ler o portal ou receber os nossos envios.</p>

  <h2>3. Para que usamos os dados e em que base legal</h2>
  <table class="pv-tab"><thead><tr><th>Finalidade</th><th>Base legal (LGPD, art. 7º)</th></tr></thead><tbody>
    <tr><td>Enviar alertas de última hora e o jornal em PDF a quem se cadastrou</td><td>Consentimento (inciso I)</td></tr>
    <tr><td>Responder mensagens e pedidos de contato</td><td>Legítimo interesse e procedimentos preliminares a um contrato (incisos IX e V)</td></tr>
    <tr><td>Medir audiência, entender o que o leitor mais lê e melhorar o portal</td><td>Legítimo interesse (inciso IX)</td></tr>
    <tr><td>Manter a segurança do portal, evitar fraudes e abusos</td><td>Legítimo interesse (inciso IX)</td></tr>
    <tr><td>Guardar registros de acesso exigidos por lei</td><td>Cumprimento de obrigação legal (inciso II), conforme o Marco Civil da Internet, Lei nº 12.965/2014</td></tr>
  </tbody></table>
  <p>O seu cadastro serve <b>apenas</b> para enviar o que você escolheu. Não usamos o seu contato para outras finalidades sem pedir a sua autorização antes.</p>

  <h2>4. Com quem compartilhamos</h2>
  <p>Não vendemos, alugamos nem cedemos listas de leitores. Os dados podem ser tratados por empresas que prestam serviço ao portal, sempre para o funcionamento dele:</p>
  <ul>
    <li>hospedagem do site e banco de dados;</li>
    <li>serviços de envio de mensagens por WhatsApp e e-mail;</li>
    <li>ferramentas de estatística de audiência.</li>
  </ul>
  <p>Também podemos informar dados a autoridades quando a lei ou uma ordem judicial exigir.</p>
  <p><b>Anunciantes</b> recebem apenas números gerais (por exemplo, quantas vezes o anúncio apareceu e quantos cliques teve). Eles <b>não</b> recebem nome, WhatsApp, e-mail nem outros dados dos leitores.</p>
  <p><b>Conteúdo de terceiros.</b> Algumas matérias trazem vídeos do YouTube ou do Vimeo, e o portal carrega fontes de letra do Google. Quando você abre ou reproduz esse conteúdo, essas empresas podem registrar a sua visita de acordo com as próprias políticas de privacidade. Ao clicar em links de WhatsApp, Facebook ou X para compartilhar uma notícia, você sai do portal e passa a seguir as regras dessas plataformas.</p>

  <h2>5. Cookies e armazenamento no seu aparelho</h2>
  <p>O portal guarda pequenas informações no seu navegador (cookies e armazenamento local) para funcionar bem, por exemplo lembrar que você já votou em uma enquete ou que fechou um anúncio. Também podem existir ferramentas de estatística que usam esse recurso para contar visitas.</p>
  <p>Você pode apagar ou bloquear esses dados nas configurações do navegador. Se bloquear, algumas partes do portal podem funcionar de forma limitada.</p>

  <h2>6. Por quanto tempo guardamos</h2>
  <ul>
    <li><b>Cadastro de assinante:</b> enquanto você quiser receber os envios. Ao cancelar ou pedir exclusão, apagamos os seus dados em até 30 dias, salvo se alguma lei exigir que guardemos por mais tempo.</li>
    <li><b>Registros de acesso:</b> por 6 meses, como determina o Marco Civil da Internet.</li>
    <li><b>Mensagens que você nos enviou:</b> pelo tempo necessário para atender ao seu pedido.</li>
    <li><b>Contagens de leitura e de anúncios:</b> guardadas de forma somada, sem identificar você.</li>
  </ul>

  <h2>7. Os seus direitos</h2>
  <p>A LGPD garante a você, a qualquer momento e sem custo, o direito de:</p>
  <ul>
    <li>confirmar se tratamos dados seus e ter acesso a eles;</li>
    <li>corrigir dados incompletos, errados ou desatualizados;</li>
    <li>pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários ou tratados fora da lei;</li>
    <li>pedir a portabilidade dos seus dados;</li>
    <li>saber com quem compartilhamos os seus dados;</li>
    <li>pedir a eliminação dos dados tratados com o seu consentimento;</li>
    <li><b>revogar o consentimento</b> quando quiser, o que vale a partir do pedido.</li>
  </ul>
  <p>Para exercer qualquer um desses direitos, escreva para ${campo(E.emailPrivacidade)}. Podemos pedir uma confirmação de que o pedido é seu, para proteger você. Respondemos em até 15 dias.</p>

  <h2>8. Como deixar de receber os nossos envios</h2>
  <p>Você pode cancelar os alertas e o jornal em PDF a qualquer momento, respondendo <b>SAIR</b> à mensagem que recebeu ou escrevendo para ${campo(E.emailPrivacidade)}. Retiramos o seu contato da lista e deixamos de enviar.</p>

  <h2>9. Segurança</h2>
  <p>Adotamos medidas técnicas e administrativas para proteger os dados contra acesso não autorizado, perda e alteração, como acesso restrito ao painel por senha e uso de conexão segura (HTTPS). Nenhum sistema é totalmente imune a falhas. Se ocorrer um incidente que possa trazer risco ou dano relevante a você, avisaremos você e a Autoridade Nacional de Proteção de Dados (ANPD), como exige a lei.</p>

  <h2>10. Crianças e adolescentes</h2>
  <p>O portal é de conteúdo jornalístico geral e o cadastro de envios é voltado a maiores de 18 anos. Não coletamos dados de crianças e adolescentes de propósito. Se você é menor de idade, peça a um responsável antes de se cadastrar. Se soubermos de um cadastro feito sem esse cuidado, ele será excluído.</p>

  <h2>11. Mudanças nesta política</h2>
  <p>Podemos atualizar este texto quando o portal mudar ou a lei exigir. A data da última atualização aparece no início da página. Se a mudança alterar o uso dos seus dados de forma importante, avisaremos pelos canais de contato que você nos deu.</p>

  <h2>12. Fale com a gente e reclamações</h2>
  <p>Dúvidas sobre esta política ou sobre os seus dados: ${campo(E.emailPrivacidade)}.</p>
  <p>Se achar que algum direito seu não foi respeitado, você também pode registrar uma reclamação na Autoridade Nacional de Proteção de Dados (ANPD), em <a href="https://www.gov.br/anpd" target="_blank" rel="noopener">gov.br/anpd</a>.</p>`;
}
