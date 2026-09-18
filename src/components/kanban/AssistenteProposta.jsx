import { useState } from "react";
import { X } from "lucide-react";
import { Tracked, TrackedInput } from "../Tracked.jsx";
import { useCatalogo } from "../../hooks/useCatalogo.js";
import { gerarPropostaDoLead } from "../../lib/leads.js";
import { brl } from "./kanbanUtil.js";

const MODELOS = [
  { chave: "mensal", nome: "Assessoria contábil mensal", descricao: "Honorário recorrente, escopo padrão Open Legaliza.", cobranca: "mensal" },
  { chave: "abertura", nome: "Abertura de empresa", descricao: "Valor pontual, inclui taxas de registro.", cobranca: "pontual" },
  { chave: "avulso", nome: "Serviço avulso", descricao: "Alteração, baixa ou certidão específica.", cobranca: "pontual" },
];

function modeloSugerido(servicoNome) {
  const n = (servicoNome || "").toLowerCase();
  if (n.includes("mensal") || n.includes("contáb") || n.includes("contab")) return "mensal";
  if (n.includes("abertura")) return "abertura";
  return "avulso";
}

const PASSOS = ["Modelo", "Identificação", "Serviço", "Proposta", "Revisão"];

// design_handoff_kanban_comercial/README.md seção 8.
export default function AssistenteProposta({ lead, onFechar, onConcluido }) {
  const catalogo = useCatalogo();
  const sugerido = modeloSugerido(lead.servicoNome);

  const [passo, setPasso] = useState(1);
  const [modelo, setModelo] = useState(sugerido);
  const [ident, setIdent] = useState({
    cliente: lead.nome,
    documento: lead.documento || "",
    email: lead.email || "",
    telefone: lead.telefone || "",
    regime: lead.regimeTributario || "",
    cnae: lead.cnae || "",
  });
  const [servico, setServico] = useState(null);
  const [honorario, setHonorario] = useState("");
  const [validadeDias, setValidadeDias] = useState(7);
  const [cobranca, setCobranca] = useState(MODELOS.find((m) => m.chave === sugerido)?.cobranca || "pontual");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  const escolherServico = (s) => {
    setServico(s);
    setHonorario(String(s.valor));
  };

  const concluir = async () => {
    setEnviando(true);
    setErro(null);
    const res = await gerarPropostaDoLead({
      lead: { ...lead, documento: ident.documento, email: ident.email, telefone: ident.telefone },
      servico: servico || { nome: "Serviço combinado com o cliente" },
      honorario: Number(honorario) || 0,
      validadeDias: Number(validadeDias),
      cobranca,
    });
    setEnviando(false);
    if (!res.ok) {
      setErro(res.motivo);
      return;
    }
    window.open(`/propostas/${res.propostaId}/imprimir`, "_blank");
    onConcluido();
  };

  return (
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, background: "rgba(11,11,11,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 660, maxWidth: "94vw", maxHeight: "92vh", overflowY: "auto", background: "#fff", borderRadius: 14, display: "flex", flexDirection: "column" }}>
        <div style={{ position: "sticky", top: 0, background: "#0B0B0B", color: "#fff", padding: "18px 22px", display: "flex", flexDirection: "column", gap: 12, zIndex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9B9B9B", textTransform: "uppercase" }}>Assistente de proposta</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{lead.nome}</div>
            </div>
            <Tracked as="div" tag="kanban_wizard_fechar" onClick={onFechar} style={{ width: 28, height: 28, borderRadius: 7, background: "#1E1E1E", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <X size={15} />
            </Tracked>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {PASSOS.map((nome, i) => {
              const n = i + 1;
              const estado = n === passo ? "atual" : n < passo ? "feito" : "futuro";
              return (
                <span
                  key={nome}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 10px 5px 5px",
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: estado === "atual" ? "#0B0B0B" : estado === "feito" ? "#EAF1FB" : "#F5F5F5",
                    color: estado === "atual" ? "#fff" : estado === "feito" ? "#0A4D9E" : "#9B9B9B",
                    border: estado === "atual" ? "1px solid #333" : "none",
                  }}
                >
                  <span style={{ width: 18, height: 18, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, background: estado === "atual" ? "#0A4D9E" : estado === "feito" ? "#0A4D9E" : "#DDDDDD", color: estado === "futuro" ? "#9B9B9B" : "#fff" }}>{n}</span>
                  {nome}
                </span>
              );
            })}
          </div>
        </div>

        <div style={{ padding: 22, flex: 1 }}>
          {passo === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {MODELOS.map((m) => (
                <Tracked
                  key={m.chave}
                  as="div"
                  tag="kanban_wizard_modelo"
                  data={{ modelo: m.chave }}
                  onClick={() => {
                    setModelo(m.chave);
                    setCobranca(m.cobranca);
                  }}
                  style={{ padding: 14, borderRadius: 10, border: `1.5px solid ${modelo === m.chave ? "#0A4D9E" : "#E2E2E2"}`, background: modelo === m.chave ? "#EAF1FB" : "#fff", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{m.nome}</div>
                    <div style={{ fontSize: 12.5, color: "#6E6E6E", marginTop: 3 }}>{m.descricao}</div>
                  </div>
                  {sugerido === m.chave && <span style={{ padding: "3px 9px", borderRadius: 999, background: "#0A4D9E", color: "#fff", fontSize: 10.5, fontWeight: 700, flexShrink: 0 }}>sugerido</span>}
                </Tracked>
              ))}
            </div>
          )}

          {passo === 2 && (
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "#0A4D9E", marginBottom: 14 }}>Preenchido com os dados do lead.</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                <CampoWizard label="Cliente" value={ident.cliente} onChange={(v) => setIdent((s) => ({ ...s, cliente: v }))} />
                <CampoWizard label="CNPJ/CPF" value={ident.documento} onChange={(v) => setIdent((s) => ({ ...s, documento: v }))} />
                <CampoWizard label="E-mail" value={ident.email} onChange={(v) => setIdent((s) => ({ ...s, email: v }))} />
                <CampoWizard label="WhatsApp" value={ident.telefone} onChange={(v) => setIdent((s) => ({ ...s, telefone: v }))} />
                <CampoWizard label="Regime" value={ident.regime} onChange={(v) => setIdent((s) => ({ ...s, regime: v }))} />
                <CampoWizard label="CNAE" value={ident.cnae} onChange={(v) => setIdent((s) => ({ ...s, cnae: v }))} />
              </div>
            </div>
          )}

          {passo === 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {catalogo.carregando && <div style={{ fontSize: 12.5, color: "#8C8C8C" }}>Carregando catálogo…</div>}
              {catalogo.servicos.map((s) => (
                <Tracked
                  key={s.id}
                  as="div"
                  tag="kanban_wizard_servico"
                  data={{ servico_id: s.id }}
                  onClick={() => escolherServico(s)}
                  style={{ padding: "12px 14px", borderRadius: 10, border: `1.5px solid ${servico?.id === s.id ? "#0A4D9E" : "#E2E2E2"}`, background: servico?.id === s.id ? "#EAF1FB" : "#fff", cursor: "pointer", display: "flex", justifyContent: "space-between" }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{s.nome}</span>
                  <span style={{ fontSize: 13.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{brl(s.valor)}{s.cobranca === "recorrente" ? "/mês" : ""}</span>
                </Tracked>
              ))}
            </div>
          )}

          {passo === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <CampoWizard label="Honorário" value={honorario} onChange={setHonorario} numero tabular />
              <div>
                <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: "#6E6E6E" }}>Validade</span>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  {[5, 7, 15].map((d) => (
                    <Tracked key={d} as="div" tag="kanban_wizard_validade" data={{ dias: d }} onClick={() => setValidadeDias(d)} style={{ padding: "9px 14px", borderRadius: 9, border: `1.5px solid ${validadeDias === d ? "#0A4D9E" : "#E2E2E2"}`, background: validadeDias === d ? "#EAF1FB" : "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                      {d} dias
                    </Tracked>
                  ))}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: "#6E6E6E" }}>Cobrança</span>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  {[{ v: "mensal", l: "Mensal" }, { v: "pontual", l: "Pontual" }].map((o) => (
                    <Tracked key={o.v} as="div" tag="kanban_wizard_cobranca" data={{ cobranca: o.v }} onClick={() => setCobranca(o.v)} style={{ padding: "9px 14px", borderRadius: 9, border: `1.5px solid ${cobranca === o.v ? "#0A4D9E" : "#E2E2E2"}`, background: cobranca === o.v ? "#EAF1FB" : "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                      {o.l}
                    </Tracked>
                  ))}
                </div>
              </div>
            </div>
          )}

          {passo === 5 && (
            <div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                <tbody>
                  <LinhaRevisao label="Cliente" valor={ident.cliente} />
                  <LinhaRevisao label="Documento" valor={ident.documento || "—"} />
                  <LinhaRevisao label="Serviço" valor={servico?.nome || "Serviço combinado com o cliente"} />
                  <LinhaRevisao label="Honorário" valor={`${brl(honorario)}${cobranca === "mensal" ? "/mês" : ""}`} />
                  <LinhaRevisao label="Validade" valor={`${validadeDias} dias`} />
                </tbody>
              </table>
              <div style={{ fontSize: 12.5, color: "#0A4D9E", marginTop: 14, fontWeight: 600 }}>Ao enviar, o card vai sozinho para Proposta enviada com o selo de validade.</div>
              {erro && <div style={{ fontSize: 12.5, color: "#C62828", marginTop: 10 }}>{erro}</div>}
            </div>
          )}
        </div>

        <div style={{ padding: "16px 22px", borderTop: "1px solid #EDEDED", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Tracked as="div" tag="kanban_wizard_voltar" onClick={() => (passo === 1 ? onFechar() : setPasso((p) => p - 1))} style={{ padding: "10px 16px", borderRadius: 9, border: "1.5px solid #E2E2E2", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            {passo === 1 ? "Cancelar" : "Voltar"}
          </Tracked>
          {passo < 5 ? (
            <Tracked as="div" tag="kanban_wizard_continuar" onClick={() => setPasso((p) => p + 1)} style={{ padding: "10px 16px", borderRadius: 9, background: "#0A4D9E", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Continuar
            </Tracked>
          ) : (
            <Tracked as="div" tag="kanban_wizard_enviar" onClick={enviando ? undefined : concluir} style={{ padding: "10px 16px", borderRadius: 9, background: "#0A4D9E", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", opacity: enviando ? 0.6 : 1 }}>
              {enviando ? "Enviando…" : "Enviar proposta"}
            </Tracked>
          )}
        </div>
      </div>
    </div>
  );
}

function CampoWizard({ label, value, onChange, numero, tabular }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: "#6E6E6E" }}>{label}</span>
      <TrackedInput
        tag={`kanban_wizard_campo_${label}`}
        type={numero ? "number" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ padding: "11px 13px", borderRadius: 9, border: "1.5px solid #E2E2E2", fontSize: numero ? 15 : 14, fontWeight: 700, outline: "none", fontVariantNumeric: tabular ? "tabular-nums" : "normal" }}
      />
    </label>
  );
}

function LinhaRevisao({ label, valor }) {
  return (
    <tr style={{ borderBottom: "1px solid #EEF0F3" }}>
      <td style={{ padding: "10px 0", color: "#6E6E6E", width: 140 }}>{label}</td>
      <td style={{ padding: "10px 0", fontWeight: 700 }}>{valor}</td>
    </tr>
  );
}
