import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { buscarProcessoReal } from "../lib/data.js";
import { linkAcompanhamento } from "../lib/processo.js";
import { AcompanhamentoCliente } from "./Acompanhamento.jsx";

// Prévia, dentro do sistema, do que o cliente vê no link de acompanhamento.
// É a mesma página pública (/acompanhar/:token), só que emoldurada num
// celular para o escritório mostrar na demo. Antes era uma tela fixa com
// abas de exemplo; agora mostra o processo real do número da URL.
export default function PortalCliente() {
  const { numero } = useParams();
  const navigate = useNavigate();
  const { escritorio } = useApp();
  const [proc, setProc] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    buscarProcessoReal(numero).then((r) => (r.dados ? setProc(r.dados) : setErro(r.motivo)));
  }, [numero]);

  const link = proc ? linkAcompanhamento(proc.token) : "";

  return (
    <div style={{ minHeight: "100%", background: "#0E1420", padding: "24px 20px 48px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
        <span onClick={() => navigate(-1)} style={{ fontSize: 12.5, color: "#C9D1DE", cursor: "pointer" }}>
          ← Voltar ao processo
        </span>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#78849A", wordBreak: "break-all" }}>
            {link}
          </a>
        )}
      </div>
      <div style={{ width: 390, maxWidth: "100%", background: "#F4F6F9", borderRadius: 18, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,.35)", minHeight: 600 }}>
        {erro && <div style={{ padding: 30, fontSize: 13.5, color: "#4B5563" }}>{erro}</div>}
        {!erro && !proc && <div style={{ padding: 30, fontSize: 13.5, color: "#8A929E" }}>Carregando…</div>}
        {proc && (
          <div style={{ paddingBottom: 20 }}>
            <AcompanhamentoCliente proc={{ ...proc, eventos: proc.eventos.filter((e) => e.visivelCliente) }} escritorio={escritorio} />
          </div>
        )}
      </div>
    </div>
  );
}
