import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useIsMobile } from "../hooks/useIsMobile.js";
import { track } from "../lib/analytics.js";
import { PASSOS_TOUR, marcarTourVisto, passosParaTela, posicaoCartao, tourJaVisto } from "../lib/tour.js";

// Tour guiado do primeiro acesso. Abre sozinho na primeira vez que cada
// pessoa entra (guardado por usuário no navegador), dá para pular a
// qualquer momento e rever pelo "?" do topo ou em Configurações.
//
// Cada passo destaca um elemento marcado com data-tour="..." (itens do
// menu, botão principal, busca). Se o elemento não estiver na tela, o
// cartão aparece no centro, sem destaque — o tour nunca trava.

const TourContext = createContext({ iniciarTour: () => {}, ativo: false });

export function useTour() {
  return useContext(TourContext);
}

const FOLGA = 6; // respiro em volta do elemento destacado

function medirAlvo(alvo) {
  if (!alvo || typeof document === "undefined") return null;
  const el = document.querySelector(`[data-tour="${alvo}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return {
    top: r.top - FOLGA,
    left: r.left - FOLGA,
    width: r.width + FOLGA * 2,
    height: r.height + FOLGA * 2,
    right: r.right + FOLGA,
    bottom: r.bottom + FOLGA,
  };
}

export function TourProvider({ children }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [indice, setIndice] = useState(null); // null = tour fechado
  const [alvoRect, setAlvoRect] = useState(null);
  const [procurando, setProcurando] = useState(false);

  const passos = useMemo(() => passosParaTela(PASSOS_TOUR, isMobile), [isMobile]);
  const passo = indice === null ? null : passos[indice];

  const iniciarTour = useCallback(
    (origem = "manual") => {
      track("tour_iniciar", { origem });
      setIndice(0);
    },
    [],
  );

  const encerrar = useCallback(
    (como) => {
      marcarTourVisto(session, como);
      track(como === "concluido" ? "tour_concluir" : "tour_pular", { passo: passo?.id });
      setIndice(null);
      setAlvoRect(null);
    },
    [session, passo],
  );

  // Primeira entrada da pessoa: abre sozinho, com uma pausa para a tela
  // carregar. ?tour=1 força abrir (útil para mostrar a alguém).
  const forcar = new URLSearchParams(location.search).get("tour") === "1";
  useEffect(() => {
    if (!session || indice !== null) return undefined;
    if (!forcar && tourJaVisto(session)) return undefined;
    const t = setTimeout(() => iniciarTour(forcar ? "link" : "primeiro_acesso"), 800);
    return () => clearTimeout(t);
    // só na chegada da sessão (ou de um link com ?tour=1); não reabre ao
    // trocar de tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.usuarioId, forcar]);

  // Abre a tela do passo, se ele tiver uma.
  useEffect(() => {
    if (passo?.rota && location.pathname !== passo.rota) navigate(passo.rota);
  }, [passo, location.pathname, navigate]);

  // Procura o elemento do passo (pode demorar alguns instantes depois de
  // trocar de tela) e acompanha mudanças de tamanho e rolagem.
  useEffect(() => {
    if (!passo) return undefined;
    if (!passo.alvo) {
      setAlvoRect(null);
      setProcurando(false);
      return undefined;
    }
    let tentativas = 0;
    let timer;
    setProcurando(true);
    const procurar = () => {
      const r = medirAlvo(passo.alvo);
      if (r || tentativas >= 25) {
        setAlvoRect(r);
        setProcurando(false);
        return;
      }
      tentativas += 1;
      timer = setTimeout(procurar, 80);
    };
    procurar();
    const remedir = () => setAlvoRect(medirAlvo(passo.alvo));
    window.addEventListener("resize", remedir);
    window.addEventListener("scroll", remedir, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", remedir);
      window.removeEventListener("scroll", remedir, true);
    };
  }, [passo, location.pathname, isMobile]);

  const proximo = useCallback(() => {
    if (indice === null) return;
    if (indice >= passos.length - 1) return encerrar("concluido");
    track("tour_passo", { de: passos[indice].id, para: passos[indice + 1].id });
    setIndice(indice + 1);
  }, [indice, passos, encerrar]);

  const voltar = useCallback(() => {
    if (indice) setIndice(indice - 1);
  }, [indice]);

  useEffect(() => {
    if (indice === null) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") encerrar("pulado");
      else if (e.key === "ArrowRight") proximo();
      else if (e.key === "ArrowLeft") voltar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [indice, encerrar, proximo, voltar]);

  const valor = useMemo(() => ({ iniciarTour, ativo: indice !== null }), [iniciarTour, indice]);

  return (
    <TourContext.Provider value={valor}>
      {children}
      {passo && !procurando && (
        <CamadaTour
          passo={passo}
          indice={indice}
          total={passos.length}
          alvoRect={alvoRect}
          isMobile={isMobile}
          onProximo={proximo}
          onVoltar={voltar}
          onPular={() => encerrar("pulado")}
          onIrEscritorio={() => {
            encerrar("concluido");
            navigate("/config/escritorio");
          }}
        />
      )}
    </TourContext.Provider>
  );
}

function CamadaTour({ passo, indice, total, alvoRect, isMobile, onProximo, onVoltar, onPular, onIrEscritorio }) {
  const cartaoRef = useRef(null);
  const [tamanho, setTamanho] = useState({ largura: 340, altura: 210 });
  const tela = { largura: window.innerWidth, altura: window.innerHeight };

  useLayoutEffect(() => {
    const el = cartaoRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - tamanho.largura) > 1 || Math.abs(r.height - tamanho.altura) > 1) {
      setTamanho({ largura: r.width, altura: r.height });
    }
  });

  const pos = posicaoCartao(alvoRect, tamanho, tela);

  return (
    <div className="ol-tour" role="presentation" style={{ position: "fixed", inset: 0, zIndex: 1300 }}>
      {/* Fundo escurecido: com destaque, a sombra gigante do recorte faz o
          papel de fundo; sem destaque, um véu simples. Clicar fora não
          fecha (evita perder o tour por engano) — Esc ou "Pular" fecham. */}
      {alvoRect ? (
        <div
          className="ol-tour-destaque"
          style={{
            position: "fixed",
            top: alvoRect.top,
            left: alvoRect.left,
            width: alvoRect.width,
            height: alvoRect.height,
            borderRadius: 6,
            boxShadow: "0 0 0 2px rgba(255,255,255,.9), 0 0 0 9999px rgba(10,14,22,.62)",
            pointerEvents: "none",
          }}
        />
      ) : (
        <div className="ol-tour-veu" style={{ position: "fixed", inset: 0, background: "rgba(10,14,22,.62)" }} />
      )}
      <div
        ref={cartaoRef}
        key={passo.id}
        className="ol-tour-cartao"
        style={{
          position: "fixed",
          top: pos.top,
          left: pos.left,
          width: isMobile ? "calc(100vw - 28px)" : passo.alvo ? 330 : 380,
          maxWidth: 400,
        }}
      >
        <CartaoTour
          passo={passo}
          indice={indice}
          total={total}
          onProximo={onProximo}
          onVoltar={onVoltar}
          onPular={onPular}
          onIrEscritorio={onIrEscritorio}
        />
      </div>
    </div>
  );
}

// Só o conteúdo do cartão — separado para poder ser testado sem navegador.
export function CartaoTour({ passo, indice, total, onProximo, onVoltar, onPular, onIrEscritorio }) {
  const { escritorio } = useApp();
  const cor = "var(--accent)";
  const primeiro = indice === 0;
  const botaoRef = useRef(null);

  useEffect(() => {
    botaoRef.current?.focus({ preventScroll: true });
  }, [passo.id]);

  const btnBase = { borderRadius: 6, fontSize: 13, fontWeight: 500, padding: "9px 14px", cursor: "pointer", whiteSpace: "nowrap" };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ol-tour-titulo"
      aria-describedby="ol-tour-texto"
      style={{
        background: "var(--surface)",
        borderRadius: 8,
        boxShadow: "0 24px 60px rgba(10,14,22,.35), 0 2px 8px rgba(10,14,22,.12)",
        overflow: "hidden",
      }}
    >
      <div style={{ height: 3, background: "var(--border-soft)" }}>
        <div style={{ height: "100%", width: `${((indice + 1) / total) * 100}%`, background: cor, transition: "width .3s ease" }} />
      </div>
      <div style={{ padding: "16px 18px 14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
        {!primeiro && !passo.final && (
          <div style={{ fontSize: 12, color: "var(--text-4)" }}>
            Passo {indice} de {total - 2}
          </div>
        )}
        {(primeiro || passo.final) && (
          <div
            aria-hidden="true"
            style={{ width: 40, height: 40, borderRadius: 6, background: cor, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, marginBottom: 2 }}
          >
            {passo.final ? "✓" : "D"}
          </div>
        )}
        <div id="ol-tour-titulo" style={{ fontSize: primeiro || passo.final ? 18 : 15.5, fontWeight: 600, letterSpacing: "-.01em", color: "var(--text)" }}>
          {passo.titulo}
        </div>
        <div id="ol-tour-texto" style={{ fontSize: 13.5, lineHeight: 1.55, color: "var(--text-2)" }}>
          {passo.texto}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
          {passo.final ? (
            <span />
          ) : (
            <button type="button" data-track="tour_pular" onClick={onPular} style={{ ...btnBase, padding: "9px 4px", color: "var(--text-4)" }}>
              {primeiro ? "Agora não" : "Pular tour"}
            </button>
          )}
          <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
            {!primeiro && !passo.final && (
              <button type="button" data-track="tour_voltar" onClick={onVoltar} style={{ ...btnBase, border: "1px solid var(--border)", color: "var(--text-2)", background: "var(--surface)" }}>
                Voltar
              </button>
            )}
            {passo.final && (
              <button type="button" data-track="tour_fechar" onClick={onProximo} style={{ ...btnBase, border: "1px solid var(--border)", color: "var(--text-2)", background: "var(--surface)" }}>
                Fechar
              </button>
            )}
            <button
              ref={botaoRef}
              type="button"
              data-track={passo.final ? "tour_ir_escritorio" : "tour_proximo"}
              onClick={passo.final ? onIrEscritorio : onProximo}
              className="ol-btn-primary"
              style={{ ...btnBase, background: cor, color: "#fff" }}
            >
              {primeiro ? "Começar o tour" : passo.final ? "Completar dados do escritório" : indice === total - 2 ? "Concluir" : "Próximo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
