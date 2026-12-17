// Helpers compartilhados pelo Kanban comercial — cores e textos exatamente
// como especificado em design_handoff_kanban_comercial/README.md.
export const COLUNAS = ["prospectado", "negociacao", "proposta_enviada", "proposta_aceita", "contrato_assinado"];

export const LIMITE_AMARELO_DIAS = 5;
export const LIMITE_VERMELHO_DIAS = LIMITE_AMARELO_DIAS * 2;

export function diasDesde(iso) {
  if (!iso) return 0;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

export function textoDias(dias) {
  return dias === 0 ? "entrou hoje" : `há ${dias} dia${dias > 1 ? "s" : ""}`;
}

export function corBadgeDias(dias) {
  if (dias > LIMITE_VERMELHO_DIAS) return { bg: "var(--danger-soft)", fg: "var(--danger)" };
  if (dias > LIMITE_AMARELO_DIAS) return { bg: "var(--warning-soft)", fg: "var(--warning)" };
  return { bg: "var(--border-soft)", fg: "var(--text-3)" };
}

// Selo de validade da proposta (só existe quando lead.proposta.validade
// está setado, ou seja nas colunas proposta_enviada/proposta_aceita).
export function seloValidade(validadeIso) {
  if (!validadeIso) return null;
  const dias = Math.ceil((new Date(validadeIso).getTime() - Date.now()) / 86400000);
  if (dias < 0) return { texto: "Proposta vencida", bg: "var(--danger-soft)", fg: "var(--danger)", vencida: true };
  if (dias === 0) return { texto: "Vence hoje", bg: "var(--danger-soft)", fg: "var(--danger)", vencida: true };
  if (dias <= 2) return { texto: `Vence em ${dias} dia${dias > 1 ? "s" : ""}`, bg: "var(--warning-soft)", fg: "var(--warning)", vencida: false };
  return { texto: `Vence em ${dias} dias`, bg: "var(--border-soft)", fg: "var(--text-3)", vencida: false };
}

const PALETAS_AVATAR = [
  { bg: "var(--text)", fg: "#FFFFFF" },
  { bg: "var(--accent)", fg: "#FFFFFF" },
  { bg: "#E4ECF7", fg: "var(--accent)" },
];

export function paletaAvatar(id) {
  if (!id) return PALETAS_AVATAR[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return PALETAS_AVATAR[hash % PALETAS_AVATAR.length];
}

export function iniciais(nome) {
  if (!nome) return "—";
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] || "") + (partes[1]?.[0] || "")).toUpperCase();
}

export function brl(v) {
  return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export const NOMES_COLUNA = {
  prospectado: "Prospectado",
  negociacao: "Negociação",
  proposta_enviada: "Proposta enviada",
  proposta_aceita: "Proposta aceita",
  contrato_assinado: "Contrato assinado",
};

export const DICAS_COLUNA_VAZIA = {
  prospectado: "Quem chegou por indicação, Instagram ou WhatsApp e ainda não foi contatado.",
  negociacao: "Leads em conversa. Colete os dados para montar a proposta.",
  proposta_enviada: "Propostas aguardando resposta. Acompanhe a validade.",
  proposta_aceita: "Aceitas e aguardando contrato. Gere o contrato daqui.",
  contrato_assinado: "Contratos assinados seguem para a operação.",
};

export const MARCADOR_COLUNA = {
  prospectado: "var(--text)",
  negociacao: "var(--text)",
  proposta_enviada: "var(--text)",
  proposta_aceita: "#7FA8D9",
  contrato_assinado: "var(--accent)",
};

export const MOTIVOS_PERDA = ["Preço", "Sem resposta", "Fechou com concorrente", "Outro"];

// Campos que a interface pede no mini-modal quando falta algo pro destino.
// "proposta_aceita" não pede nada (é só aceitar a proposta já existente).
export const REQUISITOS_COLUNA = {
  negociacao: [
    { campo: "telefone", label: "WhatsApp" },
    { campo: "origem", label: "Origem do lead" },
  ],
  proposta_enviada: [
    { campo: "documento", label: "CNPJ ou CPF" },
    { campo: "regime_tributario", label: "Regime tributário" },
    { campo: "honorario", label: "Honorário" },
  ],
  contrato_assinado: [{ campo: "arquivo", label: "Contrato assinado (PDF)" }],
};
