import { useEffect, useState } from "react";
import { getAuditLog } from "../lib/analytics.js";
import { Page, Table, Th, Row, Badge, EstadoVazio } from "../components/ui.jsx";

const ACAO_COR = {
  criou: { bg: "var(--success-soft)", fg: "var(--success)" },
  editou: { bg: "var(--accent-soft)", fg: "var(--accent)" },
  deletou: { bg: "var(--danger-soft)", fg: "var(--danger)" },
  enviou: { bg: "var(--warning-soft)", fg: "var(--warning)" },
  aceitou: { bg: "var(--success-soft)", fg: "var(--success)" },
};

const gridCols = "150px 110px 110px minmax(220px,1fr) 130px";

export default function Auditoria() {
  const [log, setLog] = useState([]);

  useEffect(() => {
    setLog(getAuditLog());
    const id = setInterval(() => setLog(getAuditLog()), 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <Page>
      <div style={{ fontSize: 12.5, color: "var(--text-4)", marginBottom: 14 }}>
        Toda ação relevante do escritório (proposta aceita, etapa concluída, usuário desativado, dados exportados...)
        fica registrada aqui, com data, hora e responsável.
      </div>

      {log.length === 0 ? (
        <EstadoVazio titulo="Nada registrado ainda" explicacao="Toda alteração no sistema fica registrada aqui." />
      ) : (
        <>
          <Table cols={gridCols}>
            <Th>Quando</Th>
            <Th>Entidade</Th>
            <Th>Ação</Th>
            <Th>Evento</Th>
            <Th>Usuário</Th>
          </Table>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderTop: "none", borderRadius: "0 0 9px 9px", overflowX: "auto" }}>
            {log.map((entry) => {
              const cor = ACAO_COR[entry.acao] ?? { bg: "var(--surface-3)", fg: "var(--text-3)" };
              return (
                <Row key={entry.id} cols={gridCols}>
                  <div style={{ fontSize: 12, color: "var(--text-4)", fontVariantNumeric: "tabular-nums" }}>
                    {new Date(entry.criado_em).toLocaleString("pt-BR")}
                  </div>
                  <div style={{ fontSize: 12.5, textTransform: "capitalize" }}>{entry.entidade}</div>
                  <div>
                    <Badge bg={cor.bg} fg={cor.fg}>
                      {entry.acao}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", fontFamily: "monospace" }}>{entry.evento}</div>
                  <div style={{ fontSize: 12.5 }}>{entry.usuario}</div>
                </Row>
              );
            })}
          </div>
        </>
      )}
    </Page>
  );
}
