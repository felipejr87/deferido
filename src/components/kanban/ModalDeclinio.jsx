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
    <div onClick={onCancelar} style={{ position: "fixed", inset: 0, background: "rgba(11,11,11,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 400, maxWidth: "92vw", background: "#fff", borderRadius: 14, padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>Declinar {lead.nome}</div>
          <div style={{ fontSize: 13, color: "#6E6E6E", marginTop: 4 }}>O motivo alimenta o relatório de perdas.</div>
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
                borderRadius: 9,
                border: `1.5px solid ${motivo === m ? "#0A4D9E" : "#E2E2E2"}`,
                background: motivo === m ? "#EAF1FB" : "#fff",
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
          <Tracked as="div" tag="kanban_declinio_cancelar" onClick={onCancelar} style={{ padding: "10px 16px", borderRadius: 9, border: "1.5px solid #E2E2E2", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            Cancelar
          </Tracked>
          <Tracked
            as="div"
            tag="kanban_declinio_confirmar"
            onClick={motivo && !salvando ? confirmar : undefined}
            style={{
              padding: "10px 16px",
              borderRadius: 9,
              fontSize: 13,
              fontWeight: 700,
              cursor: motivo ? "pointer" : "not-allowed",
              background: motivo ? "#0A4D9E" : "#EDEDED",
              color: motivo ? "#fff" : "#9B9B9B",
            }}
          >
            {salvando ? "Movendo…" : "Mover para Perdidos"}
          </Tracked>
        </div>
      </div>
    </div>
  );
}
