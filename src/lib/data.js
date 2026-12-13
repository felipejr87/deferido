// Camada de leitura/escrita real no Postgres (Supabase). Cada função cai
// pro array mock correspondente se o Supabase não estiver configurado ou a
// consulta falhar — nunca deixa a tela em branco por causa disso.
//
// O construtor de proposta (itens/CommandBar/extração de conversa) já
// referencia o catálogo real por uuid via src/hooks/useCatalogo.js —
// "Salvar rascunho" grava proposta_itens.servico_id de verdade, e uma
// proposta aceita pode gerar processo com as etapas/documentos do
// etapas_template/documentos_template do serviço (gerarProcessoDaProposta).
import { supabase, supabaseConectado } from "./supabaseClient.js";
import { ESCRITORIO_ID } from "../config/escritorio.js";
import { SERVICOS as SERVICOS_MOCK, PROPOSTAS as PROPOSTAS_MOCK, PROCESSOS as PROCESSOS_MOCK, STATUS, brl } from "../data/mock.js";
import { track } from "./analytics.js";
import { traduzirErro } from "./erros.js";

// `motivo` nas funções abaixo é texto pra mostrar direto na tela (Parte
// 0.10) — nunca o erro cru do driver do Postgres. O erro técnico completo
// ainda vai pro track(), só não pro usuário.
function motivoAmigavel(error) {
  const amigavel = traduzirErro(error);
  return amigavel.motivo ? `${amigavel.titulo} ${amigavel.motivo}` : amigavel.titulo;
}

function mapServicoReal(row) {
  return {
    id: row.id,
    nome: row.nome,
    cat: row.categoria,
    cobranca: row.tipo_cobranca,
    valor: Number(row.valor),
    custo: Number(row.custo_terceiros || 0),
    prazo: row.prazo_dias,
    etapas: (row.etapas_template || []).map((e) => e.nome).join(" → "),
  };
}

export async function buscarServicosReais() {
  if (!supabaseConectado) return { ok: false, dados: SERVICOS_MOCK };
  const { data, error } = await supabase
    .from("servicos")
    .select("*")
    .eq("escritorio_id", ESCRITORIO_ID)
    .eq("ativo", true)
    .order("ordem");
  if (error || !data?.length) return { ok: false, dados: SERVICOS_MOCK };
  return { ok: true, dados: data.map(mapServicoReal) };
}

function formatarNumero(n) {
  return `#${String(n).padStart(4, "0")}`;
}

function dataCurta(iso) {
  const d = new Date(iso);
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${String(d.getDate()).padStart(2, "0")} ${meses[d.getMonth()]}`;
}

export async function buscarPropostasReais() {
  if (!supabaseConectado) return { ok: false, dados: PROPOSTAS_MOCK };
  const { data, error } = await supabase
    .from("propostas")
    .select("id, numero, cliente_id, cliente_nome, cliente_doc, total, status, criado_em, proposta_itens(descricao)")
    .eq("escritorio_id", ESCRITORIO_ID)
    .order("numero", { ascending: false });
  if (error || !data?.length) return { ok: false, dados: PROPOSTAS_MOCK };
  return {
    ok: true,
    dados: data.map((p) => ({
      id: p.id,
      clienteId: p.cliente_id,
      numero: formatarNumero(p.numero),
      cliente: p.cliente_nome,
      doc: p.cliente_doc || "",
      servicos: p.proposta_itens?.map((i) => i.descricao).join(", ") || "",
      total: Number(p.total),
      status: p.status,
      data: dataCurta(p.criado_em),
    })),
  };
}

export async function buscarProcessosReais() {
  if (!supabaseConectado) return { ok: false, dados: PROCESSOS_MOCK };
  const { data, error } = await supabase
    .from("processos")
    .select("numero, titulo, status, orgao, protocolo, prazo_estimado, atualizado_em, clientes(nome), servicos(nome), processo_etapas(concluida)")
    .eq("escritorio_id", ESCRITORIO_ID)
    .order("numero", { ascending: false });
  if (error || !data?.length) return { ok: false, dados: PROCESSOS_MOCK };
  const hoje = Date.now();
  return {
    ok: true,
    dados: data.map((p) => {
      const etapas = p.processo_etapas || [];
      const parado = Math.max(0, Math.floor((hoje - new Date(p.atualizado_em).getTime()) / 86400000));
      return {
        numero: formatarNumero(p.numero),
        cliente: p.clientes?.nome || "",
        servico: p.servicos?.nome || p.titulo,
        status: p.status,
        resp: "—",
        orgao: p.orgao || "—",
        protocolo: p.protocolo || "—",
        prazo: p.prazo_estimado ? dataCurta(p.prazo_estimado) : "—",
        feitas: etapas.filter((e) => e.concluida).length,
        total: etapas.length || 1,
        parado,
      };
    }),
  };
}

// Grava a proposta em construção (AppContext) de verdade. Retorna o número
// gerado ou null se não conseguir (mantém o botão funcional mesmo sem
// Supabase — só não persiste nada, como já era antes).
//
// Aceita um `propostaId` opcional — quando presente, faz UPDATE na proposta
// existente em vez de INSERT (e ressincroniza os itens: apaga e recria).
// Isso é o que permite o auto-save (Parte 0.7) chamar isto a cada 2s sem
// gerar uma proposta duplicada por tecla: NovaProposta.jsx guarda o id
// devolvido na primeira gravação e passa nas seguintes.
// Proposta nasce valendo 15 dias corridos — antes ficava sem validade e o
// PDF mostrava "—" no campo que o cliente mais olha.
export const DIAS_VALIDADE_PADRAO = 15;
export function validadePadrao(hoje = new Date()) {
  const d = new Date(hoje);
  d.setDate(d.getDate() + DIAS_VALIDADE_PADRAO);
  return d.toISOString().slice(0, 10);
}

export async function salvarPropostaReal({ propostaId, cliente, linhas, subtotal, descontoNum, total, parcelasNum }) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };

  const payload = {
    cliente_nome: cliente.nome,
    cliente_doc: cliente.doc,
    cliente_email: cliente.email,
    cliente_telefone: cliente.tel,
    subtotal,
    desconto: descontoNum,
    total,
    parcelas: parcelasNum,
    forma_pagamento: parcelasNum > 1 ? "parcelado" : "avista",
  };

  let proposta;
  if (propostaId) {
    const { data, error } = await supabase.from("propostas").update(payload).eq("id", propostaId).select("id, numero").single();
    if (error) {
      track("proposta_salvar_real_erro", { erro: error.message });
      return { ok: false, motivo: motivoAmigavel(error) };
    }
    proposta = data;
    await supabase.from("proposta_itens").delete().eq("proposta_id", proposta.id);
  } else {
    const { data, error } = await supabase
      .from("propostas")
      .insert({ ...payload, escritorio_id: ESCRITORIO_ID, status: "rascunho", validade: validadePadrao() })
      .select("id, numero")
      .single();
    if (error) {
      track("proposta_salvar_real_erro", { erro: error.message });
      return { ok: false, motivo: motivoAmigavel(error) };
    }
    proposta = data;
  }

  const itens = linhas.map((l, idx) => ({
    proposta_id: proposta.id,
    servico_id: l.servico._mock ? null : l.servico.id,
    descricao: l.servico.nome,
    quantidade: l.qtd,
    valor_unit: l.servico.valor,
    valor_total: l.total,
    ordem: idx,
  }));
  if (itens.length) {
    const { error: erroItens } = await supabase.from("proposta_itens").insert(itens);
    if (erroItens) {
      track("proposta_salvar_itens_erro", { erro: erroItens.message });
      return { ok: false, motivo: motivoAmigavel(erroItens) };
    }
  }

  track("proposta_salvar_real_sucesso", { numero: proposta.numero, upsert: Boolean(propostaId) });
  return { ok: true, numero: formatarNumero(proposta.numero), id: proposta.id };
}

// Acha um cliente existente do escritório pelo documento (CPF/CNPJ), ou cria
// um novo a partir dos dados soltos da proposta. `processos.cliente_id` é
// NOT NULL — propostas hoje só guardam cliente_nome/doc/email/telefone como
// texto solto, então isso é o que garante ter um cliente real antes de gerar
// o processo.
export async function acharOuCriarCliente(proposta) {
  if (proposta.cliente_id) return { ok: true, id: proposta.cliente_id };

  if (proposta.cliente_doc) {
    const { data: existente } = await supabase
      .from("clientes")
      .select("id")
      .eq("escritorio_id", ESCRITORIO_ID)
      .eq("documento", proposta.cliente_doc)
      .maybeSingle();
    if (existente) return { ok: true, id: existente.id };
  }

  const { data: novo, error } = await supabase
    .from("clientes")
    .insert({
      escritorio_id: ESCRITORIO_ID,
      tipo: (proposta.cliente_doc || "").replace(/\D/g, "").length === 14 ? "pj" : "pf",
      nome: proposta.cliente_nome,
      documento: proposta.cliente_doc || null,
      email: proposta.cliente_email || null,
      telefone: proposta.cliente_telefone || null,
    })
    .select("id")
    .single();

  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  return { ok: true, id: novo.id };
}

function somarDias(dias) {
  if (!dias) return null;
  return new Date(Date.now() + dias * 86400000).toISOString().split("T")[0];
}

// Gera um processo por serviço com servico_id real na proposta aceita —
// cada processo nasce com as etapas e documentos do etapas_template /
// documentos_template do serviço (itens sem servico_id real, ou seja com
// _mock: true no momento em que a proposta foi salva, são ignorados: não há
// template de verdade pra eles).
export async function gerarProcessoDaProposta(propostaId) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };

  const { data: proposta, error: erroProposta } = await supabase
    .from("propostas")
    .select("id, numero, cliente_id, cliente_nome, cliente_doc, cliente_email, cliente_telefone")
    .eq("id", propostaId)
    .single();
  if (erroProposta) return { ok: false, motivo: motivoAmigavel(erroProposta) };

  const { data: itens, error: erroItens } = await supabase
    .from("proposta_itens")
    .select("servico_id, descricao, servicos(nome, prazo_dias, etapas_template, documentos_template)")
    .eq("proposta_id", propostaId)
    .not("servico_id", "is", null);
  if (erroItens) return { ok: false, motivo: motivoAmigavel(erroItens) };
  if (!itens?.length) return { ok: false, motivo: "Nenhum item desta proposta tem serviço do catálogo real — não há template pra gerar processo." };

  const cliente = await acharOuCriarCliente(proposta);
  if (!cliente.ok) return cliente;
  if (!proposta.cliente_id) {
    await supabase.from("propostas").update({ cliente_id: cliente.id }).eq("id", propostaId);
  }

  const criados = [];
  for (const item of itens) {
    const svc = item.servicos;
    if (!svc) continue;

    const { data: proc, error: erroProc } = await supabase
      .from("processos")
      .insert({
        escritorio_id: ESCRITORIO_ID,
        cliente_id: cliente.id,
        servico_id: item.servico_id,
        proposta_id: propostaId,
        titulo: `${svc.nome} — ${proposta.cliente_nome}`,
        status: "aguardando_docs",
        prazo_estimado: somarDias(svc.prazo_dias),
      })
      .select()
      .single();
    if (erroProc) {
      track("processo_gerar_erro", { erro: erroProc.message });
      continue;
    }

    const etapas = (svc.etapas_template || []).map((e, i) => ({
      processo_id: proc.id,
      nome: e.nome,
      ordem: i,
      prazo: somarDias(e.prazo_dias),
    }));
    if (etapas.length) await supabase.from("processo_etapas").insert(etapas);

    const docs = (svc.documentos_template || []).map((d) => ({
      processo_id: proc.id,
      nome: d.nome,
      obrigatorio: d.obrigatorio !== false,
    }));
    if (docs.length) await supabase.from("processo_documentos").insert(docs);

    await supabase.from("processo_eventos").insert({
      processo_id: proc.id,
      tipo: "criado",
      descricao: `Processo aberto a partir da proposta ${formatarNumero(proposta.numero)}`,
      visivel_cliente: true,
    });

    track("processo_gerar_sucesso", { proposta_numero: proposta.numero, servico: svc.nome });
    criados.push(proc);
  }

  if (!criados.length) return { ok: false, motivo: "Nenhum processo pôde ser criado." };
  return { ok: true, dados: criados };
}

// ============================================
// CLIENTES / LEADS / FINANCEIRO — Simplificação radical de navegação
// ============================================
// Mock derivado das propostas de exemplo (não existia uma lista de
// clientes antes desta tela) — mesmo padrão do resto do app: cai aqui só
// se o Supabase não estiver conectado, nunca esconde erro real.
const CLIENTES_MOCK = [...new Map(PROPOSTAS_MOCK.map((p) => [p.cliente, p])).values()].map((p, i) => ({
  id: `mock-${i}`,
  nome: p.cliente,
  documento: p.doc,
  telefone: null,
  email: null,
  processosAtivos: PROCESSOS_MOCK.filter((pr) => pr.cliente === p.cliente && pr.status !== "concluido").length,
}));

export async function buscarClientesReais() {
  if (!supabaseConectado) return { ok: false, dados: CLIENTES_MOCK };
  const { data, error } = await supabase
    .from("clientes")
    .select("id, nome, documento, telefone, email, processos(status)")
    .eq("escritorio_id", ESCRITORIO_ID)
    .eq("ativo", true)
    .order("nome");
  if (error) return { ok: false, dados: CLIENTES_MOCK, erro: motivoAmigavel(error) };
  return {
    ok: true,
    dados: (data || []).map((c) => ({
      id: c.id,
      nome: c.nome,
      documento: c.documento,
      telefone: c.telefone,
      email: c.email,
      processosAtivos: (c.processos || []).filter((p) => p.status !== "concluido" && p.status !== "cancelado").length,
    })),
  };
}

export async function buscarLeadsReais() {
  if (!supabaseConectado) return { ok: false, dados: [] };
  const { data, error } = await supabase
    .from("leads")
    .select("id, nome, telefone, interesse, etapa, atualizado_em")
    .eq("escritorio_id", ESCRITORIO_ID)
    .not("etapa", "in", "(ganho,perdido)")
    .order("atualizado_em", { ascending: false });
  if (error) return { ok: false, dados: [], erro: motivoAmigavel(error) };
  return { ok: true, dados: data || [] };
}

export async function criarClienteReal({ nome, documento, tipo, email, telefone }) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { data, error } = await supabase
    .from("clientes")
    .insert({ escritorio_id: ESCRITORIO_ID, nome, documento: documento || null, tipo, email: email || null, telefone: telefone || null })
    .select("id, nome")
    .single();
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  track("cliente_criar_sucesso", { cliente_id: data.id });
  return { ok: true, id: data.id, nome: data.nome };
}

export async function buscarCobrancasReais() {
  if (!supabaseConectado) return { ok: false, dados: [] };
  const { data, error } = await supabase
    .from("cobrancas")
    .select("id, descricao, valor, vencimento, status, clientes(nome)")
    .eq("escritorio_id", ESCRITORIO_ID)
    .order("vencimento", { ascending: false });
  if (error) return { ok: false, dados: [], erro: motivoAmigavel(error) };
  return {
    ok: true,
    dados: (data || []).map((c) => ({
      id: c.id,
      cliente: c.clientes?.nome || "—",
      descricao: c.descricao,
      valor: Number(c.valor),
      vencimento: c.vencimento,
      status: c.status,
    })),
  };
}

export async function buscarPropostaCompleta(id) {
  if (!supabaseConectado) return { ok: false, motivo: "Supabase não conectado nesta sessão." };
  const { data, error } = await supabase
    .from("propostas")
    .select("id, numero, cliente_nome, cliente_doc, cliente_email, cliente_telefone, criado_em, validade, subtotal, desconto, total, forma_pagamento, parcelas, observacoes, proposta_itens(descricao, quantidade, valor_unit, valor_total, ordem, servicos(categoria, tipo_cobranca, prazo_dias, descricao)), leads(regime_tributario, faturamento_medio, empregados_clt, nfs_mes)")
    .eq("id", id)
    .single();
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  return { ok: true, dados: data };
}


// Dados reais do escritório pro rodapé da proposta em PDF (Kanban
// comercial). CNPJ/endereço/telefone/e-mail ainda não têm tela de edição
// real no app — ficam "a confirmar" até existir uma (mesmo texto do
// protótipo, não escondido/inventado).
// Endereço fica em escritorios.endereco (jsonb). Texto de uma linha pro
// rodapé do PDF; campos vazios são pulados.
export function enderecoEmTexto(end) {
  if (!end || typeof end !== "object") return null;
  const cidade = [end.municipio, end.uf].filter(Boolean).join("/");
  const texto = [[end.logradouro, end.numero].filter(Boolean).join(", "), end.bairro, cidade, end.cep && `CEP ${end.cep}`].filter(Boolean).join(" · ");
  return texto || null;
}

function mapEscritorio(data) {
  const end = data.endereco && typeof data.endereco === "object" ? data.endereco : {};
  return {
    nome: data.nome || "Open Legaliza",
    razaoSocial: data.razao_social || "",
    cnpj: data.cnpj || "",
    telefone: data.telefone || "",
    email: data.email || "",
    endereco: {
      logradouro: end.logradouro || "",
      numero: end.numero || "",
      bairro: end.bairro || "",
      municipio: end.municipio || "",
      uf: end.uf || "",
      cep: end.cep || "",
    },
    enderecoTexto: enderecoEmTexto(end) || "",
    logoUrl: data.logo_url || null,
    corPrimaria: data.cor_primaria || "#0A4D9E",
  };
}

export const ESCRITORIO_VAZIO = mapEscritorio({ nome: "Open Legaliza", razao_social: "Open Legaliza Corporate Services LTDA" });

export async function buscarEscritorioReal() {
  if (!supabaseConectado) return { ok: false, dados: ESCRITORIO_VAZIO };
  const { data, error } = await supabase
    .from("escritorios")
    .select("nome, razao_social, cnpj, telefone, email, endereco, logo_url, cor_primaria")
    .eq("id", ESCRITORIO_ID)
    .single();
  if (error || !data) return { ok: false, dados: ESCRITORIO_VAZIO };
  return { ok: true, dados: mapEscritorio(data) };
}

// Grava os dados do escritório que saem na proposta. O logo vai como data
// URL (PNG reduzido no navegador) direto em escritorios.logo_url — sem
// bucket de Storage, então não precisa de migration nova.
export async function salvarEscritorioReal(dados) {
  if (!supabaseConectado) return { ok: false, motivo: "Sem conexão com o banco. Os dados não foram salvos." };
  const payload = {
    nome: dados.nome?.trim() || "Open Legaliza",
    razao_social: dados.razaoSocial?.trim() || null,
    cnpj: dados.cnpj?.trim() || null,
    telefone: dados.telefone?.trim() || null,
    email: dados.email?.trim() || null,
    endereco: dados.endereco || null,
    logo_url: dados.logoUrl || null,
    cor_primaria: dados.corPrimaria || "#0A4D9E",
  };
  const { data, error } = await supabase
    .from("escritorios")
    .update(payload)
    .eq("id", ESCRITORIO_ID)
    .select("nome, razao_social, cnpj, telefone, email, endereco, logo_url, cor_primaria")
    .single();
  if (error) {
    track("escritorio_salvar_erro", { erro: error.message });
    return { ok: false, motivo: motivoAmigavel(error) };
  }
  track("escritorio_salvar_sucesso", {});
  return { ok: true, dados: mapEscritorio(data) };
}

// ============================================
// PROCESSO — tela interna e acompanhamento do cliente
// ============================================
// Antes a tela de processo era um exemplo fixo (#0087). Agora lê o processo
// de verdade pelo número da URL, com etapas, documentos e linha do tempo, e
// grava cada marcação. Sem Supabase, usa um processo de demonstração com
// datas relativas a hoje, para a demo nunca mostrar "parado há 90 dias".
const SELECT_PROCESSO = `id, numero, titulo, status, orgao, protocolo, iniciado_em, prazo_estimado, atualizado_em, token_publico, observacoes,
  clientes(nome, documento, telefone, email, endereco, socios, cnae_principal),
  servicos(nome), propostas(numero),
  processo_etapas(id, nome, ordem, concluida, concluida_em, prazo),
  processo_documentos(id, nome, obrigatorio, recebido, recebido_em),
  processo_eventos(id, tipo, descricao, visivel_cliente, criado_em)`;

function isoDiasAtras(dias, hora = 10) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(hora, 0, 0, 0);
  return d.toISOString();
}
function dataDiasAFrente(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function processoDemo() {
  return {
    id: "demo-processo",
    demo: true,
    numero: "#0087",
    titulo: "Abertura ME / LTDA — Ricardo Menezes",
    servico: "Abertura ME / LTDA",
    status: "aguardando_docs",
    orgao: "Junta Comercial de SP",
    protocolo: "",
    iniciadoEm: isoDiasAtras(9).slice(0, 10),
    prazoEstimado: dataDiasAFrente(12),
    atualizadoEm: isoDiasAtras(6),
    token: "demo",
    propostaNumero: "#0145",
    clienteNome: "Ricardo Menezes",
    cliente: {
      nome: "Ricardo Menezes",
      documento: "",
      telefone: "",
      email: "",
      endereco: { logradouro: "Rua das Figueiras", numero: "1200", bairro: "Jardim", municipio: "Santo André", uf: "SP", cep: "09080-300" },
      socios: [
        { nome: "Ricardo Menezes", cpf: "529.982.247-25" },
        { nome: "Paula Menezes", cpf: "111.444.777-36" },
      ],
      cnaePrincipal: "7319-0/02 Promoção de vendas",
    },
    etapas: [
      { id: "e1", nome: "Consulta de viabilidade", ordem: 0, concluida: true, concluidaEm: isoDiasAtras(8), prazo: null },
      { id: "e2", nome: "Contrato social", ordem: 1, concluida: true, concluidaEm: isoDiasAtras(6), prazo: null },
      { id: "e3", nome: "Registro na Junta Comercial", ordem: 2, concluida: false, concluidaEm: null, prazo: dataDiasAFrente(5) },
      { id: "e4", nome: "Inscrição na Receita Federal", ordem: 3, concluida: false, concluidaEm: null, prazo: dataDiasAFrente(9) },
      { id: "e5", nome: "CNPJ emitido e entrega", ordem: 4, concluida: false, concluidaEm: null, prazo: dataDiasAFrente(12) },
    ],
    documentos: [
      { id: "d1", nome: "RG e CPF dos sócios", obrigatorio: true, recebido: true, recebidoEm: isoDiasAtras(8) },
      { id: "d2", nome: "Comprovante de endereço dos sócios", obrigatorio: true, recebido: true, recebidoEm: isoDiasAtras(8) },
      { id: "d3", nome: "IPTU do imóvel da sede", obrigatorio: true, recebido: false, recebidoEm: null },
      { id: "d4", nome: "Contrato de locação", obrigatorio: true, recebido: false, recebidoEm: null },
    ],
    eventos: [
      { id: "v1", tipo: "criado", descricao: "Processo aberto a partir da proposta #0145 aceita.", visivelCliente: true, criadoEm: isoDiasAtras(9, 9) },
      { id: "v2", tipo: "documento", descricao: "Recebemos RG, CPF e comprovante de endereço dos dois sócios.", visivelCliente: true, criadoEm: isoDiasAtras(8, 16) },
      { id: "v3", tipo: "etapa", descricao: "Etapa concluída: Consulta de viabilidade.", visivelCliente: true, criadoEm: isoDiasAtras(8, 11) },
      { id: "v4", tipo: "etapa", descricao: "Etapa concluída: Contrato social.", visivelCliente: true, criadoEm: isoDiasAtras(6, 15) },
      { id: "v5", tipo: "nota", descricao: "Cliente disse que manda o IPTU esta semana.", visivelCliente: false, criadoEm: isoDiasAtras(6, 15) },
    ],
  };
}

function mapProcesso(p) {
  const c = p.clientes || {};
  return {
    id: p.id,
    demo: false,
    numero: formatarNumero(p.numero),
    titulo: p.titulo,
    servico: p.servicos?.nome || p.titulo,
    status: p.status,
    orgao: p.orgao || "",
    protocolo: p.protocolo || "",
    iniciadoEm: p.iniciado_em,
    prazoEstimado: p.prazo_estimado,
    atualizadoEm: p.atualizado_em,
    token: p.token_publico,
    observacoes: p.observacoes || "",
    propostaNumero: p.propostas?.numero ? formatarNumero(p.propostas.numero) : "",
    clienteNome: c.nome || "",
    cliente: {
      nome: c.nome || "",
      documento: c.documento || "",
      telefone: c.telefone || "",
      email: c.email || "",
      endereco: c.endereco || {},
      socios: Array.isArray(c.socios) ? c.socios : [],
      cnaePrincipal: c.cnae_principal || "",
    },
    etapas: (p.processo_etapas || []).map((e) => ({ id: e.id, nome: e.nome, ordem: e.ordem, concluida: !!e.concluida, concluidaEm: e.concluida_em, prazo: e.prazo })),
    documentos: (p.processo_documentos || []).map((d) => ({ id: d.id, nome: d.nome, obrigatorio: d.obrigatorio !== false, recebido: !!d.recebido, recebidoEm: d.recebido_em })),
    eventos: (p.processo_eventos || [])
      .map((v) => ({ id: v.id, tipo: v.tipo, descricao: v.descricao, visivelCliente: !!v.visivel_cliente, criadoEm: v.criado_em }))
      .sort((a, b) => String(a.criadoEm).localeCompare(String(b.criadoEm))),
  };
}

export async function buscarProcessoReal(numero) {
  const n = parseInt(String(numero || "").replace(/\D/g, ""), 10);
  if (!supabaseConectado) return { ok: false, dados: processoDemo() };
  if (!n) return { ok: false, motivo: "Número de processo inválido." };
  const { data, error } = await supabase.from("processos").select(SELECT_PROCESSO).eq("escritorio_id", ESCRITORIO_ID).eq("numero", n).maybeSingle();
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  if (!data) return { ok: false, motivo: `Não achei o processo #${String(n).padStart(4, "0")}.` };
  return { ok: true, dados: mapProcesso(data) };
}

// Acompanhamento do cliente, sem login, pelo token do link. Usa a função
// acompanhamento_publico (migração 20261213) para trazer também nome, logo e
// telefone do escritório, que a regra de segurança não deixa ler direto.
// Se a função ainda não existir no banco, lê só as tabelas do processo.
export async function buscarAcompanhamento(token) {
  if (!supabaseConectado || token === "demo") return { ok: true, dados: processoDemo(), escritorio: null };
  const rpc = await supabase.rpc("acompanhamento_publico", { p_token: token });
  if (!rpc.error && rpc.data) {
    const { processo, escritorio } = rpc.data;
    return { ok: true, dados: mapProcesso(processo), escritorio: escritorio ? mapEscritorio(escritorio) : null };
  }
  const { data, error } = await supabase.from("processos").select(SELECT_PROCESSO.replace("clientes(nome, documento, telefone, email, endereco, socios, cnae_principal)", "clientes(nome)")).eq("token_publico", token).maybeSingle();
  if (error || !data) return { ok: false, motivo: "Este link de acompanhamento não existe ou expirou." };
  return { ok: true, dados: mapProcesso(data), escritorio: null };
}

// Cada marcação mexe em atualizado_em do processo: é dele que sai o
// "parado há X dias" que o escritório e o cliente veem.
async function tocarProcesso(processoId, extras = {}) {
  return supabase.from("processos").update({ atualizado_em: new Date().toISOString(), ...extras }).eq("id", processoId);
}

export async function registrarEventoProcesso(processoId, { tipo, descricao, visivelCliente }) {
  if (!supabaseConectado || processoId === "demo-processo") return { ok: false, local: true };
  const { data, error } = await supabase
    .from("processo_eventos")
    .insert({ processo_id: processoId, tipo, descricao, visivel_cliente: !!visivelCliente })
    .select("id, tipo, descricao, visivel_cliente, criado_em")
    .single();
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await tocarProcesso(processoId);
  return { ok: true, evento: { id: data.id, tipo: data.tipo, descricao: data.descricao, visivelCliente: data.visivel_cliente, criadoEm: data.criado_em } };
}

export async function marcarEtapaReal(processoId, etapaId, concluida) {
  if (!supabaseConectado || processoId === "demo-processo") return { ok: false, local: true };
  const { error } = await supabase
    .from("processo_etapas")
    .update({ concluida, concluida_em: concluida ? new Date().toISOString() : null })
    .eq("id", etapaId);
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await tocarProcesso(processoId);
  return { ok: true };
}

export async function marcarDocumentoReal(processoId, docId, recebido) {
  if (!supabaseConectado || processoId === "demo-processo") return { ok: false, local: true };
  const { error } = await supabase
    .from("processo_documentos")
    .update({ recebido, recebido_em: recebido ? new Date().toISOString() : null })
    .eq("id", docId);
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  await tocarProcesso(processoId);
  return { ok: true };
}

export async function atualizarProcessoReal(processoId, campos) {
  if (!supabaseConectado || processoId === "demo-processo") return { ok: false, local: true };
  const linha = {};
  if ("status" in campos) linha.status = campos.status;
  if ("orgao" in campos) linha.orgao = campos.orgao || null;
  if ("protocolo" in campos) linha.protocolo = campos.protocolo || null;
  if ("prazoEstimado" in campos) linha.prazo_estimado = campos.prazoEstimado || null;
  if (campos.status === "concluido") linha.concluido_em = new Date().toISOString().slice(0, 10);
  const { error } = await tocarProcesso(processoId, linha);
  if (error) return { ok: false, motivo: motivoAmigavel(error) };
  return { ok: true };
}
