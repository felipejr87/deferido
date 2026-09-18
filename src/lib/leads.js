// Camada de dados do Kanban comercial (design_handoff_kanban_comercial/).
// Decisão de modelagem (confirmada com o usuário): as 3 últimas colunas
// (Proposta enviada / aceita / Contrato assinado) não são valores novos de
// leads.etapa — são derivadas da proposta vinculada via propostas.lead_id,
// reaproveitando fluxo_transicoes e gerarProcessoDaProposta já existentes
// em vez de duplicar estado.
import { supabase, supabaseConectado } from "./supabaseClient.js";
import { ESCRITORIO_ID } from "../config/escritorio.js";
import { transicionar } from "./fluxo.js";
import { gerarProcessoDaProposta } from "./data.js";
import { traduzirErro } from "./erros.js";
import { track } from "./analytics.js";

function motivoAmigavel(error) {
  const a = traduzirErro(error);
  return a.motivo ? `${a.titulo} ${a.motivo}` : a.titulo;
}

function colunaDoLead(lead) {
  if (lead.etapa === "perdido") return "perdidos";
  if (lead.etapa === "novo" || lead.etapa === "contatado") return "prospectado";
  if (lead.etapa === "qualificado") return "negociacao";
  // etapa 'proposta' (ou 'ganho', legado): a coluna certa vem da proposta.
  const proposta = lead._proposta;
  if (!proposta) return "negociacao"; // segurança: não deveria acontecer
  if (proposta.contrato_assinado_em) return "contrato_assinado";
  if (proposta.status === "aceita") return "proposta_aceita";
  if (proposta.status === "recusada" || proposta.status === "expirada") return "negociacao";
  return "proposta_enviada";
}

function mapLead(row) {
  const propostas = (row.propostas || []).slice().sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
  const proposta = propostas[0] || null;
  const lead = {
    id: row.id,
    nome: row.nome,
    telefone: row.telefone,
    email: row.email,
    origem: row.origem,
    interesse: row.interesse,
    servicoId: row.servico_id,
    servicoNome: row.servicos?.nome || row.interesse || null,
    etapa: row.etapa,
    motivoPerda: row.motivo_perda,
    responsavelId: row.responsavel_id,
    responsavelNome: row.usuarios?.nome || null,
    documento: row.documento,
    regimeTributario: row.regime_tributario,
    cnae: row.cnae,
    porte: row.porte,
    faturamentoMedio: row.faturamento_medio,
    nfsMes: row.nfs_mes,
    empregadosClt: row.empregados_clt,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    proposta: proposta
      ? {
          id: proposta.id,
          numero: proposta.numero,
          status: proposta.status,
          total: Number(proposta.total),
          validade: proposta.validade,
          acetaEm: proposta.aceita_em,
          contratoAssinadoEm: proposta.contrato_assinado_em,
          contratoArquivoUrl: proposta.contrato_arquivo_url,
        }
      : null,
    _proposta: proposta,
  };
  lead.coluna = colunaDoLead(lead);
  delete lead._proposta;
  return lead;
}

export async function buscarLeadsKanban() {
  if (!supabaseConectado) return { ok: false, dados: [] };
  const { data, error } = await supabase
    .from("leads")
    .select(
      `id, nome, telefone, email, origem, interesse, servico_id, etapa, motivo_perda,
       responsavel_id, documento, regime_tributario, cnae, porte, faturamento_medio,
       nfs_mes, empregados_clt, criado_em, atualizado_em,
       servicos(nome, categoria, tipo_cobranca),
       usuarios(nome),
       propostas(id, numero, status, total, validade, aceita_em, contrato_assinado_em, contrato_arquivo_url, criado_em)`,
    )
    .eq("escritorio_id", ESCRITORIO_ID)
    .order("atualizado_em", { ascending: false });
  if (error) return { ok: false, dados: [], erro: motivoAmigavel(error) };
  return { ok: true, dados: (data || []).map(mapLead) };
}

async function registrarEvento(leadId, tipo, descricao, usuarioId) {
  await supabase.from("lead_eventos").insert({ lead_id: leadId, tipo, descricao, usuario_id: usuarioId || null });
}

export async function criarLead({ nome, telefone, email, origem, servicoId, interesse }) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { data, error } = await supabase
    .from("leads")
    .insert({ escritorio_id: ESCRITORIO_ID, nome, telefone: telefone || null, email: email || null, origem: origem || null, servico_id: servicoId || null, interesse: interesse || null, etapa: "novo" })
    .select("id")
    .single();
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await registrarEvento(data.id, "criado", `Lead cadastrado${origem ? " · origem " + origem : ""}.`);
  track("lead_criar_sucesso", { lead_id: data.id });
  return { ok: true, id: data.id };
}

// Move um lead pra `colunaDestino`. `dados` traz os campos pedidos pelo
// mini-modal (ver REQUISITOS_COLUNA) quando faltava algo — undefined/vazio
// quando o card já tinha tudo (ex.: aceitar/recusar proposta).
export async function moverLead(lead, colunaDestino, dados = {}, usuarioId) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };

  if (colunaDestino === "prospectado") {
    const { error } = await supabase.from("leads").update({ etapa: "novo", atualizado_em: new Date().toISOString() }).eq("id", lead.id);
    if (error) return { ok: false, motivo: motivoAmigavel(error) };
    await registrarEvento(lead.id, "etapa", "Voltou para Prospectado.", usuarioId);
    return { ok: true };
  }

  if (colunaDestino === "negociacao") {
    const patch = { etapa: "qualificado", atualizado_em: new Date().toISOString() };
    if (dados.telefone) patch.telefone = dados.telefone;
    if (dados.origem) patch.origem = dados.origem;
    const { error } = await supabase.from("leads").update(patch).eq("id", lead.id);
    if (error) return { ok: false, motivo: motivoAmigavel(error) };
    await registrarEvento(lead.id, "etapa", "Iniciou negociação.", usuarioId);
    return { ok: true };
  }

  if (colunaDestino === "proposta_enviada") {
    // Atalho de arrastar direto pra "Proposta enviada" sem passar pelo
    // assistente de 5 passos — cria uma proposta mínima (1 item, sem PDF;
    // o PDF é sempre gerado pelo assistente, ver AssistenteProposta.jsx).
    const patchLead = { etapa: "proposta", atualizado_em: new Date().toISOString() };
    if (dados.documento) patchLead.documento = dados.documento;
    if (dados.regime_tributario) patchLead.regime_tributario = dados.regime_tributario;
    const { error: erroLead } = await supabase.from("leads").update(patchLead).eq("id", lead.id);
    if (erroLead) return { ok: false, motivo: motivoAmigavel(erroLead) };

    const honorario = Number(dados.honorario) || 0;
    const validade = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    const { data: proposta, error: erroProposta } = await supabase
      .from("propostas")
      .insert({
        escritorio_id: ESCRITORIO_ID,
        lead_id: lead.id,
        cliente_nome: lead.nome,
        cliente_doc: dados.documento || lead.documento || null,
        cliente_telefone: lead.telefone,
        cliente_email: lead.email,
        subtotal: honorario,
        total: honorario,
        parcelas: 1,
        forma_pagamento: "avista",
        status: "enviada",
        enviada_em: new Date().toISOString(),
        validade,
      })
      .select("id, numero")
      .single();
    if (erroProposta) return { ok: false, motivo: motivoAmigavel(erroProposta) };

    await supabase.from("proposta_itens").insert({
      proposta_id: proposta.id,
      descricao: lead.servicoNome || "Serviço combinado com o cliente",
      quantidade: 1,
      valor_unit: honorario,
      valor_total: honorario,
      ordem: 0,
    });

    await registrarEvento(lead.id, "proposta_gerada", `Proposta ${String(proposta.numero).padStart(4, "0")} enviada — R$ ${honorario}.`, usuarioId);
    track("lead_proposta_enviada_atalho", { lead_id: lead.id, proposta_id: proposta.id });
    return { ok: true };
  }

  if (colunaDestino === "proposta_aceita") {
    if (!lead.proposta) return { ok: false, motivo: "Este lead não tem proposta enviada pra aceitar." };
    try {
      await transicionar("proposta", lead.proposta.id, "aceita", { aceiteNome: lead.nome });
    } catch (err) {
      return { ok: false, motivo: err.mensagem || err.motivo || String(err.message || err) };
    }
    await registrarEvento(lead.id, "etapa", "Proposta aceita pelo cliente.", usuarioId);
    return { ok: true };
  }

  if (colunaDestino === "contrato_assinado") {
    if (!lead.proposta) return { ok: false, motivo: "Este lead não tem proposta pra vincular o contrato." };
    if (!dados.arquivo) return { ok: false, motivo: "Falta o PDF do contrato assinado." };

    const path = `${ESCRITORIO_ID}/${lead.proposta.id}-${dados.arquivo.name}`;
    const { error: erroUpload } = await supabase.storage.from("contratos").upload(path, dados.arquivo, { upsert: true });
    if (erroUpload) return { ok: false, motivo: motivoAmigavel(erroUpload) };
    const { data: pub } = supabase.storage.from("contratos").getPublicUrl(path);

    const { error: erroProposta } = await supabase
      .from("propostas")
      .update({ contrato_assinado_em: new Date().toISOString(), contrato_arquivo_url: pub?.publicUrl || path })
      .eq("id", lead.proposta.id);
    if (erroProposta) return { ok: false, motivo: motivoAmigavel(erroProposta) };

    await registrarEvento(lead.id, "etapa", "Contrato assinado — enviado para a operação.", usuarioId);

    const resProcesso = await gerarProcessoDaProposta(lead.proposta.id);
    track("lead_contrato_assinado", { lead_id: lead.id, processo_gerado: resProcesso.ok });
    return { ok: true, processoGerado: resProcesso.ok };
  }

  return { ok: false, motivo: "Destino inválido." };
}

export async function declinarLead(lead, motivo, usuarioId) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { error } = await supabase.from("leads").update({ etapa: "perdido", motivo_perda: motivo }).eq("id", lead.id);
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await registrarEvento(lead.id, "perdido", `Lead declinado — motivo: ${motivo}.`, usuarioId);
  track("lead_declinar", { lead_id: lead.id, motivo });
  return { ok: true };
}

export async function reabrirLead(lead, usuarioId) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { error } = await supabase.from("leads").update({ etapa: "novo", motivo_perda: null, origem: "Reaberto" }).eq("id", lead.id);
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await registrarEvento(lead.id, "reaberto", "Lead reaberto — voltou para Prospectado.", usuarioId);
  return { ok: true };
}

export async function adicionarObservacao(leadId, texto, usuarioId) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { error } = await supabase.from("lead_eventos").insert({ lead_id: leadId, tipo: "observacao", descricao: texto, usuario_id: usuarioId || null });
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  return { ok: true };
}

export async function buscarTimelineLead(leadId) {
  if (!supabaseConectado) return { ok: false, dados: [] };
  const { data, error } = await supabase
    .from("lead_eventos")
    .select("id, tipo, descricao, criado_em, usuarios(nome)")
    .eq("lead_id", leadId)
    .order("criado_em", { ascending: false });
  if (error) return { ok: false, dados: [], erro: motivoAmigavel(error) };
  return { ok: true, dados: (data || []).map((e) => ({ id: e.id, tipo: e.tipo, descricao: e.descricao, criadoEm: e.criado_em, autor: e.usuarios?.nome || null })) };
}

// Gera a proposta a partir do assistente de 5 passos: cria propostas +
// proposta_itens de verdade (mesmo formato de salvarPropostaReal em
// data.js, mas já linkada ao lead e com status 'enviada' direto — o
// assistente não passa por rascunho).
export async function gerarPropostaDoLead({ lead, servico, honorario, validadeDias, cobranca }) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const validade = new Date(Date.now() + validadeDias * 86400000).toISOString().split("T")[0];

  const { data: proposta, error: erroProposta } = await supabase
    .from("propostas")
    .insert({
      escritorio_id: ESCRITORIO_ID,
      lead_id: lead.id,
      cliente_nome: lead.nome,
      cliente_doc: lead.documento,
      cliente_telefone: lead.telefone,
      cliente_email: lead.email,
      subtotal: honorario,
      total: honorario,
      parcelas: 1,
      forma_pagamento: cobranca === "mensal" ? "avista" : "avista",
      status: "enviada",
      enviada_em: new Date().toISOString(),
      validade,
    })
    .select("id, numero")
    .single();
  if (erroProposta) return { ok: false, motivo: motivoAmigavel(erroProposta) };

  const { error: erroItens } = await supabase.from("proposta_itens").insert({
    proposta_id: proposta.id,
    servico_id: servico?.id && !servico._mock ? servico.id : null,
    descricao: servico?.nome || "Serviço combinado com o cliente",
    quantidade: 1,
    valor_unit: honorario,
    valor_total: honorario,
    ordem: 0,
  });
  if (erroItens) return { ok: false, motivo: motivoAmigavel(erroItens) };

  await supabase.from("leads").update({ etapa: "proposta", atualizado_em: new Date().toISOString() }).eq("id", lead.id);
  await registrarEvento(lead.id, "proposta_gerada", `Proposta ${String(proposta.numero).padStart(4, "0")} gerada pelo assistente — R$ ${honorario}.`);
  track("lead_proposta_wizard_sucesso", { lead_id: lead.id, proposta_id: proposta.id });
  return { ok: true, propostaId: proposta.id, numero: proposta.numero };
}
