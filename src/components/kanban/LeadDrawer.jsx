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
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, background: "rgba(11,11,11,.45)", zIndex: 1200 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: 520, maxWidth: "92vw", background: "#fff", overflowY: "auto", display: "flex", flexDirection: "column" }}
      >
        <div style={{ position: "sticky", top: 0, background: "#0B0B0B", color: "#fff", padding: "18px 20px", display: "flex", flexDirection: "column", gap: 10, zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{lead.nome}</div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "#9B9B9B", marginTop: 2 }}>
                {lead.servicoNome || "Serviço a definir"}
                {lead.proposta && ` · ${brl(lead.proposta.total)}`}
              </div>
            </div>
            <Tracked as="div" tag="kanban_drawer_fechar" onClick={onFechar} style={{ width: 28, height: 28, borderRadius: 7, background: "#1E1E1E", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <X size={15} />
            </Tracked>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Pilula fundo="#0A4D9E" cor="#fff">{NOMES_COLUNA[lead.coluna] || lead.coluna}</Pilula>
            <Pilula fundo="#1E1E1E" cor="#C8C8C8">{textoDias(dias)}</Pilula>
            {lead.responsavelNome && <Pilula fundo="#1E1E1E" cor="#C8C8C8">{lead.responsavelNome}</Pilula>}
          </div>
        </div>

        <div style={{ padding: "18px 20px", display: "flex", flexDirection: "column", gap: 22 }}>
          <div>
            <TituloSecao>Linha do tempo</TituloSecao>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {timeline === null && <div style={{ fontSize: 12.5, color: "#8C8C8C" }}>Carregando…</div>}
              {timeline?.length === 0 && <div style={{ fontSize: 12.5, color: "#8C8C8C" }}>Nada registrado ainda.</div>}
              {timeline?.map((ev, i) => (
                <div key={ev.id} style={{ display: "flex", gap: 11, paddingBottom: 14 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flex: "0 0 10px" }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: i === 0 ? "#0A4D9E" : "#0B0B0B", marginTop: 4 }} />
                    {i < timeline.length - 1 && <div style={{ flex: 1, width: 1.5, background: "#EDEDED" }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{ev.descricao}</div>
                    {ev.autor && <div style={{ fontSize: 12.5, color: "#6E6E6E", marginTop: 2 }}>{ev.autor}</div>}
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9B9B9B", fontVariantNumeric: "tabular-nums", marginTop: 2 }}>
                      {new Date(ev.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <TituloSecao>Dados do lead</TituloSecao>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 1, background: "#EDEDED", borderRadius: 10, overflow: "hidden" }}>
              {CAMPOS_FICHA.map((f) => {
                const bruto = lead[f.campo];
                const vazio = bruto == null || bruto === "";
                return (
                  <div key={f.campo} style={{ background: "#fff", padding: "10px 12px" }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: "#9B9B9B" }}>{f.label}</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: vazio ? "#C62828" : "#14181F", marginTop: 3 }}>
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
              <div style={{ border: "1.5px dashed #D5D5D5", borderRadius: 10, padding: "16px 14px", textAlign: "center", fontSize: 12.5, color: "#8C8C8C" }}>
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
                <div key={ev.id} style={{ background: "#F7F7F7", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{ev.descricao}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9B9B9B", marginTop: 4 }}>
                    {ev.autor || "—"} · {new Date(ev.criadoEm).toLocaleDateString("pt-BR")}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <TrackedInput
                tag="kanban_drawer_observacao"
                style={{ flex: 1, padding: "10px 12px", borderRadius: 8, border: "1.5px solid #E2E2E2", fontSize: 13, outline: "none" }}
                placeholder="Escrever observação"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && enviarObservacao()}
              />
              <Tracked as="div" tag="kanban_drawer_observacao_enviar" onClick={enviarObservacao} style={{ padding: "10px 14px", borderRadius: 8, background: "#0B0B0B", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                {enviando ? "…" : "Enviar"}
              </Tracked>
            </div>
          </div>
        </div>

        <div style={{ marginTop: "auto", padding: "16px 20px", borderTop: "1px solid #EDEDED", display: "flex", gap: 8, flexWrap: "wrap" }}>
          <RodapeAcoes lead={lead} onAcao={onAcao} onFechar={onFechar} />
          <Tracked
            as="div"
            tag="kanban_drawer_declinar"
            onClick={() => {
              onFechar();
              onDeclinar(lead);
            }}
            style={{ flex: "1 1 140px", padding: 12, borderRadius: 9, textAlign: "center", fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "#C62828", border: "1.5px solid #F2D2CE" }}
          >
            Declinar
          </Tracked>
        </div>
      </div>
    </div>
  );
}

function RodapeAcoes({ lead, onAcao, onFechar }) {
  const estilo = { flex: "1 1 140px", padding: 12, borderRadius: 9, textAlign: "center", fontSize: 12.5, fontWeight: 700, cursor: "pointer" };
  const primario = { ...estilo, background: "#0A4D9E", color: "#fff" };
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
        <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("recusada")} style={{ ...estilo, background: "#fff", border: "1.5px solid #E2E2E2" }}>Recusada</Tracked>
      </>
    );
  if (lead.coluna === "proposta_aceita") return <Tracked as="div" tag="kanban_drawer_acao" onClick={() => disparar("contrato_assinado")} style={primario}>Marcar como assinado</Tracked>;
  return null;
}

function LinhaDocumento({ nome, meta, url }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: "#F1F1F1", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <FileText size={15} color="#6E6E6E" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nome}</div>
        <div style={{ fontSize: 12, color: "#8C8C8C" }}>{meta}</div>
      </div>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" data-track="kanban_drawer_baixar" style={{ padding: "7px 12px", borderRadius: 7, border: "1.5px solid #E2E2E2", fontSize: 12, fontWeight: 700, color: "#0B0B0B", flexShrink: 0, display: "flex", alignItems: "center", gap: 5 }}>
          <Download size={12} /> Baixar
        </a>
      )}
    </div>
  );
}

function TituloSecao({ children }) {
  return <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".05em", color: "#8C8C8C", marginBottom: 10 }}>{children}</div>;
}

function Pilula({ fundo, cor, children }) {
  return <span style={{ padding: "4px 10px", borderRadius: 999, background: fundo, color: cor, fontSize: 11.5, fontWeight: 700 }}>{children}</span>;
}
