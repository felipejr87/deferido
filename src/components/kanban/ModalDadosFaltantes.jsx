import { useState } from "react";
import { Tracked, TrackedInput } from "../Tracked.jsx";
import { REQUISITOS_COLUNA, NOMES_COLUNA } from "./kanbanUtil.js";

const ORIGENS = ["Instagram", "WhatsApp", "Indicação", "Site", "Google"];
const REGIMES = ["MEI", "Simples Nacional", "Lucro Presumido", "Lucro Real"];

// Mini-modal ao arrastar/mover pra uma coluna com requisito faltando —
// design_handoff_kanban_comercial/README.md seção 6. Só mostra os campos
// que realmente faltam.
export default function ModalDadosFaltantes({ lead, destino, onCancelar, onSalvar }) {
  const requisitos = REQUISITOS_COLUNA[destino] || [];
  const faltando = requisitos.filter((r) => {
    if (r.campo === "documento") return !lead.documento;
    if (r.campo === "regime_tributario") return !lead.regimeTributario;
    if (r.campo === "telefone") return !lead.telefone;
    if (r.campo === "origem") return !lead.origem;
    if (r.campo === "honorario") return true; // sempre pede — não tem "honorário do lead"
    if (r.campo === "arquivo") return true;
    return false;
  });

  const [valores, setValores] = useState(() => Object.fromEntries(faltando.map((r) => [r.campo, ""])));
  const [arquivo, setArquivo] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const tudoPreenchido = faltando.every((r) => (r.campo === "arquivo" ? arquivo : String(valores[r.campo] || "").trim()));

  const salvar = async () => {
    setSalvando(true);
    const dados = { ...valores };
    if (arquivo) dados.arquivo = arquivo;
    await onSalvar(dados);
    setSalvando(false);
  };

  return (
    <div onClick={onCancelar} style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 440, maxWidth: "92vw", background: "var(--surface)", borderRadius: 8, boxShadow: "0 24px 60px rgba(0,0,0,.3)", padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-4)" }}>Faltam dados para {NOMES_COLUNA[destino]}</div>
          <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>{lead.nome}</div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>Preencha só o que falta e o lead avança.</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {faltando.map((r) => (
            <label key={r.campo} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>{r.label}</span>
              {r.campo === "arquivo" ? (
                <input type="file" accept="application/pdf" onChange={(e) => setArquivo(e.target.files?.[0] || null)} style={{ fontSize: 13 }} />
              ) : r.campo === "origem" ? (
                <TrackedInput as="select" tag="kanban_modal_origem" style={inputStyle} value={valores.origem} onChange={(e) => setValores((v) => ({ ...v, origem: e.target.value }))}>
                  <option value="">Selecione…</option>
                  {ORIGENS.map((o) => <option key={o} value={o}>{o}</option>)}
                </TrackedInput>
              ) : r.campo === "regime_tributario" ? (
                <TrackedInput as="select" tag="kanban_modal_regime" style={inputStyle} value={valores.regime_tributario} onChange={(e) => setValores((v) => ({ ...v, regime_tributario: e.target.value }))}>
                  <option value="">Selecione…</option>
                  {REGIMES.map((o) => <option key={o} value={o}>{o}</option>)}
                </TrackedInput>
              ) : (
                <TrackedInput
                  tag={`kanban_modal_${r.campo}`}
                  style={inputStyle}
                  type={r.campo === "honorario" ? "number" : "text"}
                  value={valores[r.campo]}
                  onChange={(e) => setValores((v) => ({ ...v, [r.campo]: e.target.value }))}
                />
              )}
            </label>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Tracked as="div" tag="kanban_modal_cancelar" onClick={onCancelar} style={{ padding: "10px 16px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            Cancelar
          </Tracked>
          <Tracked
            as="div"
            tag="kanban_modal_salvar"
            onClick={tudoPreenchido && !salvando ? salvar : undefined}
            style={{
              padding: "10px 16px",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              cursor: tudoPreenchido ? "pointer" : "not-allowed",
              background: tudoPreenchido ? "var(--accent)" : "var(--border-soft)",
              color: tudoPreenchido ? "#fff" : "var(--text-4)",
            }}
          >
            {salvando ? "Salvando…" : "Salvar e mover"}
          </Tracked>
        </div>
      </div>
    </div>
  );
}

const inputStyle = { padding: "11px 13px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 14, fontWeight: 600, outline: "none" };
