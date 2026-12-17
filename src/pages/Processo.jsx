import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { Tracked } from "../components/Tracked.jsx";
import { StatusBadge, ProximoPasso, Erro } from "../components/ui.jsx";
import { track } from "../lib/analytics.js";
import { useIsMobile } from "../hooks/useIsMobile.js";
import {
  buscarProcessoReal,
  registrarEventoProcesso,
  marcarEtapaReal,
  marcarDocumentoReal,
  atualizarProcessoReal,
} from "../lib/data.js";
import {
  situacaoProcesso,
  textoDias,
  dataCurta,
  dataEHora,
  NOMES_STATUS,
  linkWhatsapp,
  linkAcompanhamento,
  mensagemEtapaConcluida,
  mensagemCobrarDocumentos,
  mensagemLinkAcompanhamento,
  ITENS_CONFERENCIA,
  resumoConferencia,
  descricaoConferencia,
  marcadosDoHistorico,
  TIPO_CONFERENCIA,
} from "../lib/processo.js";

const VERDE = "var(--success)";
const VERMELHO = "var(--danger)";
const CINZA = "var(--text-4)";
const CARD = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: 18 };

function abrir(url) {
  window.open(url, "_blank", "noopener");
}

// Tela interna do processo. Responde sempre três perguntas: em que pé
// está, por que está esperando e quem precisa agir. A cada etapa concluída
// oferece o aviso pronto no WhatsApp, e antes de protocolar mostra a
// conferência dos erros que mais geram exigência na Junta.
export default function Processo() {
  const { numero } = useParams();
  const [proc, setProc] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let vivo = true;
    buscarProcessoReal(numero).then((r) => {
      if (!vivo) return;
      if (r.dados) setProc(r.dados);
      else setErro(r.motivo);
    });
    return () => {
      vivo = false;
    };
  }, [numero]);

  return <ProcessoTela numero={numero} proc={proc} setProc={setProc} erro={erro} />;
}

// Separado da busca para os testes renderizarem com um processo pronto.
export function ProcessoTela({ numero, proc, setProc, erro }) {
  const navigate = useNavigate();
  const { escritorio } = useApp();
  const { avisar } = useToast();
  const isMobile = useIsMobile();
  const [aviso, setAviso] = useState(null); // { titulo, texto, motivo }
  const [marcados, setMarcados] = useState(() => marcadosDoHistorico(proc?.eventos));
  const procId = proc?.id;

  useEffect(() => {
    if (procId) setMarcados(marcadosDoHistorico(proc.eventos));
    // só quando troca de processo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [procId]);

  // Grava o evento no banco quando dá; na demo (ou se falhar) mantém só na
  // tela, para a apresentação nunca travar.
  const adicionarEvento = useCallback(
    async (evento) => {
      if (!procId) return;
      const r = await registrarEventoProcesso(procId, evento);
      const novo = r.ok ? r.evento : { id: `local-${Date.now()}-${Math.random()}`, ...evento, criadoEm: new Date().toISOString() };
      if (!r.ok && !r.local) avisar(`Não consegui gravar no histórico. ${r.motivo || ""}`);
      setProc((p) => ({ ...p, atualizadoEm: new Date().toISOString(), eventos: [...p.eventos, novo] }));
    },
    [procId, avisar, setProc],
  );

  if (erro) {
    return (
      <div style={{ padding: 28 }}>
        <Erro titulo="Não consegui abrir este processo" motivo={erro} acoes={[{ rotulo: "Voltar para processos", tag: "processo_erro_voltar", onClick: () => navigate("/processos") }]} />
      </div>
    );
  }
  if (!proc) return <div style={{ padding: 28, color: CINZA, fontSize: 13 }}>Carregando o processo…</div>;

  const link = linkAcompanhamento(proc.token);
  const sit = situacaoProcesso(proc);
  const conf = resumoConferencia(proc, marcados);
  const ultimaConferencia = [...proc.eventos].reverse().find((e) => e.tipo === TIPO_CONFERENCIA);
  const telefoneCliente = proc.cliente?.telefone;
  const primeiro = (proc.clienteNome || "").split(" ")[0] || "o cliente";

  async function alternarEtapa(etapa) {
    const concluida = !etapa.concluida;
    const agora = new Date().toISOString();
    const etapas = proc.etapas.map((e) => (e.id === etapa.id ? { ...e, concluida, concluidaEm: concluida ? agora : null } : e));
    setProc((p) => ({ ...p, atualizadoEm: agora, etapas }));
    track("processo_etapa", { numero: proc.numero, concluida });
    const r = await marcarEtapaReal(proc.id, etapa.id, concluida);
    if (!r.ok && !r.local) avisar(`Não consegui salvar a etapa. ${r.motivo || ""}`);
    if (!concluida) return;
    await adicionarEvento({ tipo: "etapa", descricao: `Etapa concluída: ${etapa.nome}.`, visivelCliente: true });
    setAviso({
      titulo: `Avisar ${primeiro} que "${etapa.nome}" terminou`,
      texto: mensagemEtapaConcluida({ proc: { ...proc, etapas }, etapa, escritorioNome: escritorio.nome, link }),
      motivo: `etapa ${etapa.nome}`,
    });
  }

  async function alternarDocumento(doc) {
    const recebido = !doc.recebido;
    const agora = new Date().toISOString();
    setProc((p) => ({
      ...p,
      atualizadoEm: agora,
      documentos: p.documentos.map((d) => (d.id === doc.id ? { ...d, recebido, recebidoEm: recebido ? agora : null } : d)),
    }));
    const r = await marcarDocumentoReal(proc.id, doc.id, recebido);
    if (!r.ok && !r.local) avisar(`Não consegui salvar o documento. ${r.motivo || ""}`);
    if (recebido) await adicionarEvento({ tipo: "documento", descricao: `Recebemos: ${doc.nome}.`, visivelCliente: true });
  }

  async function mudarCampos(campos, descricao) {
    setProc((p) => ({ ...p, ...campos, atualizadoEm: new Date().toISOString() }));
    const r = await atualizarProcessoReal(proc.id, campos);
    if (!r.ok && !r.local) avisar(`Não consegui salvar. ${r.motivo || ""}`);
    if (descricao) await adicionarEvento({ tipo: "status", descricao, visivelCliente: true });
  }

  function cobrarDocumentos() {
    setAviso({ titulo: "Cobrar os documentos que faltam", texto: mensagemCobrarDocumentos({ proc, escritorioNome: escritorio.nome, link }), motivo: "cobrança de documentos" });
  }

  function enviarLink() {
    setAviso({ titulo: `Mandar o link de acompanhamento para ${primeiro}`, texto: mensagemLinkAcompanhamento({ proc, escritorioNome: escritorio.nome, link }), motivo: "link de acompanhamento" });
  }

  async function salvarConferencia() {
    await adicionarEvento({ tipo: TIPO_CONFERENCIA, descricao: descricaoConferencia(marcados, conf), visivelCliente: false });
    avisar(conf.completa ? "Conferência salva. Tudo certo para protocolar." : `Conferência salva com ${conf.total - conf.ok} pontos em aberto.`);
  }

  function enviarAviso(texto) {
    adicionarEvento({ tipo: "aviso", descricao: `Aviso enviado no WhatsApp: ${aviso.motivo}.`, visivelCliente: false });
    track("processo_aviso_whatsapp", { numero: proc.numero, motivo: aviso.motivo });
    abrir(linkWhatsapp(telefoneCliente, texto));
    setAviso(null);
  }

  const proximo = (() => {
    if (sit.quemAge === "cliente") return { agora: sit.motivoInterno, desde: `Parado ${textoDias(sit.diasParado)}`, acao: { tag: "proximo_passo_cobrar", rotulo: "Cobrar no WhatsApp", onClick: cobrarDocumentos } };
    if (proc.status === "em_andamento" && !sit.atual) return { agora: "Todas as etapas internas feitas", desde: "Confira antes de protocolar", acao: null };
    if (sit.quemAge === "orgao") return { agora: sit.motivoInterno, desde: `Sem novidade ${textoDias(sit.diasParado)}`, acao: null };
    if (!sit.quemAge) return { agora: sit.motivoInterno, desde: null, acao: null };
    return { agora: sit.motivoInterno, desde: `Última movimentação ${textoDias(sit.diasParado)}`, acao: null };
  })();

  return (
    <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0,1fr) 356px", alignItems: "start", minHeight: "100%" }}>
      <div style={{ minWidth: 0, padding: isMobile ? "16px 16px 24px 16px" : "24px 28px 40px 28px", display: "flex", flexDirection: "column", gap: 20 }}>
        {proc.demo && (
          <div style={{ fontSize: 12, color: "var(--warning)", background: "var(--warning-soft)", borderRadius: 6, padding: "8px 12px" }}>
            Processo de demonstração. Com o banco ligado, esta tela mostra os processos reais.
          </div>
        )}
        <ProximoPasso agora={proximo.agora} desde={proximo.desde} acao={proximo.acao} />

        {aviso && <PainelAviso aviso={aviso} telefone={telefoneCliente} cor={"var(--accent)"} onFechar={() => setAviso(null)} onEnviar={enviarAviso} />}

        <div style={{ ...CARD, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 16, fontWeight: 600 }} data-testid="processo-cliente">{proc.clienteNome}</div>
              <div style={{ fontSize: 12.5, color: CINZA }}>
                {proc.numero} · {proc.servico}
                {proc.propostaNumero ? ` · proposta ${proc.propostaNumero} aceita` : ""}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <StatusBadge entidade="processo" status={proc.status} />
              {sit.quemAge && (
                <span data-testid="processo-parado" style={{ fontSize: 12, color: sit.parado ? VERMELHO : CINZA }}>
                  {sit.diasParado === 0 ? "Movimentado hoje" : `Parado ${textoDias(sit.diasParado)}`}
                </span>
              )}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 14, paddingTop: 14, borderTop: "1px solid var(--border-soft)" }}>
            <Campo label="Situação">
              <select
                value={proc.status}
                onChange={(e) => mudarCampos({ status: e.target.value }, `Situação: ${NOMES_STATUS[e.target.value]}.`)}
                style={{ fontSize: 13, border: "1px solid var(--border)", borderRadius: 6, padding: "4px 6px", background: "var(--surface)" }}
              >
                {Object.entries(NOMES_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Campo>
            <CampoEditavel label="Órgão" valor={proc.orgao} onSalvar={(v) => mudarCampos({ orgao: v })} />
            <CampoEditavel label="Protocolo" valor={proc.protocolo} mono onSalvar={(v) => mudarCampos({ protocolo: v }, v ? `Protocolo registrado: ${v}.` : null)} />
            <CampoEditavel
              label="Prazo prometido"
              valor={proc.prazoEstimado ? String(proc.prazoEstimado).slice(0, 10) : ""}
              tipo="date"
              mostrar={(v) => (v ? dataCurta(v) : "—")}
              alerta={sit.atrasado ? `${sit.diasAtraso} ${sit.diasAtraso === 1 ? "dia" : "dias"} de atraso` : null}
              onSalvar={(v) => mudarCampos({ prazoEstimado: v }, v ? `Novo prazo previsto: ${dataCurta(v)}.` : null)}
            />
          </div>
        </div>

        <div style={CARD}>
          <Cabecalho titulo="Etapas" detalhe={`${sit.feitas} de ${sit.total} concluídas`} />
          <div style={{ height: 4, borderRadius: 3, background: "var(--border-soft)", overflow: "hidden", marginBottom: 14 }}>
            <div style={{ height: "100%", background: "var(--accent)", width: `${sit.progresso}%` }} />
          </div>
          {sit.etapas.length === 0 && <Vazio texto="Este serviço não tem etapas cadastradas." />}
          {sit.etapas.map((e, idx) => {
            const atual = sit.atual?.id === e.id;
            return (
              <Linha key={e.id}>
                <Caixa ok={e.concluida} destaque={atual ? "var(--accent)" : null} tag="etapa_toggle" onClick={() => alternarEtapa(e)} />
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13.5, color: e.concluida ? "var(--text-3)" : "var(--text)", textDecoration: e.concluida ? "line-through" : "none" }}>{e.nome}</span>
                    {atual && <span style={{ fontSize: 12, color: "var(--accent)" }}>etapa atual</span>}
                  </div>
                  <div style={{ fontSize: 12, color: CINZA }}>
                    {e.concluida ? `Concluída em ${dataCurta(e.concluidaEm)}` : e.prazo ? `Prazo ${dataCurta(e.prazo)}` : "Sem prazo definido"}
                  </div>
                </div>
                <div style={{ fontSize: 12, color: "var(--border-strong)", fontVariantNumeric: "tabular-nums" }}>{idx + 1}</div>
              </Linha>
            );
          })}
        </div>

        <div style={CARD}>
          <Cabecalho
            titulo="Documentos do cliente"
            detalhe={`${proc.documentos.filter((d) => d.recebido).length} de ${proc.documentos.length} recebidos`}
            acao={sit.docsFaltando.length ? { rotulo: "Cobrar no WhatsApp", onClick: cobrarDocumentos, tag: "documentos_cobrar" } : null}
          />
          {proc.documentos.length === 0 && <Vazio texto="Nenhum documento pedido para este serviço." />}
          {proc.documentos.map((d) => (
            <Linha key={d.id}>
              <Caixa ok={d.recebido} tag="documento_toggle" onClick={() => alternarDocumento(d)} />
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <div style={{ fontSize: 13.5 }}>{d.nome}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-4)" }}>{d.obrigatorio ? "obrigatório" : "opcional"}</div>
              </div>
              <Selo ok={d.recebido} sim="Recebido" nao="Falta enviar" />
            </Linha>
          ))}
        </div>

        <div style={CARD} data-testid="conferencia">
          <Cabecalho titulo="Conferência antes de protocolar" detalhe={`${conf.ok} de ${conf.total} ok`} />
          <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5, marginBottom: 10 }}>
            Os erros que mais geram exigência na Junta. Cada exigência custa dias, às vezes uma taxa nova, e é quando o cliente mais reclama.
          </div>
          {conf.auto.map((a, i) => (
            <Linha key={`a${i}`}>
              <span style={{ width: 20, flex: "0 0 20px", textAlign: "center", color: a.ok ? VERDE : VERMELHO, fontWeight: 600 }}>{a.ok ? "✓" : "!"}</span>
              <div style={{ flex: 1, fontSize: 13, color: a.ok ? "var(--text)" : VERMELHO }}>{a.texto}</div>
              <span style={{ fontSize: 11, color: "var(--text-4)" }}>automático</span>
            </Linha>
          ))}
          {ITENS_CONFERENCIA.map((item) => {
            const ok = marcados.includes(item.id);
            return (
              <Linha key={item.id}>
                <Caixa ok={ok} tag="conferencia_item" onClick={() => setMarcados((m) => (ok ? m.filter((x) => x !== item.id) : [...m, item.id]))} />
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ fontSize: 13.5 }}>{item.titulo}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-4)" }}>{item.porque}</div>
                </div>
              </Linha>
            );
          })}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, color: conf.completa ? VERDE : CINZA }}>
              {conf.completa ? "Tudo conferido. Pode protocolar." : ultimaConferencia ? `Última conferência em ${dataEHora(ultimaConferencia.criadoEm)}` : "Ainda não conferido"}
            </span>
            <Botao tag="conferencia_salvar" onClick={salvarConferencia}>Salvar conferência</Botao>
          </div>
        </div>
      </div>

      <div
        style={{
          borderLeft: isMobile ? "none" : "1px solid var(--border)",
          borderTop: isMobile ? "1px solid var(--border)" : "none",
          background: "var(--surface)",
          padding: isMobile ? "20px 16px 32px 16px" : "24px 24px 40px 24px",
          minHeight: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Tracked
            as="div"
            tag="enviar_link_acompanhamento"
            className="ol-btn-primary"
            onClick={enviarLink}
            style={{ padding: 11, borderRadius: 6, background: "var(--accent)", color: "#fff", textAlign: "center", fontSize: 13, fontWeight: 500, cursor: "pointer" }}
          >
            Mandar link de acompanhamento
          </Tracked>
          <Tracked
            as="div"
            tag="ver_como_cliente"
            className="ol-btn-secondary"
            onClick={() => navigate(`/processos/${String(numero || proc.numero).replace("#", "")}/portal`)}
            style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 6, textAlign: "center", fontSize: 12.5, cursor: "pointer" }}
          >
            Ver como o cliente vê
          </Tracked>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>Linha do tempo</div>
        <NovoEvento cor={"var(--accent)"} onRegistrar={adicionarEvento} />
        <div style={{ display: "flex", flexDirection: "column" }} data-testid="linha-do-tempo">
          {[...proc.eventos].reverse().map((ev) => (
            <div key={ev.id} style={{ display: "flex", gap: 11, paddingBottom: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flex: "0 0 9px" }}>
                <div style={{ width: 9, height: 9, borderRadius: "50%", background: ev.visivelCliente ? "var(--accent)" : "var(--border-strong)", marginTop: 5 }} />
                <div style={{ flex: 1, width: 1, background: "var(--border)" }} />
              </div>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                <div style={{ fontSize: 12.5, color: "var(--text)", lineHeight: 1.5 }}>{ev.descricao}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 11.5, color: "var(--text-4)", fontVariantNumeric: "tabular-nums" }}>{dataEHora(ev.criadoEm)}</span>
                  <span style={{ fontSize: 11, color: ev.visivelCliente ? CINZA : VERMELHO }}>{ev.visivelCliente ? "visível ao cliente" : "interno"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PainelAviso({ aviso, telefone, cor, onFechar, onEnviar }) {
  const [texto, setTexto] = useState(aviso.texto);
  useEffect(() => setTexto(aviso.texto), [aviso.texto]);
  return (
    <div data-testid="painel-aviso" style={{ ...CARD, border: `1px solid ${cor}`, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{aviso.titulo}</div>
      {!telefone && <div style={{ fontSize: 12, color: "var(--warning)" }}>O cliente não tem telefone no cadastro. O WhatsApp vai abrir para você escolher o contato.</div>}
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={7}
        style={{ width: "100%", boxSizing: "border-box", fontSize: 13, lineHeight: 1.5, border: "1px solid var(--border)", borderRadius: 6, padding: 10, fontFamily: "inherit", resize: "vertical" }}
      />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <Botao tag="aviso_agora_nao" onClick={onFechar}>Agora não</Botao>
        <Botao tag="aviso_whatsapp" primario cor={cor} onClick={() => onEnviar(texto)}>Abrir no WhatsApp</Botao>
      </div>
    </div>
  );
}

function NovoEvento({ cor, onRegistrar }) {
  const [texto, setTexto] = useState("");
  const [visivel, setVisivel] = useState(true);
  async function registrar() {
    if (!texto.trim()) return;
    await onRegistrar({ tipo: visivel ? "atualizacao" : "nota", descricao: texto.trim(), visivelCliente: visivel });
    setTexto("");
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={2}
        placeholder="O que aconteceu? Ex.: Junta pediu correção no endereço."
        style={{ width: "100%", boxSizing: "border-box", fontSize: 12.5, border: "1px solid var(--border)", borderRadius: 6, padding: 8, fontFamily: "inherit", resize: "vertical" }}
      />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <label style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} /> Mostrar ao cliente
        </label>
        <Botao tag="registrar_evento" primario cor={cor} onClick={registrar}>Registrar</Botao>
      </div>
    </div>
  );
}

function Cabecalho({ titulo, detalhe, acao }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{titulo}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ fontSize: 12, color: CINZA, fontVariantNumeric: "tabular-nums" }}>{detalhe}</div>
        {acao && <Botao tag={acao.tag} onClick={acao.onClick}>{acao.rotulo}</Botao>}
      </div>
    </div>
  );
}

function Linha({ children }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderBottom: "1px solid var(--border-soft)" }}>{children}</div>;
}

function Caixa({ ok, destaque, tag, onClick }) {
  return (
    <Tracked
      as="div"
      tag={tag}
      onClick={onClick}
      style={{
        width: 20,
        height: 20,
        flex: "0 0 20px",
        borderRadius: 5,
        border: `1px solid ${ok ? VERDE : destaque || "var(--border)"}`,
        background: ok ? VERDE : "var(--surface)",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        cursor: "pointer",
      }}
    >
      {ok ? "✓" : ""}
    </Tracked>
  );
}

function Selo({ ok, sim, nao }) {
  return (
    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: 8, fontSize: 11.5, fontWeight: 500, background: ok ? "var(--success-soft)" : "var(--warning-soft)", color: ok ? VERDE : "var(--warning)" }}>
      {ok ? sim : nao}
    </span>
  );
}

function Vazio({ texto }) {
  return <div style={{ fontSize: 12.5, color: CINZA, padding: "8px 0" }}>{texto}</div>;
}

function Botao({ children, onClick, tag, primario, cor }) {
  return (
    <Tracked
      as="div"
      tag={tag}
      onClick={onClick}
      style={{
        padding: "7px 12px",
        borderRadius: 6,
        fontSize: 12.5,
        fontWeight: 500,
        cursor: "pointer",
        background: primario ? cor : "var(--surface)",
        color: primario ? "#fff" : "var(--text)",
        border: primario ? "none" : "1px solid var(--border)",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </Tracked>
  );
}

function Campo({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <div style={{ fontSize: 12, color: CINZA }}>{label}</div>
      {children}
    </div>
  );
}

function CampoEditavel({ label, valor, onSalvar, mono, tipo = "text", mostrar, alerta }) {
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState(valor || "");
  useEffect(() => setRascunho(valor || ""), [valor]);
  function salvar() {
    setEditando(false);
    if ((rascunho || "") !== (valor || "")) onSalvar(rascunho);
  }
  return (
    <Campo label={label}>
      {editando ? (
        <input
          autoFocus
          type={tipo}
          value={rascunho}
          onChange={(e) => setRascunho(e.target.value)}
          onBlur={salvar}
          onKeyDown={(e) => e.key === "Enter" && salvar()}
          style={{ fontSize: 13, border: "1px solid var(--border)", borderRadius: 6, padding: "4px 6px" }}
        />
      ) : (
        <div onClick={() => setEditando(true)} title="Clique para editar" style={{ fontSize: 13, cursor: "text", fontVariantNumeric: mono ? "tabular-nums" : "normal" }}>
          {mostrar ? mostrar(valor) : valor || "—"}
          {alerta && <span style={{ marginLeft: 6, fontSize: 11.5, color: VERMELHO }}>{alerta}</span>}
        </div>
      )}
    </Campo>
  );
}
