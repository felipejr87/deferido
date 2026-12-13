// Regras do acompanhamento de processo, sem React e sem banco, para que a
// tela interna, o portal do cliente e os testes usem a mesma conta.
//
// Nasceu da pesquisa de reclamações do setor (Reclame Aqui de Contabilizei,
// QIPU, ContaJá, Acessórias): o cliente reclama menos da demora e mais de
// não saber por que está parado. Por isso tudo aqui gira em torno de três
// perguntas que a tela responde sempre: em que pé está, por que está
// esperando e quem precisa agir agora.

const DIA = 86400000;

// "2026-12-01" vira meio-dia local, para não cair no dia anterior em UTC-3.
export function paraData(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor;
  const texto = String(valor);
  return new Date(texto.length === 10 ? `${texto}T12:00:00` : texto);
}

export function diasEntre(de, ate = new Date()) {
  const a = paraData(de);
  const b = paraData(ate);
  if (!a || !b) return 0;
  const inicio = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const fim = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((fim - inicio) / DIA);
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function dataCurta(valor) {
  const d = paraData(valor);
  if (!d) return "—";
  return `${String(d.getDate()).padStart(2, "0")} ${MESES[d.getMonth()]}`;
}
export function dataEHora(valor) {
  const d = paraData(valor);
  if (!d) return "—";
  return `${dataCurta(d)} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function textoDias(n) {
  if (n <= 0) return "hoje";
  if (n === 1) return "há 1 dia";
  return `há ${n} dias`;
}

export const NOMES_STATUS = {
  aguardando_docs: "Aguardando documentos",
  em_andamento: "Em andamento",
  aguardando_orgao: "Aguardando órgão",
  pendencia: "Exigência do órgão",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export function etapasOrdenadas(etapas = []) {
  return [...etapas].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

export function etapaAtual(etapas = []) {
  return etapasOrdenadas(etapas).find((e) => !e.concluida) || null;
}

function listaNomes(nomes) {
  if (nomes.length <= 1) return nomes[0] || "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

// Fotografia do processo para as duas telas. `quemAge` diz de quem é a
// próxima ação: do cliente, do escritório ou do órgão.
export function situacaoProcesso(proc, hoje = new Date()) {
  const etapas = etapasOrdenadas(proc.etapas || []);
  const documentos = proc.documentos || [];
  const feitas = etapas.filter((e) => e.concluida).length;
  const total = etapas.length;
  const atual = etapaAtual(etapas);
  const docsFaltando = documentos.filter((d) => d.obrigatorio && !d.recebido);
  const concluido = proc.status === "concluido" || proc.status === "cancelado";
  const diasParado = concluido ? 0 : Math.max(0, diasEntre(proc.atualizadoEm, hoje));
  const diasAtraso = !concluido && proc.prazoEstimado ? Math.max(0, diasEntre(proc.prazoEstimado, hoje)) : 0;

  let quemAge = "escritorio";
  let motivoCliente;
  let motivoInterno;

  if (proc.status === "concluido") {
    quemAge = null;
    motivoCliente = "Processo concluído.";
    motivoInterno = "Concluído e entregue";
  } else if (proc.status === "cancelado") {
    quemAge = null;
    motivoCliente = "Processo cancelado.";
    motivoInterno = "Cancelado";
  } else if (proc.status === "aguardando_docs" && docsFaltando.length) {
    quemAge = "cliente";
    const nomes = docsFaltando.map((d) => d.nome);
    motivoCliente =
      docsFaltando.length === 1
        ? `Falta você enviar: ${nomes[0]}. Assim que chegar, seguimos para a próxima etapa.`
        : `Faltam ${docsFaltando.length} documentos seus: ${listaNomes(nomes)}. Assim que chegarem, seguimos para a próxima etapa.`;
    motivoInterno = docsFaltando.length === 1 ? `Esperando ${nomes[0]} do cliente` : `Esperando ${docsFaltando.length} documentos do cliente`;
  } else if (proc.status === "aguardando_orgao") {
    quemAge = "orgao";
    const orgao = proc.orgao || "órgão";
    const protocolo = proc.protocolo ? `, protocolo ${proc.protocolo}` : "";
    motivoCliente = `Seu pedido está em análise na ${orgao}${protocolo}. Agora o prazo é do órgão, e a gente acompanha todo dia.`;
    motivoInterno = `Na ${orgao}${protocolo}`;
  } else if (proc.status === "pendencia") {
    motivoCliente = "O órgão pediu um ajuste no pedido. Nossa equipe já está corrigindo e reenviando.";
    motivoInterno = "O órgão fez uma exigência: corrigir e reenviar";
  } else {
    motivoCliente = atual ? `Nossa equipe está cuidando da etapa: ${atual.nome}.` : "Nossa equipe está cuidando do seu processo.";
    motivoInterno = atual ? `Em andamento: ${atual.nome}` : "Em andamento no escritório";
  }

  return {
    etapas,
    feitas,
    total,
    progresso: total ? Math.round((feitas / total) * 100) : 0,
    atual,
    docsFaltando,
    diasParado,
    // Parado é a reclamação nº 1. Acima de 5 dias sem movimento a tela
    // pinta de vermelho e o escritório vê primeiro.
    parado: diasParado >= 5,
    diasAtraso,
    atrasado: diasAtraso > 0,
    quemAge,
    motivoCliente,
    motivoInterno,
    statusTexto: NOMES_STATUS[proc.status] || proc.status,
  };
}

// ── WhatsApp sem API paga ─────────────────────────────────────────────
// wa.me abre o WhatsApp do escritório com a mensagem pronta. O envio é
// sempre do atendente, com um toque, então não há custo nem risco de
// mensagem automática errada.
export function telefoneWhatsapp(telefone) {
  const digitos = String(telefone || "").replace(/\D/g, "");
  if (!digitos) return "";
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos;
}

export function linkWhatsapp(telefone, texto) {
  const numero = telefoneWhatsapp(telefone);
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export function primeiroNome(nome) {
  return String(nome || "").trim().split(/\s+/)[0] || "";
}

export function linkAcompanhamento(token, origem = typeof window !== "undefined" ? window.location.origin : "") {
  return token ? `${origem}/acompanhar/${token}` : "";
}

// Mensagem quando uma etapa termina: diz o que acabou, o que vem agora e
// quem precisa agir, que é exatamente o que falta no aviso dos concorrentes.
export function mensagemEtapaConcluida({ proc, etapa, escritorioNome, link }) {
  const sit = situacaoProcesso(proc);
  const nome = primeiroNome(proc.clienteNome);
  const linhas = [`Olá ${nome}! Boa notícia sobre ${proc.servico || "o seu processo"}: concluímos a etapa "${etapa.nome}".`];
  if (sit.atual) {
    linhas.push(`Agora seguimos para: ${sit.atual.nome}.`);
  } else {
    linhas.push("Todas as etapas foram concluídas.");
  }
  if (sit.docsFaltando.length) {
    linhas.push(`Para não parar, ainda precisamos de: ${listaNomes(sit.docsFaltando.map((d) => d.nome))}.`);
  }
  if (link) linhas.push(`Você acompanha tudo por aqui: ${link}`);
  linhas.push(escritorioNome ? `Equipe ${escritorioNome}` : "");
  return linhas.filter(Boolean).join("\n\n");
}

export function mensagemCobrarDocumentos({ proc, escritorioNome, link }) {
  const sit = situacaoProcesso(proc);
  const nome = primeiroNome(proc.clienteNome);
  const docs = sit.docsFaltando.map((d) => `• ${d.nome}`).join("\n");
  const linhas = [
    `Olá ${nome}! Para seguirmos com ${proc.servico || "o seu processo"}, ainda faltam estes documentos:`,
    docs,
    "Pode mandar por aqui mesmo, em foto ou PDF.",
  ];
  if (link) linhas.push(`Acompanhe o andamento: ${link}`);
  linhas.push(escritorioNome ? `Equipe ${escritorioNome}` : "");
  return linhas.filter(Boolean).join("\n\n");
}

export function mensagemLinkAcompanhamento({ proc, escritorioNome, link }) {
  const nome = primeiroNome(proc.clienteNome);
  return [
    `Olá ${nome}! Este é o link para acompanhar ${proc.servico || "o seu processo"} em tempo real: ${link}`,
    "Lá você vê em que etapa estamos, o que falta e o prazo. Avisamos por aqui a cada etapa concluída.",
    escritorioNome ? `Equipe ${escritorioNome}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ── Conferência antes de protocolar ───────────────────────────────────
// Os motivos de exigência mais comuns na Junta Comercial, segundo os
// próprios manuais das Juntas e fóruns de contadores. Cada exigência custa
// dias e uma nova taxa em alguns estados, e é aí que o cliente perde a
// paciência. Nenhum concorrente pesquisado faz essa conferência.
export const ITENS_CONFERENCIA = [
  { id: "capital", titulo: "Capital social igual em todos os documentos", porque: "Valor diferente entre contrato e cadastro é exigência certa." },
  { id: "objeto_cnae", titulo: "Objeto social descreve as atividades dos CNAEs", porque: "Atividade no CNAE sem estar no objeto, ou o contrário, trava o registro." },
  { id: "endereco", titulo: "Endereço da sede idêntico no IPTU, na viabilidade e no contrato", porque: "Número, complemento ou CEP diferentes geram exigência." },
  { id: "socios", titulo: "Qualificação dos sócios completa e igual em tudo", porque: "Estado civil, regime de bens, profissão e documento precisam bater." },
  { id: "assinaturas", titulo: "Assinaturas e procuração válidas", porque: "Certificado vencido ou procuração sem poderes faz o pedido voltar." },
  { id: "taxas", titulo: "Taxas pagas e comprovante anexado", porque: "Sem o comprovante a Junta nem começa a analisar." },
];

// CPF com dígitos verificadores, para pegar erro de digitação antes da Junta.
export function cpfValido(cpf) {
  const d = String(cpf || "").replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

// O que dá para conferir sozinho com o que já está no cadastro. O resto
// fica na lista manual acima, marcada por quem prepara o processo.
export function conferenciaAutomatica(proc) {
  const achados = [];
  const cliente = proc.cliente || {};
  const socios = Array.isArray(cliente.socios) ? cliente.socios : [];
  const faltando = (proc.documentos || []).filter((d) => d.obrigatorio && !d.recebido);

  achados.push(
    faltando.length
      ? { ok: false, texto: `${faltando.length === 1 ? "Falta 1 documento obrigatório" : `Faltam ${faltando.length} documentos obrigatórios`}: ${listaNomes(faltando.map((d) => d.nome))}` }
      : { ok: true, texto: "Todos os documentos obrigatórios recebidos" },
  );

  if (socios.length) {
    const invalidos = socios.filter((s) => !cpfValido(s.cpf || s.documento));
    achados.push(
      invalidos.length
        ? { ok: false, texto: `CPF com erro de digitação: ${listaNomes(invalidos.map((s) => s.nome || "sócio sem nome"))}` }
        : { ok: true, texto: `CPF dos ${socios.length === 1 ? "sócio" : `${socios.length} sócios`} conferido` },
    );
  } else {
    achados.push({ ok: false, texto: "Nenhum sócio cadastrado no cliente" });
  }

  achados.push(cliente.cnaePrincipal ? { ok: true, texto: `CNAE principal: ${cliente.cnaePrincipal}` } : { ok: false, texto: "CNAE principal não preenchido" });

  const end = cliente.endereco || {};
  const cep = String(end.cep || "").replace(/\D/g, "");
  achados.push(
    end.logradouro && end.numero && cep.length === 8
      ? { ok: true, texto: "Endereço da sede completo, com número e CEP" }
      : { ok: false, texto: "Endereço da sede incompleto (rua, número ou CEP)" },
  );

  return achados;
}

export function resumoConferencia(proc, marcados = []) {
  const auto = conferenciaAutomatica(proc);
  const autoOk = auto.filter((a) => a.ok).length;
  const manualOk = ITENS_CONFERENCIA.filter((i) => marcados.includes(i.id)).length;
  const total = auto.length + ITENS_CONFERENCIA.length;
  const ok = autoOk + manualOk;
  return { auto, ok, total, completa: ok === total };
}

// A conferência fica gravada como um evento interno do processo, para não
// precisar de tabela nova. O texto guarda os itens marcados entre colchetes.
export const TIPO_CONFERENCIA = "conferencia";
export function descricaoConferencia(marcados, resumo) {
  return `Conferência antes de protocolar: ${resumo.ok} de ${resumo.total} itens ok [${marcados.join(",")}]`;
}
export function marcadosDoHistorico(eventos = []) {
  const ultimo = [...eventos].filter((e) => e.tipo === TIPO_CONFERENCIA).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))[0];
  const m = ultimo?.descricao?.match(/\[([^\]]*)\]/);
  return m && m[1] ? m[1].split(",").filter(Boolean) : [];
}
