import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, CornerDownLeft, ArrowRight, Plus, CircleHelp } from "lucide-react";
import { supabase, supabaseConectado } from "../lib/supabaseClient.js";
import { ESCRITORIO_ID } from "../config/escritorio.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Tracked } from "./Tracked.jsx";
import { track } from "../lib/analytics.js";
import { useTour } from "./TourGuiado.jsx";

// Simplificação radical de navegação (Passo 7): Cmd+K / Ctrl+K abre busca
// — resolve "não sei onde fica" sem precisar entender o menu de 5 itens.
// Usa buscar_tudo() (migration 20260904180000), a mesma RPC real que
// varre clientes/propostas/processos.
const ROTULO_TIPO = { cliente: "Clientes", proposta: "Propostas", processo: "Processos" };

// Paleta de comandos (v2): com o campo vazio ela já mostra para onde ir e o
// que fazer; digitando, filtra esses atalhos e busca nos dados reais.
const ATALHOS = [
  { id: "ir-painel", rotulo: "Ir para o Painel", rota: "/inicio", termos: "painel inicio hoje pendencias" },
  { id: "nova-proposta", rotulo: "Nova proposta", rota: "/propostas/nova", termos: "nova proposta criar orcamento", acao: true },
  { id: "ir-propostas", rotulo: "Ir para Propostas", rota: "/propostas", termos: "propostas comercial" },
  { id: "ir-processos", rotulo: "Ir para Processos", rota: "/processos", termos: "processos legalizacao abertura" },
  { id: "ir-clientes", rotulo: "Ir para Clientes", rota: "/clientes", termos: "clientes empresas" },
  { id: "ir-financeiro", rotulo: "Ir para Financeiro", rota: "/financeiro", termos: "financeiro dinheiro cobrancas receber" },
  { id: "ir-escritorio", rotulo: "Dados do escritório", rota: "/config/escritorio", termos: "escritorio logo cnpj telefone dados" },
  { id: "ir-config", rotulo: "Configurações", rota: "/config", termos: "configuracoes ajustes" },
  { id: "tour", rotulo: "Ver o tour do sistema", termos: "tour ajuda como usar", tour: true },
];

const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ehMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");

export default function GlobalSearch() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [sel, setSel] = useState(0);
  const { iniciarTour } = useTour();
  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAberto((v) => !v);
      }
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setSel(0);
    if (aberto) setTimeout(() => inputRef.current?.focus(), 30);
    else {
      setTermo("");
      setResultados([]);
    }
  }, [aberto]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!termo.trim() || !supabaseConectado) {
      setResultados([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      const { data, error } = await supabase.rpc("buscar_tudo", { p_escritorio_id: ESCRITORIO_ID, p_termo: termo.trim() });
      setBuscando(false);
      if (!error) setResultados(data || []);
    }, 250);
    return () => clearTimeout(debounceRef.current);
  }, [termo]);

  if (!isAuthenticated) return null;

  const irPara = (r) => {
    track("busca_global_navegar", { tipo: r.tipo });
    navigate(r.rota);
    setAberto(false);
  };

  const grupos = ["cliente", "proposta", "processo"]
    .map((tipo) => ({ tipo, itens: resultados.filter((r) => r.tipo === tipo) }))
    .filter((g) => g.itens.length);

  const q = semAcento(termo.trim());
  const atalhos = q ? ATALHOS.filter((a) => semAcento(a.rotulo + " " + a.termos).includes(q)) : ATALHOS;
  // Ordem em que as setas andam: atalhos primeiro, depois os resultados.
  const lista = [...atalhos.map((a) => ({ chave: a.id, atalho: a })), ...grupos.flatMap((g) => g.itens.map((r) => ({ chave: `${r.tipo}-${r.id}`, resultado: r })))];
  const selAtual = Math.min(sel, Math.max(lista.length - 1, 0));

  const executar = (item) => {
    if (!item) return;
    if (item.resultado) return irPara(item.resultado);
    track("paleta_atalho", { id: item.atalho.id });
    setAberto(false);
    if (item.atalho.tour) iniciarTour("paleta");
    else navigate(item.atalho.rota);
  };
  const indice = (chave) => lista.findIndex((i) => i.chave === chave);
  const estiloItem = (ativo) => ({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 10px", borderRadius: 6, cursor: "pointer", fontSize: 13.5, background: ativo ? "var(--accent-soft)" : "transparent", color: ativo ? "var(--text)" : "var(--text-2)" });

  return (
    <>
      <Tracked
        as="div"
        tag="busca_global_abrir"
        onClick={() => { track("busca_global_abrir", { via: "clique" }); setAberto(true); }}
        className="ol-busca"
        role="button"
        style={{ display: "flex", alignItems: "center", gap: 8, height: 34, padding: "0 8px 0 10px", minWidth: 0, border: "1px solid var(--border)", borderRadius: "var(--radius)", background: "var(--surface-2)", cursor: "pointer", color: "var(--text-4)", fontSize: 13 }}
        title={ehMac ? "Buscar ou ir para (⌘K)" : "Buscar ou ir para (Ctrl+K)"}
      >
        <Search size={15} />
        <span className="ol-busca-texto" style={{ width: 190, whiteSpace: "nowrap" }}>Buscar ou ir para…</span>
        <span className="ol-kbd">{ehMac ? "⌘ K" : "Ctrl K"}</span>
      </Tracked>

      {aberto && (
        <div
          onClick={() => setAberto(false)}
          style={{ position: "fixed", inset: 0, background: "rgb(14 20 32 / 0.35)", WebkitBackdropFilter: "blur(3px)", backdropFilter: "blur(3px)", zIndex: 1200, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "12vh" }}
        >
          <div onClick={(e) => e.stopPropagation()} className="ol-tour-cartao" style={{ width: 600, maxWidth: "92vw", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, boxShadow: "var(--shadow-modal)", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", borderBottom: "1px solid var(--border-soft)" }}>
              <Search size={16} color="var(--text-4)" />
              <input
                ref={inputRef}
                data-track="busca_global_input"
                value={termo}
                onChange={(e) => {
                  setTermo(e.target.value);
                  setSel(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel((i) => Math.min(i + 1, lista.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter") {
                    executar(lista[selAtual]);
                  }
                }}
                placeholder="Buscar cliente, proposta ou processo, ou digitar um comando…"
                style={{ flex: 1, border: "none", outline: "none", boxShadow: "none", background: "transparent", fontSize: 15 }}
              />
            </div>

            <div style={{ padding: 8, maxHeight: "52vh", overflowY: "auto" }}>
              {atalhos.length > 0 && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-4)", padding: "6px 10px 4px 10px" }}>{q ? "Atalhos" : "Ir para e fazer"}</div>
                  {atalhos.map((a) => {
                    const ativo = indice(a.id) === selAtual;
                    const Icone = a.tour ? CircleHelp : a.acao ? Plus : ArrowRight;
                    return (
                      <div key={a.id} role="option" aria-selected={ativo} onMouseEnter={() => setSel(indice(a.id))} onClick={() => executar({ atalho: a })} style={estiloItem(ativo)}>
                        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <Icone size={15} color={ativo ? "var(--accent)" : "var(--text-4)"} />
                          {a.rotulo}
                        </span>
                        {ativo && <CornerDownLeft size={14} color="var(--text-4)" />}
                      </div>
                    );
                  })}
                </div>
              )}
              {termo.trim() && buscando && <div style={{ padding: "10px", fontSize: 12.5, color: "var(--text-4)" }}>Buscando nos seus dados…</div>}
              {termo.trim() && supabaseConectado && !buscando && !resultados.length && (
                <div style={{ padding: "10px", fontSize: 12.5, color: "var(--text-4)" }}>Nenhum cliente, proposta ou processo com "{termo}".</div>
              )}
              {!supabaseConectado && termo.trim() && (
                <div style={{ padding: "10px", fontSize: 12.5, color: "var(--text-4)" }}>A busca nos dados precisa da conexão com o servidor.</div>
              )}
              {grupos.map((g) => (
                <div key={g.tipo} style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-4)", padding: "8px 10px 4px 10px" }}>{ROTULO_TIPO[g.tipo]}</div>
                  {g.itens.map((r) => {
                    const chave = `${r.tipo}-${r.id}`;
                    const ativo = indice(chave) === selAtual;
                    return (
                      <Tracked
                        key={r.id}
                        as="div"
                        tag="busca_global_resultado"
                        data={{ tipo: r.tipo }}
                        role="option"
                        aria-selected={ativo}
                        onMouseEnter={() => setSel(indice(chave))}
                        onClick={() => irPara(r)}
                        style={estiloItem(ativo)}
                      >
                        <span style={{ color: "var(--text)" }}>{r.titulo}</span>
                        <span style={{ color: "var(--text-4)", fontSize: 12.5 }}>{r.subtitulo}</span>
                      </Tracked>
                    );
                  })}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 14, alignItems: "center", padding: "8px 14px", borderTop: "1px solid var(--border-soft)", background: "var(--surface-2)", fontSize: 12, color: "var(--text-4)" }}>
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span className="ol-kbd">↑</span><span className="ol-kbd">↓</span> navegar</span>
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span className="ol-kbd">Enter</span> abrir</span>
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span className="ol-kbd">Esc</span> fechar</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
