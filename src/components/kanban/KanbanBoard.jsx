import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Tracked, TrackedInput } from "../Tracked.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { useIsMobile } from "../../hooks/useIsMobile.js";
import { buscarLeadsKanban, moverLead, declinarLead, reabrirLead, criarLead } from "../../lib/leads.js";
import { transicionar } from "../../lib/fluxo.js";
import KanbanCard from "./KanbanCard.jsx";
import LeadDrawer from "./LeadDrawer.jsx";
import ModalDadosFaltantes from "./ModalDadosFaltantes.jsx";
import ModalDeclinio from "./ModalDeclinio.jsx";
import AssistenteProposta from "./AssistenteProposta.jsx";
import { COLUNAS, NOMES_COLUNA, DICAS_COLUNA_VAZIA, MARCADOR_COLUNA, REQUISITOS_COLUNA, brl } from "./kanbanUtil.js";

const ORIGENS = ["Instagram", "WhatsApp", "Indicação", "Site", "Google"];

export default function KanbanBoard() {
  const { session } = useAuth();
  const { avisar } = useToast();
  const isMobile = useIsMobile();

  const [leads, setLeads] = useState(null);
  const [busca, setBusca] = useState("");
  const [responsavelFiltro, setResponsavelFiltro] = useState("");
  const [verPerdidos, setVerPerdidos] = useState(false);
  const [abaMobile, setAbaMobile] = useState("prospectado");

  const [drawerLead, setDrawerLead] = useState(null);
  const [modalFaltando, setModalFaltando] = useState(null); // { lead, destino }
  const [modalPerda, setModalPerda] = useState(null); // lead
  const [wizardLead, setWizardLead] = useState(null);
  const [novoAberto, setNovoAberto] = useState(false);
  const [arrastandoId, setArrastandoId] = useState(null);
  const [colunaSobre, setColunaSobre] = useState(null);

  const carregar = () => buscarLeadsKanban().then((res) => setLeads(res.dados));
  useEffect(() => {
    carregar();
  }, []);

  const responsaveis = useMemo(() => [...new Map((leads || []).filter((l) => l.responsavelId).map((l) => [l.responsavelId, l.responsavelNome])).entries()], [leads]);

  const filtrados = useMemo(() => {
    if (!leads) return [];
    const q = busca.trim().toLowerCase();
    return leads.filter((l) => {
      if (responsavelFiltro && l.responsavelId !== responsavelFiltro) return false;
      if (q && !l.nome.toLowerCase().includes(q) && !(l.documento || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [leads, busca, responsavelFiltro]);

  const perdidos = filtrados.filter((l) => l.coluna === "perdidos");
  const porColuna = Object.fromEntries(COLUNAS.map((c) => [c, filtrados.filter((l) => l.coluna === c)]));

  const somaColuna = (lista) => {
    const total = lista.reduce((a, l) => a + (l.proposta?.total || 0), 0);
    return { total, temValor: lista.some((l) => l.proposta) };
  };

  // ---- ações ----
  const abrirAcao = (lead, destino) => {
    if (destino === "wizard") {
      setWizardLead(lead);
      return;
    }
    if (destino === "recusada") {
      const motivo = window.prompt(`Por que "${lead.nome}" recusou? (fica registrado na proposta)`);
      if (motivo === null) return;
      transicionar("proposta", lead.proposta.id, "recusada", { observacoes: motivo || "Sem motivo informado" })
        .then(() => {
          avisar(`Proposta de ${lead.nome} marcada como recusada.`);
          carregar();
        })
        .catch((err) => avisar(err.mensagem || String(err.message || err), "erro"));
      return;
    }
    executarMovimento(lead, destino, {});
  };

  const executarMovimento = async (lead, destino, dados) => {
    const requisitos = REQUISITOS_COLUNA[destino] || [];
    const falta = requisitos.some((r) => {
      if (dados[r.campo]) return false;
      if (r.campo === "documento") return !lead.documento;
      if (r.campo === "regime_tributario") return !lead.regimeTributario;
      if (r.campo === "telefone") return !lead.telefone;
      if (r.campo === "origem") return !lead.origem;
      if (r.campo === "honorario") return true;
      if (r.campo === "arquivo") return true;
      return false;
    });
    if (falta) {
      setModalFaltando({ lead, destino });
      return;
    }
    const res = await moverLead(lead, destino, dados, session?.usuarioId);
    if (!res.ok) {
      avisar(res.motivo, "erro");
      return;
    }
    avisar(`${lead.nome} → ${NOMES_COLUNA[destino]}.`);
    carregar();
  };

  const salvarModalFaltando = async (dados) => {
    const { lead, destino } = modalFaltando;
    const res = await moverLead(lead, destino, dados, session?.usuarioId);
    if (!res.ok) {
      avisar(res.motivo, "erro");
      return;
    }
    setModalFaltando(null);
    avisar(`${lead.nome} → ${NOMES_COLUNA[destino]}.`);
    carregar();
  };

  const confirmarDeclinio = async (motivo) => {
    const res = await declinarLead(modalPerda, motivo, session?.usuarioId);
    if (!res.ok) {
      avisar(res.motivo, "erro");
      return;
    }
    setModalPerda(null);
    setDrawerLead(null);
    avisar(`${modalPerda.nome} movido para Perdidos.`);
    carregar();
  };

  const reabrir = async (lead) => {
    const res = await reabrirLead(lead, session?.usuarioId);
    if (!res.ok) {
      avisar(res.motivo, "erro");
      return;
    }
    avisar(`${lead.nome} reaberto.`);
    carregar();
  };

  // ---- drag and drop ----
  const onDragStart = (e, lead) => {
    setArrastandoId(lead.id);
    e.dataTransfer.effectAllowed = "move";
  };
  const onDrop = (e, coluna) => {
    e.preventDefault();
    setColunaSobre(null);
    const lead = filtrados.find((l) => l.id === arrastandoId);
    setArrastandoId(null);
    if (!lead || lead.coluna === coluna) return;
    executarMovimento(lead, coluna, {});
  };

  if (leads === null) {
    return <div style={{ padding: 40, color: "var(--text-4)", fontSize: 13 }}>Carregando quadro…</div>;
  }

  if (leads.length === 0) return <QuadroVazio onCriar={() => setNovoAberto(true)} novoAberto={novoAberto} onFechar={() => setNovoAberto(false)} onCriado={carregar} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg)" }}>
      <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "14px 20px", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input
          data-track="kanban_busca"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar cliente ou CNPJ"
          style={{ flex: "1 1 220px", maxWidth: 300, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13.5, fontWeight: 500, outline: "none" }}
        />
        <select
          data-track="kanban_filtro_responsavel"
          value={responsavelFiltro}
          onChange={(e) => setResponsavelFiltro(e.target.value)}
          style={{ padding: "9px 11px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13.5, fontWeight: 600 }}
        >
          <option value="">Todos os responsáveis</option>
          {responsaveis.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
        <Tracked
          as="div"
          tag="kanban_filtro_perdidos"
          onClick={() => setVerPerdidos((v) => !v)}
          style={{ padding: "9px 14px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13, fontWeight: 600, cursor: "pointer", background: verPerdidos ? "var(--accent)" : "var(--surface)", color: verPerdidos ? "#fff" : "var(--text)" }}
        >
          Perdidos {perdidos.length}
        </Tracked>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-4)" }}>Em funil</div>
            <div style={{ fontSize: 15, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {brl(COLUNAS.reduce((a, c) => a + somaColuna(porColuna[c]).total, 0))} em honorários
            </div>
          </div>
          <Tracked as="div" tag="kanban_novo_lead" onClick={() => setNovoAberto(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 16px", borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>
            <Plus size={15} /> Novo lead
          </Tracked>
        </div>
      </div>

      {verPerdidos ? (
        <ListaPerdidos perdidos={perdidos} onReabrir={reabrir} />
      ) : isMobile ? (
        <QuadroMobile porColuna={porColuna} abaMobile={abaMobile} setAbaMobile={setAbaMobile} somaColuna={somaColuna} onAbrir={setDrawerLead} onAcao={abrirAcao} onDeclinar={setModalPerda} />
      ) : (
        <div style={{ flex: 1, overflowX: "auto", padding: "18px 20px 28px" }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start", minWidth: "max-content" }}>
            {COLUNAS.map((coluna) => {
              const lista = porColuna[coluna];
              const soma = somaColuna(lista);
              return (
                <div
                  key={coluna}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setColunaSobre(coluna);
                  }}
                  onDragLeave={() => setColunaSobre((c) => (c === coluna ? null : c))}
                  onDrop={(e) => onDrop(e, coluna)}
                  style={{ width: 286, flex: "0 0 286px", padding: 10, borderRadius: 8, display: "flex", flexDirection: "column", gap: 10, background: colunaSobre === coluna ? "var(--surface)" : "transparent", border: `1.5px dashed ${colunaSobre === coluna ? "var(--accent)" : "transparent"}` }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: MARCADOR_COLUNA[coluna], flexShrink: 0 }} />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{NOMES_COLUNA[coluna]}</span>
                      <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 600, fontVariantNumeric: "tabular-nums", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "1px 8px" }}>{lista.length}</span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-3)", marginLeft: 16, marginTop: 2 }}>
                      {soma.temValor ? brl(soma.total) : "sem honorários"}
                    </div>
                  </div>

                  {lista.length === 0 ? (
                    <div style={{ background: "var(--surface)", border: "1.5px dashed var(--border)", borderRadius: 6, padding: "18px 14px" }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>Nada aqui</div>
                      <div style={{ fontSize: 12, color: "var(--text-4)", marginTop: 4 }}>{DICAS_COLUNA_VAZIA[coluna]}</div>
                    </div>
                  ) : (
                    lista.map((lead) => (
                      <KanbanCard
                        key={lead.id}
                        lead={lead}
                        draggable
                        arrastando={arrastandoId === lead.id}
                        onDragStart={onDragStart}
                        onDragEnd={() => setArrastandoId(null)}
                        onAbrir={setDrawerLead}
                        onAcao={abrirAcao}
                        onDeclinar={setModalPerda}
                      />
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {drawerLead && <LeadDrawer lead={filtrados.find((l) => l.id === drawerLead.id) || drawerLead} onFechar={() => setDrawerLead(null)} onAcao={abrirAcao} onDeclinar={setModalPerda} />}
      {modalFaltando && <ModalDadosFaltantes lead={modalFaltando.lead} destino={modalFaltando.destino} onCancelar={() => setModalFaltando(null)} onSalvar={salvarModalFaltando} />}
      {modalPerda && <ModalDeclinio lead={modalPerda} onCancelar={() => setModalPerda(null)} onConfirmar={confirmarDeclinio} />}
      {wizardLead && (
        <AssistenteProposta
          lead={wizardLead}
          onFechar={() => setWizardLead(null)}
          onConcluido={() => {
            setWizardLead(null);
            avisar(`Proposta de ${wizardLead.nome} enviada.`);
            carregar();
          }}
        />
      )}
      {novoAberto && <ModalNovoLead onFechar={() => setNovoAberto(false)} onCriado={() => { setNovoAberto(false); carregar(); }} />}
    </div>
  );
}

function ListaPerdidos({ perdidos, onReabrir }) {
  if (!perdidos.length) {
    return (
      <div style={{ padding: 40 }}>
        <div style={{ border: "1.5px dashed var(--border)", borderRadius: 6, padding: "24px 18px", textAlign: "center", fontSize: 13, color: "var(--text-4)" }}>Nenhum lead perdido no período.</div>
      </div>
    );
  }
  return (
    <div style={{ padding: "18px 20px", display: "flex", flexDirection: "column", gap: 8, maxWidth: 640 }}>
      {perdidos.map((l) => (
        <div key={l.id} style={{ background: "var(--surface)", borderRadius: 6, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>{l.nome}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{l.servicoNome || "—"}{l.proposta ? ` · ${brl(l.proposta.total)}` : ""}</div>
          </div>
          <span style={{ padding: "2px 8px", borderRadius: 4, background: "var(--surface-3)", fontSize: 12, fontWeight: 500 }}>{l.motivoPerda}</span>
          <Tracked as="div" tag="kanban_reabrir" onClick={() => onReabrir(l)} style={{ padding: "8px 13px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
            Reabrir
          </Tracked>
        </div>
      ))}
    </div>
  );
}

function QuadroMobile({ porColuna, abaMobile, setAbaMobile, somaColuna, onAbrir, onAcao, onDeclinar }) {
  const lista = porColuna[abaMobile] || [];
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "10px 14px", background: "var(--surface)", borderBottom: "1px solid var(--border)" }}>
        {COLUNAS.map((c) => (
          <Tracked
            key={c}
            as="div"
            tag="kanban_aba_mobile"
            data={{ coluna: c }}
            onClick={() => setAbaMobile(c)}
            style={{ flexShrink: 0, padding: "7px 13px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer", background: abaMobile === c ? "var(--accent)" : "var(--surface)", color: abaMobile === c ? "#fff" : "var(--text)", border: abaMobile === c ? "none" : "1px solid var(--border)" }}
          >
            {NOMES_COLUNA[c]} · {porColuna[c].length}
          </Tracked>
        ))}
      </div>
      <div style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>
        <span>{NOMES_COLUNA[abaMobile]}</span>
        <span>{somaColuna(lista).temValor ? brl(somaColuna(lista).total) : "sem honorários"}</span>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "0 14px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {lista.length === 0 ? (
          <div style={{ background: "var(--surface)", border: "1.5px dashed var(--border)", borderRadius: 6, padding: "18px 14px" }}>
            <div style={{ fontSize: 12.5, fontWeight: 600 }}>Nada aqui</div>
            <div style={{ fontSize: 12, color: "var(--text-4)", marginTop: 4 }}>{DICAS_COLUNA_VAZIA[abaMobile]}</div>
          </div>
        ) : (
          lista.map((lead) => <KanbanCard key={lead.id} lead={lead} onAbrir={onAbrir} onAcao={onAcao} onDeclinar={onDeclinar} />)
        )}
      </div>
    </div>
  );
}

function QuadroVazio({ onCriar, novoAberto, onFechar, onCriado }) {
  const passos = ["Cadastre o lead com nome e WhatsApp", "Arraste para Negociação quando fizer contato", "Gere a proposta em 5 passos e acompanhe o aceite"];
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: 20 }}>
      <div style={{ maxWidth: 520, textAlign: "center" }}>
        <div style={{ width: 44, height: 44, borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 22, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>＋</div>
        <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-.03em" }}>Seu funil comercial começa com um lead.</div>
        <div style={{ fontSize: 15, fontWeight: 500, color: "var(--text-3)", marginTop: 10 }}>Cadastre o primeiro lead e comece a mover pelo quadro.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 24, textAlign: "left" }}>
          {passos.map((p, i) => (
            <div key={p} style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "12px 14px" }}>
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--accent)", color: "#fff", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</span>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>{p}</span>
            </div>
          ))}
        </div>
        <Tracked as="div" tag="kanban_primeiro_lead" onClick={onCriar} style={{ display: "inline-block", marginTop: 24, padding: "13px 20px", borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>
          Cadastrar primeiro lead
        </Tracked>
      </div>
      {novoAberto && <ModalNovoLead onFechar={onFechar} onCriado={onCriado} />}
    </div>
  );
}

function ModalNovoLead({ onFechar, onCriado }) {
  const { avisar } = useToast();
  const [dados, setDados] = useState({ nome: "", telefone: "", email: "", origem: "" });
  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    if (!dados.nome.trim()) return;
    setSalvando(true);
    const res = await criarLead(dados);
    setSalvando(false);
    if (!res.ok) {
      avisar(res.motivo, "erro");
      return;
    }
    onCriado();
  };

  return (
    <div onClick={onFechar} style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,.5)", zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 420, maxWidth: "92vw", background: "var(--surface)", borderRadius: 8, padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Novo lead</div>
        <Campo label="Nome" value={dados.nome} onChange={(v) => setDados((s) => ({ ...s, nome: v }))} />
        <Campo label="WhatsApp" value={dados.telefone} onChange={(v) => setDados((s) => ({ ...s, telefone: v }))} />
        <Campo label="E-mail" value={dados.email} onChange={(v) => setDados((s) => ({ ...s, email: v }))} />
        <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>Origem</span>
          <TrackedInput as="select" tag="kanban_novo_origem" value={dados.origem} onChange={(e) => setDados((s) => ({ ...s, origem: e.target.value }))} style={{ padding: "11px 13px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 14, fontWeight: 600 }}>
            <option value="">Selecione…</option>
            {ORIGENS.map((o) => <option key={o} value={o}>{o}</option>)}
          </TrackedInput>
        </label>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
          <Tracked as="div" tag="kanban_novo_cancelar" onClick={onFechar} style={{ padding: "10px 16px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Cancelar</Tracked>
          <Tracked as="div" tag="kanban_novo_salvar" onClick={dados.nome.trim() && !salvando ? salvar : undefined} style={{ padding: "10px 16px", borderRadius: 6, background: dados.nome.trim() ? "var(--accent)" : "var(--border-soft)", color: dados.nome.trim() ? "#fff" : "var(--text-4)", fontSize: 13, fontWeight: 600, cursor: dados.nome.trim() ? "pointer" : "not-allowed" }}>
            {salvando ? "Salvando…" : "Cadastrar"}
          </Tracked>
        </div>
      </div>
    </div>
  );
}

function Campo({ label, value, onChange }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>{label}</span>
      <TrackedInput tag={`kanban_novo_${label}`} value={value} onChange={(e) => onChange(e.target.value)} style={{ padding: "11px 13px", borderRadius: 6, border: "1px solid var(--border)", fontSize: 14, fontWeight: 600, outline: "none" }} />
    </label>
  );
}
