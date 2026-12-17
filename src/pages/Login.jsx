import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { Tracked, TrackedInput } from "../components/Tracked.jsx";
import { inputStyle } from "../components/ui.jsx";

export default function Login() {
  const { login, autenticacaoReal } = useAuth();
  const { escritorio } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErro("");
    setEntrando(true);
    const res = await login(email, senha);
    setEntrando(false);
    if (res.ok) navigate("/");
    else setErro(res.error);
  };

  const iniciais = (escritorio.nome || "OL").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, gap: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {escritorio.logoUrl ? (
          <img src={escritorio.logoUrl} alt="" style={{ width: 36, height: 36, objectFit: "contain", borderRadius: 4, background: "var(--surface)", border: "1px solid var(--border)" }} />
        ) : (
          <div style={{ width: 36, height: 36, borderRadius: 4, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13, fontWeight: 600 }}>{iniciais}</div>
        )}
        <div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{escritorio.nome}</div>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>Gestão de legalização empresarial</div>
        </div>
      </div>
      <form
        onSubmit={submit}
        style={{ width: 400, maxWidth: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", boxShadow: "0 1px 2px rgba(16,24,40,.05)", padding: 28, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div>
          <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-.01em" }}>Acesse sua conta</div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>Use o e-mail cadastrado pelo escritório.</div>
        </div>

        {erro && (
          <div style={{ background: "var(--danger-soft)", color: "var(--danger)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius)", padding: "9px 12px", fontSize: 13 }}>{erro}</div>
        )}

        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-2)" }}>E-mail</span>
          <TrackedInput tag="login_email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} required />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-2)" }}>Senha</span>
          <TrackedInput
            tag="login_senha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            style={inputStyle}
            required
            placeholder={autenticacaoReal ? "" : "mínimo 4 caracteres (demo)"}
          />
        </label>

        <Tracked as="button" tag="login_submit" type="submit" className="ol-btn-primary" style={{ padding: "10px 14px", borderRadius: "var(--radius)", background: "var(--accent)", color: "#fff", fontSize: 14, fontWeight: 500, opacity: entrando ? 0.7 : 1, marginTop: 4 }}>
          {entrando ? "Entrando…" : "Entrar"}
        </Tracked>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
          <Link to="/recuperar-senha" data-track="login_ir_recuperar">
            Esqueci minha senha
          </Link>
          {!autenticacaoReal && <span style={{ color: "var(--text-4)" }}>demo: qualquer senha 4+ chars</span>}
        </div>
      </form>
      <div style={{ fontSize: 12, color: "var(--text-4)" }}>
        © {new Date().getFullYear()} {escritorio.razaoSocial || escritorio.nome}
      </div>
    </div>
  );
}
