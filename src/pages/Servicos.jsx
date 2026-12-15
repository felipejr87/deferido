import { useEffect, useState } from "react";
import { CATS, brl } from "../data/mock.js";
import { buscarServicosReais } from "../lib/data.js";
import { Badge, EstadoVazio } from "../components/ui.jsx";

const gridCols = "minmax(220px,1.7fr) 112px 96px 112px 122px 104px";

export default function Servicos() {
  const [servicos, setServicos] = useState([]);
  const [real, setReal] = useState(false);

  useEffect(() => {
    buscarServicosReais().then((res) => {
      setServicos(res.dados);
      setReal(res.ok);
      if (res.ok) {
        try {
          localStorage.setItem("guia_passo_servicos", "1");
        } catch {
          // ignora — só afeta o guia de primeiro acesso
        }
      }
    });
  }, []);

  return (
    <div className="ol-page">
      <div style={{ marginBottom: 14 }}>
        {!real && (
          <Badge bg="var(--warning-soft)" fg="var(--warning)">
            Dados de exemplo
          </Badge>
        )}
      </div>
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, overflowX: "auto" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: gridCols,
            gap: 12,
            padding: "11px 18px",
            background: "var(--surface-2)",
            borderBottom: "1px solid var(--border)",
            fontSize: 12,
            color: "var(--text-4)",
          }}
        >
          <div>Serviço</div>
          <div>Categoria</div>
          <div>Cobrança</div>
          <div style={{ textAlign: "right" }}>Valor</div>
          <div style={{ textAlign: "right" }}>Custo terceiros</div>
          <div style={{ textAlign: "right" }}>Margem</div>
        </div>

        {servicos.length === 0 && (
          <EstadoVazio titulo="Seu catálogo está vazio" explicacao="Cadastre os serviços que vende. Assim as propostas ficam rápidas." />
        )}
        {servicos.map((s) => {
          const margemValor = s.valor - s.custo;
          const margemCor = margemValor / s.valor < 0.5 ? "var(--danger)" : "var(--success)";
          return (
            <div
              key={s.id}
              style={{
                display: "grid",
                gridTemplateColumns: gridCols,
                gap: 12,
                padding: "14px 18px",
                borderBottom: "1px solid var(--border-soft)",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <div style={{ fontWeight: 500 }}>{s.nome}</div>
                <div style={{ fontSize: 12, color: "var(--text-4)" }}>{s.etapas}</div>
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{CATS[s.cat]}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{s.cobranca === "recorrente" ? "Mensal" : "Pontual"}</div>
              <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500 }}>
                {s.cobranca === "recorrente" ? `${brl(s.valor)}/mês` : brl(s.valor)}
              </div>
              <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--text-3)" }}>
                {s.custo ? brl(s.custo) : "—"}
              </div>
              <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600, color: margemCor }}>
                {brl(margemValor)}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 14, fontSize: 12.5, color: "var(--text-4)" }}>
        Etapas e documentos exigidos são configurados por serviço e viram o checklist de todo processo novo desse tipo.
      </div>
    </div>
  );
}
