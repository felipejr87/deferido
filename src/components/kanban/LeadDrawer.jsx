import { useEffect, useState } from "react";
import { X, FileText, Download } from "lucide-react";
import { Tracked, TrackedInput } from "../Tracked.jsx";
import { buscarTimelineLead, adicionarObservacao } from "../../lib/leads.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { brl, textoDias, diasDesde, NOMES_COLUNA } from "./kanbanUtil.js";

const CAMPOS_FICHA = [
  { campo: "telefone", label: "WhatsApp" },
  { campo: "email", label: "E-mail" },
  { campo: "origem", label: "Origem" },
  { campo: "documento", label: "CNPJ/CPF" },
  { campo: "regimeTributario", label: "Regime" },
  { campo: "cnae", label: "CNAE" },
  { campo: "porte", label: "Porte" },
  { campo: "faturamentoMedio", label: "Faturamento", formato: (v) => brl(v) },
  { campo: "nfsMes", label: "NFs por mês" },
  { campo: "empregadosClt", label: "Empregados" },
];

// design_handoff_kanban_comercial/README.md seção 5.
export default function LeadDrawer({ lead, onFechar, onAcao, onDeclinar }) {
  const { session } = useAuth();
  const [timeline, setTimeline] = useState(null);
  const [observacao, setObservacao] = useState("");
  const [enviando, setEnviando] = useState(false);

  const carregarTimeline = () => buscarTimelineLead(lead.id).then((res) => setTimeline(res.ok ? res.dados : []));

  useEffect(() => {
    carregarTimeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  const enviarObservacao = async () => {
    if (!observacao.trim()) return;
    setEnviando(true);
    await adicionarObservacao(lead.id, observacao.trim(), session?.usuarioId);
    setObservacao("");
    await carregarTimeline();
    setEnviando(false);
  };

  const dias = diasDesde(lead.atualizadoEm);

  return (
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,.45)", zIndex: 1200 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: 520, maxWidth: "92vw", background: "var(--surface)", overflowY: "auto", display: "flex", flexDirection: "column" }}
      >
        <div style={{ position: "sticky", top: 0, background: "var(--surface)", color: "var(--text)", borderBottom: "1px solid var(--border)", padding: "18px 20px", display: "flex", flexDirection: "column", gap: 10, zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 600 }}>{lead.nome}</div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-4)", marginTop: 2 }}>
                {lead.servicoNome || "Serviço a definir"}
                {lead.proposta && ` · ${brl(lead.proposta.total)}`}
              </div>
            </div>
            <Tracked as="div" tag="kanban_drawer_fechar" onClick={onFechar} className="ol-ajuda" style={{ width: 28, height: 28, borderRadius: 6, color: "var(--text-3)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <X size={15} />
            </Tracked>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Pilula fundo="var(--accent-soft)" cor="var(--accent)">{NOMES_COLUNA[lead.coluna] || lead.coluna}</Pilula>
            <Pilula fundo="var(--surface-3)" cor="var(--text-2)">{textoDias(dias)}</Pilula>
            {lead.responsavelNome && <Pilula fundo="var(--surface-3)" cor="var(--text-2)">{lead.responsavelNome}</Pilula>}
          </div>
        </div>

        <div style={{ padding: "18px 20px", display: "flex", flexDirection: "column", gap: 22 }}>
          <div>
            <TituloSecao>Linha do tempo</TituloSecao>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {timeline === null && <div style={{ fontSize: 12.5, color: "var(--text-4)" }}>Carregando…</div>}
              {timeline?.length === 0 && <div style={{ fontSize: 12.5, color: "var(--text-4)" }}>Nada registrado ainda.</div>}
              {timeline?.map((ev, i) => (
                <div key={ev.id} style={{ display: "flex", gap: 11, paddingBottom: 14 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flex: "0 0 10px" }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: i === 0 ? "var(--accent)" : "var(--text)", marginTop: 4 }} />
                    {i < timeline.length - 1 && <div style={{ flex: 1, width: 1.5, background: "var(--border-soft)" }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.descricao}</div>
                    {ev.autor && <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{ev.autor}</div>}
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-4)", fontVariantNumeric: "tabular-nums", marginTop: 2 }}>
                      {new Date(ev.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <TituloSecao>Dados do lead</TituloSecao>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 1, background: "var(--border-soft)", borderRadius: 6, overflow: "hidden" }}>
              {CAMPOS_FICHA.map((f) => {
                const bruto = lead[f.campo];
                const vazio = bruto == null || bruto === "";
                return (
                  <div key={f.campo} style={{ background: "var(--surface)", padding: "10px 12px" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-4)" }}>{f.label}</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: vazio ? "var(--danger)" : "var(--text)", marginTop: 3 }}>
                      {vazio ? "faltando" : f.formato ? f.formato(bruto) : bruto}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <TituloSecao>Propostas e contratos</TituloSecao>
            {!lead.proposta ? (
              <div style={{ border: "1.5px dashed var(--border)", borderRadius: 6, padding: "16px 14px", textAlign: "center", fontSize: 12.5, color: "var(--text-4)" }}>
                Nenhum documento gerado ainda.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <LinhaDocumento nome={`Proposta ${String(lead.proposta.numero).padStart(4, "0")}.pdf`} meta={`R$ ${lead.proposta.total} · ${lead.proposta.status}`} />
                {lead.proposta.contratoArquivoUrl && (
                  <LinhaDocumento nome="Contrato assinado.pdf" meta="Assinado" url={lead.proposta.contratoArquivoUrl} />
                )}
              </div>
            )}
          </div>

          <div>
            <TituloSecao>Observações</TituloSecao>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
              {timeline?.filter((e) => e.tipo === "observacao").map((ev) => (
                <div key={ev.id} style={{ background: "var(--surface-2)", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{ev.descricao}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-4)", marginTop: 4 }}>
                    {ev.autor || "—"} · {new Date(ev.criadoEm).toLocaleDateString("pt-BR")}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <TrackedInput
                tag="kanban_drawer_observacao"
                style={{ flex: 1, padding: "10px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 13, outline: "none" }}
                placeholder="Escrever observação"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && enviarObservacao()}
              />
              <Tracked as="div" tag="kanban_drawer_observacao_enviar" onClick={enviarObservacao} style={{ padding: "10px 14px", borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
                {enviando ? "…" : "Enviar"}
              </Tracked>
            </div>
          </div>
        </div>

        <div style={{ marginTop: "auto", padding: "16px 20px", borderTop: "1px solid var(--border-soft)", display: "flex", gap: 8, flexWrap: "wrap" }}>
          <RodapeAcoes lead={lead} onAcao={onAcao} onFechar={onFechar} />
          <Tracked
            as="div"
            tag="kanban_drawer_declinar"
            onClick={() => {
              onFechar();
              onDeclinar(lead);
            }}
            style={{ flex: "1 1 140px", padding: 12, borderRadius: 6, textAlign: "center", fontSize: 12.5, fontWeight: 600, cursor: "pointer", color: "var(--danger)", border: "1px solid #F2D2CE" }}
          >
            Declinar
          </Tracked>
        </div>
      </div>
    </div>
  );
}

function RodapeAcoes({ lead, onAcao, onFechar }) {
  const estilo = { flex: "1 1 140px", padding: 12, borderRadius: 6, textAlign: "center", fontSize: 12.5, fontWeight: 600, cursor: "pointer" };
  const primario = { ...estilo, background: "var(--accent)", color: "#fff" };
  const disparar = (destino) => {
    onFechar();
    onAcao(lead, destino);
  };
  if (lead.coluna === "prospectado") return <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("negociacao")} style={primario}>Iniciar negociação</Tracked>;
  if (lead.coluna === "negociacao") return <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("wizard")} style={primario}>Gerar proposta</Tracked>;
  if (lead.coluna === "proposta_enviada")
    return (
      <>
        <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("proposta_aceita")} style={primario}>Aceita</Tracked>
        <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("recusada")} style={{ ...estilo, background: "var(--surface)", border: "1px solid var(--border)" }}>Recusada</Tracked>
      </>
    );
  if (lead.coluna === "proposta_aceita") return <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("contrato_assinado")} style={primario}>Marcar como assinado</Tracked>;
  return null;
}

function LinhaDocumento({ nome, meta, url }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 32, height: 32, borderRadius: 6, background: "var(--border-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <FileText size={15} color="var(--text-3)" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nome}</div>
        <div style={{ fontSize: 12, color: "var(--text-4)" }}>{meta}</div>
      </div>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" data-track="kanban_drawer_baixar" style={{ padding: "7px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 12, fontWeight: 600, color: "var(--text)", flexShrink: 0, display: "flex", alignItems: "center", gap: 5 }}>
          <Download size={12} /> Baixar
        </a>
      )}
    </div>
  );
}

function TituloSecao({ children }) {
  return <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-4)", marginBottom: 10 }}>{children}</div>;
}

function Pilula({ fundo, cor, children }) {
  return <span style={{ padding: "2px 8px", lineHeight: "18px", borderRadius: 4, background: fundo, color: cor, fontSize: 12, fontWeight: 500 }}>{children}</span>;
}
