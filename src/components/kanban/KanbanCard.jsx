import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Tracked } from "../Tracked.jsx";
import { diasDesde, textoDias, corBadgeDias, seloValidade, paletaAvatar, iniciais, brl } from "./kanbanUtil.js";

// Card de lead — design_handoff_kanban_comercial/README.md seção 2.
// `arrastando` controla o opacity .4 durante o drag; `onAbrir` abre o
// drawer (clique no card, exceto em botões/menu — parar propagação).
export default function KanbanCard({ lead, arrastando, onAbrir, onAcao, onDeclinar, draggable, onDragStart, onDragEnd }) {
  const [menuAberto, setMenuAberto] = useState(false);
  const dias = diasDesde(lead.atualizadoEm);
  const corDias = corBadgeDias(dias);
  const selo = lead.proposta?.validade && (lead.coluna === "proposta_enviada" || lead.coluna === "proposta_aceita") ? seloValidade(lead.proposta.validade) : null;
  const vencida = selo?.vencida && lead.coluna === "proposta_enviada";
  const paleta = paletaAvatar(lead.responsavelId || lead.responsavelNome || lead.id);

  const pararPropagacao = (fn) => (e) => {
    e.stopPropagation();
    fn?.(e);
  };

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => onDragStart?.(e, lead)}
      onDragEnd={onDragEnd}
      onClick={() => onAbrir(lead)}
      style={{
        background: "var(--surface)",
        border: `1px solid ${vencida ? "var(--danger-border)" : "var(--border)"}`,
        borderRadius: 6,
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 9,
        boxShadow: "0 1px 1px rgba(16,24,40,.04)",
        cursor: "pointer",
        opacity: arrastando ? 0.4 : 1,
        transition: "border-color .12s ease",
      }}
      className="ol-kanban-card"
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3 }}>{lead.nome}</div>
          <div>
            <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 4, background: "var(--surface-3)", color: "var(--text-2)", fontSize: 12, fontWeight: 500 }}>
              {lead.servicoNome || "Serviço a definir"}
            </span>
          </div>
        </div>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <Tracked
            as="div"
            tag="kanban_card_menu"
            data={{ lead_id: lead.id }}
            onClick={pararPropagacao(() => setMenuAberto((v) => !v))}
            style={{ width: 24, height: 24, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-4)", cursor: "pointer" }}
          >
            <MoreHorizontal size={15} strokeWidth={2.5} />
          </Tracked>
          {menuAberto && (
            <div
              onClick={pararPropagacao(() => {})}
              style={{ position: "absolute", top: 26, right: 0, zIndex: 20, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, boxShadow: "0 8px 24px rgba(0,0,0,.15)", minWidth: 160, overflow: "hidden" }}
            >
              <Tracked
                as="div"
                tag="kanban_card_abrir_ficha"
                onClick={pararPropagacao(() => {
                  setMenuAberto(false);
                  onAbrir(lead);
                })}
                style={{ padding: "10px 13px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Abrir ficha completa
              </Tracked>
              <Tracked
                as="div"
                tag="kanban_card_declinar"
                onClick={pararPropagacao(() => {
                  setMenuAberto(false);
                  onDeclinar(lead);
                })}
                style={{ padding: "10px 13px", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "var(--danger)" }}
              >
                Declinar lead
              </Tracked>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {lead.proposta ? (
          <span style={{ fontSize: 15, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{brl(lead.proposta.total)}</span>
        ) : (
          <span style={{ fontSize: 15, fontWeight: 600, color: "var(--text-4)" }}>sem valor</span>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <div style={{ width: 22, height: 22, borderRadius: "50%", background: paleta.bg, color: paleta.fg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 600 }} title={lead.responsavelNome}>
            {iniciais(lead.responsavelNome)}
          </div>
          <span style={{ padding: "2px 7px", borderRadius: 5, fontSize: 11, fontWeight: 600, fontVariantNumeric: "tabular-nums", background: corDias.bg, color: corDias.fg }}>
            {textoDias(dias)}
          </span>
        </div>
      </div>

      {selo && (
        <div style={{ padding: "6px 9px", borderRadius: 6, fontSize: 11.5, fontWeight: 600, background: selo.bg, color: selo.fg }}>{selo.texto}</div>
      )}
      {lead.coluna === "contrato_assinado" && (
        <div style={{ padding: "6px 9px", borderRadius: 6, fontSize: 11.5, fontWeight: 600, background: "var(--success-soft)", color: "var(--success)" }}>Enviado para operação</div>
      )}

      {lead.coluna === "negociacao" && <ChecklistNegociacao lead={lead} />}

      <BotaoAcao lead={lead} onAcao={onAcao} pararPropagacao={pararPropagacao} />
    </div>
  );
}

const CAMPOS_PROPOSTA = ["documento", "regimeTributario", "telefone", "email", "cnae", "faturamentoMedio"];

function ChecklistNegociacao({ lead }) {
  const preenchidos = CAMPOS_PROPOSTA.filter((c) => lead[c] != null && lead[c] !== "").length;
  const pct = Math.round((preenchidos / CAMPOS_PROPOSTA.length) * 100);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-3)" }}>{preenchidos}/{CAMPOS_PROPOSTA.length} dados para proposta</span>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-3)" }}>{pct}%</span>
      </div>
      <div style={{ height: 4, borderRadius: 3, background: "var(--border-soft)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent)" }} />
      </div>
    </div>
  );
}

function BotaoAcao({ lead, onAcao, pararPropagacao }) {
  const primario = { flex: 1, padding: "9px 10px", borderRadius: 6, fontSize: 12.5, fontWeight: 600, textAlign: "center", cursor: "pointer", background: "var(--accent)", color: "#fff" };
  const secundario = { ...primario, background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" };

  if (lead.coluna === "prospectado") {
    return (
      <Tracked as="div" tag="kanban_acao" data={{ lead_id: lead.id, acao: "iniciar_negociacao" }} onClick={pararPropagacao(() => onAcao(lead, "negociacao"))} style={primario}>
        Iniciar negociação
      </Tracked>
    );
  }
  if (lead.coluna === "negociacao") {
    return (
      <Tracked as="div" tag="kanban_acao" data={{ lead_id: lead.id, acao: "gerar_proposta" }} onClick={pararPropagacao(() => onAcao(lead, "wizard"))} style={primario}>
        Gerar proposta
      </Tracked>
    );
  }
  if (lead.coluna === "proposta_enviada") {
    return (
      <div style={{ display: "flex", gap: 8 }}>
        <Tracked as="div" tag="kanban_acao" data={{ lead_id: lead.id, acao: "aceita" }} onClick={pararPropagacao(() => onAcao(lead, "proposta_aceita"))} style={primario}>
          Aceita
        </Tracked>
        <Tracked as="div" tag="kanban_acao" data={{ lead_id: lead.id, acao: "recusada" }} onClick={pararPropagacao(() => onAcao(lead, "recusada"))} style={secundario}>
          Recusada
        </Tracked>
      </div>
    );
  }
  if (lead.coluna === "proposta_aceita") {
    return (
      <Tracked as="div" tag="kanban_acao" data={{ lead_id: lead.id, acao: "marcar_assinado" }} onClick={pararPropagacao(() => onAcao(lead, "contrato_assinado"))} style={primario}>
        Marcar como assinado
      </Tracked>
    );
  }
  return null;
}
