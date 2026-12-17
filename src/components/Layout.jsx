import { useEffect, useLayoutEffect, useState } from "react";
import { Outlet, useNavigate, useLocation, useParams } from "react-router-dom";
import { LayoutDashboard, FileText, FolderOpen, Users, Wallet, Settings, CircleHelp, LogOut, Plus, Sun, Moon, Monitor, Rows3, Rows4 } from "lucide-react";
import { useApp } from "../context/AppContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useIsMobile } from "../hooks/useIsMobile.js";
import { buscarPropostasReais, buscarProcessosReais } from "../lib/data.js";
import { routeMeta } from "../routesConfig.js";
import { Tracked } from "./Tracked.jsx";
import GlobalSearch from "./GlobalSearch.jsx";
import { TourProvider, useTour } from "./TourGuiado.jsx";

// Simplificação radical de navegação (Passo 1): o menu tinha 25 itens em 7
// grupos espelhando os blocos da spec — não o trabalho de uma pessoa real.
// Cinco coisas por dia: ver pendência, mandar proposta, tocar processo,
// cuidar de cliente, olhar dinheiro. Tudo o mais mora em Configurações.
function useMenuPrincipal() {
  const [contadores, setContadores] = useState({ propostas: 0, processos: 0 });

  useEffect(() => {
    let vivo = true;
    buscarPropostasReais().then((res) => {
      if (!vivo) return;
      const abertas = res.dados.filter((p) => p.status === "enviada" || p.status === "vista").length;
      setContadores((c) => ({ ...c, propostas: abertas }));
    });
    buscarProcessosReais().then((res) => {
      if (!vivo) return;
      const ativos = res.dados.filter((p) => p.status !== "concluido" && p.status !== "cancelado").length;
      setContadores((c) => ({ ...c, processos: ativos }));
    });
    return () => {
      vivo = false;
    };
  }, []);

  return [
    { key: "inicio", label: "Painel", path: "/inicio", Icone: LayoutDashboard },
    { key: "propostas", label: "Propostas", path: "/propostas", Icone: FileText, badge: contadores.propostas || null },
    { key: "processos", label: "Processos", path: "/processos", Icone: FolderOpen, badge: contadores.processos || null },
    { key: "clientes", label: "Clientes", path: "/clientes", Icone: Users },
    { key: "financeiro", label: "Financeiro", path: "/financeiro", Icone: Wallet },
  ];
}

// Aparência escolhida por quem usa: tema (claro, escuro ou do sistema) e
// densidade das tabelas. Fica só neste navegador e vale só dentro do
// sistema; login, proposta pública e portal do cliente ficam sempre claros.
const TEMAS = [
  { v: "claro", rotulo: "Tema claro", Icone: Sun },
  { v: "escuro", rotulo: "Tema escuro", Icone: Moon },
  { v: "sistema", rotulo: "Tema do sistema", Icone: Monitor },
];

function lerPreferencia(chave, padrao) {
  try {
    return localStorage.getItem(chave) || padrao;
  } catch {
    return padrao;
  }
}

function usePreferenciasVisuais() {
  const [tema, setTema] = useState(() => lerPreferencia("deferido.tema", "claro"));
  const [densidade, setDensidade] = useState(() => lerPreferencia("deferido.densidade", "confortavel"));

  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.dataset.tema = tema;
    raiz.dataset.densidade = densidade;
    try {
      localStorage.setItem("deferido.tema", tema);
      localStorage.setItem("deferido.densidade", densidade);
    } catch {
      /* navegador sem armazenamento: vale só nesta visita */
    }
  }, [tema, densidade]);

  useLayoutEffect(
    () => () => {
      delete document.documentElement.dataset.tema;
      delete document.documentElement.dataset.densidade;
    },
    [],
  );

  const proximoTema = () => setTema((t) => TEMAS[(TEMAS.findIndex((x) => x.v === t) + 1) % TEMAS.length].v);
  const alternarDensidade = () => setDensidade((d) => (d === "compacta" ? "confortavel" : "compacta"));
  return { tema, densidade, proximoTema, alternarDensidade };
}

// O tour guiado precisa ficar em volta do layout inteiro: ele destaca itens
// do menu e o botão "?" do topo abre ele de novo.
export default function Layout() {
  return (
    <TourProvider>
      <LayoutConteudo />
    </TourProvider>
  );
}

function LayoutConteudo() {
  const { escritorio } = useApp();
  const { iniciarTour } = useTour();
  const navigate = useNavigate();
  const location = useLocation();
  const aparencia = usePreferenciasVisuais();
  const temaAtual = TEMAS.find((t) => t.v === aparencia.tema) || TEMAS[0];
  const params = useParams();
  const { session, logout } = useAuth();
  const isMobile = useIsMobile();
  const menu = useMenuPrincipal();

  const meta = routeMeta(location.pathname, params.numero);
  const ativo = (path) => location.pathname === path || (path !== "/inicio" && location.pathname.startsWith(path));

  const iniciais = (escritorio.nome || "OL")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const Marca = ({ tamanho }) =>
    escritorio.logoUrl ? (
      <img src={escritorio.logoUrl} alt="" style={{ width: tamanho, height: tamanho, flex: `0 0 ${tamanho}px`, objectFit: "contain", borderRadius: 4, background: "var(--surface)", border: "1px solid var(--border)" }} />
    ) : (
      <div style={{ width: tamanho, height: tamanho, flex: `0 0 ${tamanho}px`, borderRadius: 4, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: tamanho > 28 ? 12 : 11, fontWeight: 600, letterSpacing: ".02em" }}>
        {iniciais}
      </div>
    );

  const itemNav = (n, ativoAgora, tag, extra = {}) => (
    <Tracked
      key={n.key}
      as="div"
      tag={tag}
      data={{ path: n.path }}
      className="ol-nav-item"
      data-ativo={ativoAgora ? "1" : "0"}
      onClick={() => navigate(n.path)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "7px 10px",
        borderRadius: "var(--radius)",
        cursor: "pointer",
        fontSize: 13.5,
        fontWeight: ativoAgora ? 600 : 500,
        color: ativoAgora ? "var(--accent)" : "var(--text-2)",
        position: "relative",
      }}
      {...extra}
    >
      <n.Icone size={16} strokeWidth={ativoAgora ? 2.2 : 1.8} />
      <span style={{ flex: 1 }}>{n.label}</span>
      {n.badge > 0 && (
        <span style={{ fontSize: 11.5, fontWeight: 600, color: ativoAgora ? "var(--accent)" : "var(--text-3)", background: ativoAgora ? "var(--surface)" : "var(--surface-3)", borderRadius: 10, padding: "0 7px", lineHeight: "18px", minWidth: 22, textAlign: "center" }}>
          {n.badge}
        </span>
      )}
    </Tracked>
  );

  return (
    <div style={{ display: "flex", minHeight: "100vh", height: "100vh" }}>
      {!isMobile && (
        <aside style={{ width: 232, flex: "0 0 232px", background: "var(--surface)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", overflowY: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 16px", height: 60, borderBottom: "1px solid var(--border-soft)" }}>
            <Marca tamanho={30} />
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
              <div style={{ color: "var(--text)", fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{escritorio.nome}</div>
              <div style={{ color: "var(--text-4)", fontSize: 11.5 }}>Gestão de legalização</div>
            </div>
          </div>

          <div style={{ padding: "16px 10px 6px 10px" }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-4)", padding: "0 10px 6px 10px" }}>Menu</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
              {menu.map((n) => itemNav(n, ativo(n.path), `nav_${n.key}`, { "data-tour": `nav-${n.key}` }))}
            </div>
          </div>

          <div style={{ marginTop: "auto", padding: "10px 10px 12px 10px", borderTop: "1px solid var(--border-soft)" }}>
            <div style={{ display: "flex", gap: 4, padding: "0 4px 8px 4px" }}>
              <Tracked
                as="button"
                type="button"
                tag="aparencia_tema"
                data={{ de: aparencia.tema }}
                className="ol-ajuda"
                onClick={aparencia.proximoTema}
                title={`${temaAtual.rotulo}. Clique para trocar.`}
                aria-label={`${temaAtual.rotulo}. Clique para trocar.`}
                style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 30, borderRadius: "var(--radius)", border: "1px solid var(--border-soft)", color: "var(--text-3)", fontSize: 12 }}
              >
                <temaAtual.Icone size={14} />
                {temaAtual.v === "claro" ? "Claro" : temaAtual.v === "escuro" ? "Escuro" : "Sistema"}
              </Tracked>
              <Tracked
                as="button"
                type="button"
                tag="aparencia_densidade"
                data={{ de: aparencia.densidade }}
                className="ol-ajuda"
                onClick={aparencia.alternarDensidade}
                title={aparencia.densidade === "compacta" ? "Tabelas compactas. Clique para espaçar." : "Tabelas confortáveis. Clique para compactar."}
                aria-label="Trocar a densidade das tabelas"
                style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 30, borderRadius: "var(--radius)", border: "1px solid var(--border-soft)", color: "var(--text-3)", fontSize: 12 }}
              >
                {aparencia.densidade === "compacta" ? <Rows4 size={14} /> : <Rows3 size={14} />}
                {aparencia.densidade === "compacta" ? "Compacta" : "Confortável"}
              </Tracked>
            </div>
            {itemNav({ key: "config", label: "Configurações", path: "/config", Icone: Settings }, location.pathname.startsWith("/config"), "nav_config", { "data-tour": "nav-config" })}
            {session && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px 0 10px", marginTop: 8, borderTop: "1px solid var(--border-soft)" }}>
                <div style={{ width: 28, height: 28, flex: "0 0 28px", borderRadius: "50%", background: "var(--surface-3)", color: "var(--text-2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11.5, fontWeight: 600 }}>
                  {(session.nome || "?").slice(0, 1).toUpperCase()}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 0, minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.nome}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-4)", textTransform: "capitalize" }}>{session.papel}</div>
                </div>
                <Tracked as="div" tag="logout" title="Sair" aria-label="Sair" className="ol-ajuda" onClick={() => { logout(); navigate("/login"); }} style={{ padding: 6, borderRadius: "var(--radius)", color: "var(--text-4)", cursor: "pointer", display: "flex" }}>
                  <LogOut size={15} />
                </Tracked>
              </div>
            )}
          </div>
        </aside>
      )}

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, minWidth: 0, overflow: "auto", paddingBottom: isMobile ? 62 : 0 }}>
          <div
            className="ol-topo"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: isMobile ? 10 : 16,
              flexWrap: isMobile ? "wrap" : "nowrap",
              padding: isMobile ? "10px 14px" : "0 32px",
              minHeight: 60,
              borderBottom: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              {isMobile && <Marca tamanho={26} />}
              <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                {meta.crumb && <div style={{ fontSize: 12, color: "var(--text-4)" }}>{meta.crumb}</div>}
                <h1 style={{ margin: 0, fontSize: isMobile ? 15 : 17, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {meta.titulo}
                </h1>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span data-tour="busca" style={{ display: "inline-flex" }}>
                <GlobalSearch />
              </span>
              <Tracked
                as="button"
                type="button"
                tag="tour_abrir_ajuda"
                onClick={() => iniciarTour("botao_ajuda")}
                title="Ver o tour do sistema"
                aria-label="Ver o tour do sistema"
                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: "var(--radius)", border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text-3)" }}
                className="ol-ajuda"
              >
                <CircleHelp size={16} />
              </Tracked>
              {isMobile && (
                <Tracked as="div" tag="nav_config_mobile" data-tour="nav-config" onClick={() => navigate("/config")} style={{ padding: 6, cursor: "pointer", color: "var(--text-2)" }}>
                  <Settings size={19} />
                </Tracked>
              )}
              {meta.modos && (
                <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: "var(--radius)", overflow: "hidden", background: "var(--surface-3)", padding: 2, gap: 2 }}>
                  {[
                    { key: "sistema", label: "Sistema", path: meta.modos.sistema },
                    { key: "cliente", label: "Visão do cliente", path: meta.modos.cliente },
                  ].map((m) => {
                    const active = location.pathname === m.path;
                    return (
                      <Tracked
                        key={m.key}
                        as="div"
                        tag={`modo_${m.key}`}
                        className="ol-modo"
                        onClick={() => navigate(m.path)}
                        style={{ padding: isMobile ? "4px 10px" : "5px 12px", borderRadius: 4, fontSize: 12.5, fontWeight: 500, cursor: "pointer", background: active ? "var(--surface)" : "transparent", color: active ? "var(--text)" : "var(--text-3)", boxShadow: active ? "0 1px 2px rgba(16,24,40,.08)" : "none" }}
                      >
                        {m.label}
                      </Tracked>
                    );
                  })}
                </div>
              )}
              {meta.acaoPrincipal && (
                <Tracked
                  as="div"
                  tag="acao_principal_topbar"
                  data-tour="acao-principal"
                  data={{ path: meta.acaoPrincipal.path }}
                  className="ol-btn-primary"
                  role="button"
                  onClick={() => navigate(meta.acaoPrincipal.path)}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: isMobile ? "7px 12px" : "8px 14px", lineHeight: "18px", borderRadius: "var(--radius)", background: "var(--accent)", color: "#fff", fontSize: 13, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap", boxShadow: "0 1px 1px rgba(16, 24, 40, 0.08)" }}
                >
                  <Plus size={15} strokeWidth={2.2} />
                  {meta.acaoPrincipal.rotulo}
                </Tracked>
              )}
            </div>
          </div>
          <div key={location.pathname} className="ol-tela">
            <Outlet />
          </div>
        </div>

        {isMobile && (
          <div
            style={{
              position: "fixed",
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 1100,
              display: "flex",
              background: "var(--surface)",
              borderTop: "1px solid var(--border)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            {menu.map((n) => (
              <Tracked
                key={n.key}
                as="div"
                tag={`tab_${n.key}`}
                data={{ path: n.path }}
                data-tour={`nav-${n.key}`}
                onClick={() => navigate(n.path)}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 3,
                  padding: "8px 4px 7px 4px",
                  cursor: "pointer",
                  color: ativo(n.path) ? "var(--accent)" : "var(--text-4)",
                  position: "relative",
                }}
              >
                <n.Icone size={19} strokeWidth={ativo(n.path) ? 2.4 : 2} />
                <span style={{ fontSize: 10.5, fontWeight: ativo(n.path) ? 600 : 500 }}>{n.label}</span>
                {n.badge > 0 && (
                  <span style={{ position: "absolute", top: 4, right: "28%", width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }} />
                )}
              </Tracked>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
