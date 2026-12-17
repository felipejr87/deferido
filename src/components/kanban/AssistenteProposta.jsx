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
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 660, maxWidth: "94vw", maxHeight: "92vh", overflowY: "auto", background: "var(--surface)", borderRadius: 8, display: "flex", flexDirection: "column" }}>
        <div style={{ position: "sticky", top: 0, background: "var(--surface)", color: "var(--text)", borderBottom: "1px solid var(--border)", padding: "18px 22px", display: "flex", flexDirection: "column", gap: 12, zIndex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-4)" }}>Assistente de proposta</div>
              <div style={{ fontSize: 18, fontWeight: 600, marginTop: 2 }}>{lead.nome}</div>
            </div>
            <Tracked as="div" tag="kanban_wizard_fechar" onClick={onFechar} className="ol-ajuda" style={{ width: 28, height: 28, borderRadius: 6, color: "var(--text-3)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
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
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: estado === "atual" ? "var(--accent)" : estado === "feito" ? "var(--accent-soft)" : "var(--surface-3)",
                    color: estado === "atual" ? "#fff" : estado === "feito" ? "var(--accent)" : "var(--text-4)",
                    border: "none",
                  }}
                >
                  <span style={{ width: 18, height: 18, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 600, background: estado === "atual" ? "var(--accent)" : estado === "feito" ? "var(--accent)" : "var(--surface-3)", color: estado === "futuro" ? "var(--text-4)" : "#fff" }}>{n}</span>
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
                  style={{ padding: 14, borderRadius: 6, border: `1px solid ${modelo === m.chave ? "var(--accent)" : "var(--border)"}`, background: modelo === m.chave ? "var(--accent-soft)" : "var(--surface)", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{m.nome}</div>
                    <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 3 }}>{m.descricao}</div>
                  </div>
                  {sugerido === m.chave && <span style={{ padding: "3px 9px", borderRadius: 8, background: "var(--accent)", color: "#fff", fontSize: 10.5, fontWeight: 600, flexShrink: 0 }}>sugerido</span>}
                </Tracked>
              ))}
            </div>
          )}

          {passo === 2 && (
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--accent)", marginBottom: 14 }}>Preenchido com os dados do lead.</div>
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
              {catalogo.carregando && <div style={{ fontSize: 12.5, color: "var(--text-4)" }}>Carregando catálogo…</div>}
              {catalogo.servicos.map((s) => (
                <Tracked
                  key={s.id}
                  as="div"
                  tag="kanban_wizard_servico"
                  data={{ servico_id: s.id }}
                  onClick={() => escolherServico(s)}
                  style={{ padding: "12px 14px", borderRadius: 6, border: `1px solid ${servico?.id === s.id ? "var(--accent)" : "var(--border)"}`, background: servico?.id === s.id ? "var(--accent-soft)" : "var(--surface)", cursor: "pointer", display: "flex", justifyContent: "space-between" }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{s.nome}</span>
                  <span style={{ fontSize: 13.5, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{brl(s.valor)}{s.cobranca === "recorrente" ? "/mês" : ""}</span>
                </Tracked>
              ))}
            </div>
          )}

          {passo === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <CampoWizard label="Honorário" value={honorario} onChange={setHonorario} numero tabular />
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>Validade</span>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  {[5, 7, 15].map((d) => (
                    <Tracked key={d} as="div" tag="kanban_wizard_validade" data={{ dias: d }} onClick={() => setValidadeDias(d)} style={{ padding: "9px 14px", borderRadius: 6, border: `1px solid ${validadeDias === d ? "var(--accent)" : "var(--border)"}`, background: validadeDias === d ? "var(--accent-soft)" : "var(--surface)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                      {d} dias
                    </Tracked>
                  ))}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>Cobrança</span>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  {[{ v: "mensal", l: "Mensal" }, { v: "pontual", l: "Pontual" }].map((o) => (
                    <Tracked key={o.v} as="div" tag="kanban_wizard_cobranca" data={{ cobranca: o.v }} onClick={() => setCobranca(o.v)} style={{ padding: "9px 14px", borderRadius: 6, border: `1px solid ${cobranca === o.v ? "var(--accent)" : "var(--border)"}`, background: cobranca === o.v ? "var(--accent-soft)" : "var(--surface)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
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
              <div style={{ fontSize: 12.5, color: "var(--accent)", marginTop: 14, fontWeight: 600 }}>Ao enviar, o card vai sozinho para Proposta enviada com o selo de validade.</div>
              {erro && <div style={{ fontSize: 12.5, color: "var(--danger)", marginTop: 10 }}>{erro}</div>}
            </div>
          )}
        </div>

        <div style={{ padding: "16px 22px", borderTop: "1px solid var(--border-soft)", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Tracked as="div" tag="kanban_wizard_voltar" onClick={() => (passo === 1 ? onFechar() : setPasso((p) => p - 1))} style={{ padding: "10px 16px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            {passo === 1 ? "Cancelar" : "Voltar"}
          </Tracked>
          {passo < 5 ? (
            <Tracked as="div" tag="kanban_wizard_continuar" onClick={() => setPasso((p) => p + 1)} style={{ padding: "10px 16px", borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Continuar
            </Tracked>
          ) : (
            <Tracked as="div" tag="kanban_wizard_enviar" onClick={enviando ? undefined : concluir} style={{ padding: "10px 16px", borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: enviando ? 0.6 : 1 }}>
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
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>{label}</span>
      <TrackedInput
        tag={`kanban_wizard_campo_${label}`}
        type={numero ? "number" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ padding: "11px 13px", borderRadius: 6, border: "1px solid var(--border)", fontSize: numero ? 15 : 14, fontWeight: 600, outline: "none", fontVariantNumeric: tabular ? "tabular-nums" : "normal" }}
      />
    </label>
  );
}

function LinhaRevisao({ label, valor }) {
  return (
    <tr style={{ borderBottom: "1px solid var(--border-soft)" }}>
      <td style={{ padding: "10px 0", color: "var(--text-3)", width: 140 }}>{label}</td>
      <td style={{ padding: "10px 0", fontWeight: 600 }}>{valor}</td>
    </tr>
  );
}
