import { useState } from "react";
import { Info, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Tracked } from "./Tracked.jsx";
import { rotuloStatus } from "../lib/vocabulario.js";

export function Page({ children, style }) {
  return (
    <div className="ol-page" style={style}>
      {children}
    </div>
  );
}

export function Card({ children, style }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: 20, boxShadow: "var(--shadow-card)", ...style }}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid var(--border-soft)" }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{children}</div>
      {action && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{action}</div>}
    </div>
  );
}

export function Badge({ children, bg, fg, title }) {
  return (
    <span
      title={title}
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: "var(--radius-sm)",
        fontSize: 12,
        fontWeight: 500,
        lineHeight: "18px",
        background: bg,
        color: fg,
        border: "1px solid rgba(16, 24, 40, 0.06)",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

export function PrimaryButton({ children, style, tag, data, onClick, ...rest }) {
  return (
    <Tracked
      as="div"
      tag={tag ?? "acao"}
      data={data}
      onClick={onClick}
      role="button"
      className="ol-btn-primary"
      style={{
        padding: "8px 14px",
        lineHeight: "18px",
        borderRadius: "var(--radius)",
        background: "var(--accent)",
        color: "#fff",
        fontSize: 13,
        fontWeight: 500,
        cursor: "pointer",
        textAlign: "center",
        display: "inline-block",
        whiteSpace: "nowrap",
        boxShadow: "0 1px 1px rgba(16, 24, 40, 0.08)",
        ...style,
      }}
      {...rest}
    >
      {children}
    </Tracked>
  );
}

export function SecondaryButton({ children, style, tag, data, onClick, ...rest }) {
  return (
    <Tracked
      as="div"
      tag={tag ?? "acao"}
      data={data}
      onClick={onClick}
      role="button"
      className="ol-btn-secondary"
      style={{
        padding: "7px 13px",
        lineHeight: "18px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius)",
        background: "var(--surface)",
        fontSize: 13,
        fontWeight: 500,
        cursor: "pointer",
        textAlign: "center",
        display: "inline-block",
        whiteSpace: "nowrap",
        color: "var(--text-2)",
        ...style,
      }}
      {...rest}
    >
      {children}
    </Tracked>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-2)" }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 12, color: "var(--text-4)" }}>{hint}</span>}
    </label>
  );
}

export const inputStyle = {
  padding: "7px 10px",
  minHeight: 34,
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  background: "var(--surface)",
  outline: "none",
  fontSize: 13.5,
  width: "100%",
  boxShadow: "inset 0 1px 1px rgba(16, 24, 40, 0.03)",
};

export function Table({ cols, children }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", overflowX: "auto" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: cols,
          gap: 12,
          padding: "9px 16px",
          background: "var(--surface-2)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function Th({ children, right }) {
  return (
    <div
      style={{
        fontSize: 12,
        fontWeight: 600,
        color: "var(--text-3)",
        textAlign: right ? "right" : "left",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
}

export function Row({ cols, onClick, children, style }) {
  return (
    <div
      className={onClick ? "ol-row" : undefined}
      onClick={onClick}
      style={{
        display: "grid",
        gridTemplateColumns: cols,
        gap: 12,
        padding: "var(--row-py) 16px",
        borderBottom: "1px solid var(--border-soft)",
        fontSize: "var(--cell-fs)",
        alignItems: "center",
        cursor: onClick ? "pointer" : "default",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function EmptyState({ title, hint, action }) {
  return (
    <div
      style={{
        border: "1px dashed var(--border)",
        borderRadius: "var(--radius-lg)",
        background: "var(--surface-2)",
        padding: "32px 20px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-2)" }}>{title}</div>
      {hint && <div style={{ fontSize: 12.5, color: "var(--text-4)", maxWidth: 340 }}>{hint}</div>}
      {action}
    </div>
  );
}

export function Toggle({ checked, onChange, tag, data }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", cursor: "pointer" }}>
      <input type="checkbox" data-track={tag} data-testid={tag} checked={checked} onChange={onChange} />
    </label>
  );
}

export function usePagination(items, pageSize = 5) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const clampedPage = Math.min(page, totalPages);
  const pageItems = items.slice((clampedPage - 1) * pageSize, clampedPage * pageSize);
  return { page: clampedPage, totalPages, setPage, pageItems };
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "14px 0" }}>
      <PageBtn tag="pagina_anterior" disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={15} />
      </PageBtn>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", padding: "0 8px" }}>
        Página {page} de {totalPages}
      </span>
      <PageBtn tag="pagina_proxima" disabled={page === totalPages} onClick={() => onChange(page + 1)}>
        <ChevronRight size={15} />
      </PageBtn>
    </div>
  );
}

function PageBtn({ children, disabled, onClick, tag }) {
  return (
    <Tracked
      as="div"
      tag={tag}
      onClick={disabled ? undefined : onClick}
      style={{
        width: 28,
        height: 28,
        borderRadius: 6,
        border: "1px solid var(--border)",
        background: "var(--surface)",
        color: "var(--text-2)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.4 : 1,
        fontSize: 14,
      }}
    >
      {children}
    </Tracked>
  );
}

// ── Estado vazio que ensina (Parte 0.4) — várias ações ranqueadas, a
// primeira vira PrimaryButton, o resto SecondaryButton. EmptyState (acima)
// continua existindo pros casos de uma ação só; use este quando fizer
// sentido oferecer mais de um caminho.
export function EstadoVazio({ titulo, explicacao, acoes = [] }) {
  return (
    <div style={{ padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text)" }}>{titulo}</div>
      {explicacao && <div style={{ fontSize: 13.5, color: "var(--text-3)", maxWidth: 380, lineHeight: 1.6 }}>{explicacao}</div>}
      {acoes.length > 0 && (
        <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {acoes.map((a, i) =>
            i === 0 ? (
              <PrimaryButton key={i} tag={a.tag} onClick={a.onClick}>
                {a.rotulo}
              </PrimaryButton>
            ) : (
              <SecondaryButton key={i} tag={a.tag} onClick={a.onClick}>
                {a.rotulo}
              </SecondaryButton>
            ),
          )}
        </div>
      )}
    </div>
  );
}

// ── Linha "onde estamos e o que fazer agora" (Parte 0.6) ──
export function ProximoPasso({ agora, desde, acao }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: "var(--surface)", border: "1px solid var(--border)", borderLeft: "3px solid var(--accent)", borderRadius: "var(--radius)", marginBottom: 18, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)" }}>{agora}</div>
        {desde && <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{desde}</div>}
      </div>
      {acao && (
        <PrimaryButton tag={acao.tag} onClick={acao.onClick}>
          {acao.rotulo}
        </PrimaryButton>
      )}
    </div>
  );
}

// ── Erro amigável: o quê, por quê, o que fazer (Parte 0.10) ──
export function Erro({ titulo, motivo, acoes = [] }) {
  return (
    <div style={{ padding: "12px 16px", background: "var(--danger-soft)", border: "1px solid var(--danger-border)", borderLeft: "3px solid var(--danger)", borderRadius: "var(--radius)", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--danger)" }}>{titulo}</div>
      {motivo && <div style={{ fontSize: 13, color: "var(--danger)", lineHeight: 1.5 }}>{motivo}</div>}
      {acoes.length > 0 && (
        <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
          {acoes.map((a, i) => (
            <SecondaryButton key={i} tag={a.tag} onClick={a.onClick}>
              {a.rotulo}
            </SecondaryButton>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Skeleton em vez de tela em branco (Parte 0.9) ──
export function Carregando({ linhas = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }} aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="ol-esqueleto" style={{ height: 44, borderRadius: "var(--radius)", animationDelay: `${i * 0.1}s` }} />
      ))}
    </div>
  );
}

// ── Badge de status usando o vocabulário (src/lib/vocabulario.js) ──
const CORES_STATUS = {
  neutro: { bg: "var(--surface-3)", fg: "var(--text-2)", dot: "var(--text-4)" },
  info: { bg: "var(--accent-soft)", fg: "var(--accent)", dot: "var(--accent)" },
  sucesso: { bg: "var(--success-soft)", fg: "var(--success)", dot: "var(--success)" },
  atencao: { bg: "var(--warning-soft)", fg: "var(--warning)", dot: "var(--warning-dot)" },
  erro: { bg: "var(--danger-soft)", fg: "var(--danger)", dot: "var(--danger)" },
};

export function StatusBadge({ entidade, status }) {
  const { label, cor, ajuda } = rotuloStatus(entidade, status);
  const c = CORES_STATUS[cor] || CORES_STATUS.neutro;
  return (
    <Badge bg={c.bg} fg={c.fg} title={ajuda}>
      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: c.dot, marginRight: 6, verticalAlign: "1px" }} />
      {label}
    </Badge>
  );
}

// ── Explica o que a tela é, some depois que o usuário fecha ──
// (Simplificação de navegação, Passo 5) — mesmo padrão de "estado
// vazio que ensina": não presume que a pessoa já sabe o que está vendo.
export function Explicacao({ chave, children }) {
  const [visivel, setVisivel] = useState(() => {
    try {
      return !localStorage.getItem(`explicacao_${chave}`);
    } catch {
      return true;
    }
  });
  if (!visivel) return null;

  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "10px 14px",
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderLeft: "3px solid var(--accent)",
        borderRadius: "var(--radius)",
        marginBottom: 16,
      }}
    >
      <Info size={16} style={{ color: "var(--accent)", flex: "0 0 16px", marginTop: 2 }} />
      <div style={{ flex: 1, fontSize: 13, color: "var(--text-2)", lineHeight: 1.55 }}>{children}</div>
      <Tracked
        as="button"
        tag="explicacao_fechar"
        data={{ chave }}
        onClick={() => {
          try {
            localStorage.setItem(`explicacao_${chave}`, "1");
          } catch {
            // localStorage indisponível (aba privada etc.) — só não persiste, fecha do mesmo jeito.
          }
          setVisivel(false);
        }}
        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-4)", lineHeight: 1, padding: 2, display: "flex" }}
        title="Entendi"
        aria-label="Fechar"
      >
        <X size={15} />
      </Tracked>
    </div>
  );
}

export function Spinner({ size = 16 }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        border: "1px solid var(--border)",
        borderTopColor: "var(--accent)",
        borderRadius: "50%",
        animation: "ol-spin 0.7s linear infinite",
      }}
    />
  );
}

// ── v2: peças novas do sistema visual ──

// Tecla de atalho, como "Ctrl K".
export function Kbd({ children }) {
  return <span className="ol-kbd">{children}</span>;
}

// Cartão de sugestão. É o lugar fixo onde o sistema diz "por onde começar"
// hoje com regras simples e, quando houver IA, com as sugestões dela.
// `origem` diz de onde veio a sugestão, para a pessoa saber o quanto confiar.
export function Insight({ titulo, children, acoes, origem, Icone }) {
  return (
    <div className="ol-insight" style={{ borderRadius: "var(--radius-lg)", padding: "16px 18px", display: "flex", gap: 14, alignItems: "flex-start" }}>
      {Icone && (
        <div style={{ width: 32, height: 32, flex: "0 0 32px", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--accent-soft)", color: "var(--accent)", border: "1px solid var(--accent-border)" }}>
          <Icone size={16} />
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)" }}>{titulo}</div>
          {origem && <span style={{ fontSize: 11.5, color: "var(--text-4)" }}>{origem}</span>}
        </div>
        <div style={{ fontSize: 13.5, color: "var(--text-2)", marginTop: 4, lineHeight: 1.55 }}>{children}</div>
        {acoes && <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>{acoes}</div>}
      </div>
    </div>
  );
}
