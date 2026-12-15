import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { Tracked, TrackedInput } from "../components/Tracked.jsx";
import { inputStyle } from "../components/ui.jsx";

export default function RecuperarSenha() {
  const { solicitarRecuperacao } = useAuth();
  const { escritorio } = useApp();
  const [email, setEmail] = useState("");
  const [mensagem, setMensagem] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const res = await solicitarRecuperacao(email);
    setMensagem(res.mensagem);
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <form
        onSubmit={submit}
        style={{ width: 400, maxWidth: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", boxShadow: "0 1px 2px rgba(16,24,40,.05)", padding: 28, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-.01em" }}>Recuperar senha</div>
        <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: -8 }}>
          Informe seu e-mail. Enviaremos um link de recuperação válido por 1 hora e de uso único.
        </div>

        {mensagem ? (
          <div style={{ background: "var(--success-soft)", color: "var(--success)", border: "1px solid #c6dfd0", borderRadius: "var(--radius)", padding: "10px 12px", fontSize: 13 }}>{mensagem}</div>
        ) : (
          <>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-2)" }}>E-mail</span>
              <TrackedInput tag="recuperar_email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} required />
            </label>
            <Tracked as="button" tag="recuperar_submit" type="submit" className="ol-btn-primary" style={{ padding: "10px 14px", borderRadius: "var(--radius)", background: "var(--accent)", color: "#fff", fontSize: 14, fontWeight: 500 }}>
              Enviar link
            </Tracked>
          </>
        )}

        <Link to="/login" data-track="recuperar_voltar_login" style={{ fontSize: 12.5, textAlign: "center" }}>
          Voltar para o login
        </Link>
      </form>
    </div>
  );
}
