import { useState } from "react";
import { Tracked } from "../Tracked.jsx";
import { MOTIVOS_PERDA } from "./kanbanUtil.js";

// design_handoff_kanban_comercial/README.md seção 7.
export default function ModalDeclinio({ lead, onCancelar, onConfirmar }) {
  const [motivo, setMotivo] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const confirmar = async () => {
    setSalvando(true);
    await onConfirmar(motivo);
    setSalvando(false);
  };

  return (
    <div onClick={onCancelar} style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 400, maxWidth: "92vw", background: "var(--surface)", borderRadius: 8, padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Declinar {lead.nome}</div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>O motivo alimenta o relatório de perdas.</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {MOTIVOS_PERDA.map((m) => (
            <Tracked
              key={m}
              as="div"
              tag="kanban_declinio_motivo"
              data={{ motivo: m }}
              onClick={() => setMotivo(m)}
              style={{
                padding: "12px 13px",
                borderRadius: 6,
                border: `1px solid ${motivo === m ? "var(--accent)" : "var(--border)"}`,
                background: motivo === m ? "var(--accent-soft)" : "var(--surface)",
                fontSize: 13.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {m}
            </Tracked>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Tracked as="div" tag="kanban_declinio_cancelar" onClick={onCancelar} style={{ padding: "10px 16px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            Cancelar
          </Tracked>
          <Tracked
            as="div"
            tag="kanban_declinio_confirmar"
            onClick={motivo && !salvando ? confirmar : undefined}
            style={{
              padding: "10px 16px",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              cursor: motivo ? "pointer" : "not-allowed",
              background: motivo ? "var(--accent)" : "var(--border-soft)",
              color: motivo ? "#fff" : "var(--text-4)",
            }}
          >
            {salvando ? "Movendo…" : "Mover para Perdidos"}
          </Tracked>
        </div>
      </div>
    </div>
  );
}
