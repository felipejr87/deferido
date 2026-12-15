import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { buscarAcompanhamento, ESCRITORIO_VAZIO } from "../lib/data.js";
import { situacaoProcesso, dataCurta, dataEHora, textoDias, linkWhatsapp, primeiroNome } from "../lib/processo.js";

// Página que o cliente abre pelo link, sem login. Pensada para o celular.
// O que os concorrentes mostram é a etapa; o que o cliente reclama de não
// saber é por que está parado, quem precisa agir e se o prazo vai ser
// cumprido. Esta página responde as três, inclusive quando o prazo passou.
export default function Acompanhamento() {
  const { token } = useParams();
  const [estado, setEstado] = useState({ carregando: true });

  useEffect(() => {
    let vivo = true;
    buscarAcompanhamento(token).then((r) => vivo && setEstado({ carregando: false, ...r }));
    return () => {
      vivo = false;
    };
  }, [token]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--surface-2)", display: "flex", justifyContent: "center", padding: "0 0 32px 0" }}>
      <div style={{ width: "100%", maxWidth: 480 }}>
        {estado.carregando ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--text-4)", fontSize: 14 }}>Carregando…</div>
        ) : estado.ok ? (
          <AcompanhamentoCliente proc={estado.dados} escritorio={estado.escritorio || ESCRITORIO_VAZIO} />
        ) : (
          <div style={{ padding: 40, textAlign: "center", color: "var(--text-3)", fontSize: 14 }}>{estado.motivo}</div>
        )}
      </div>
    </div>
  );
}

const QUEM = {
  cliente: { texto: "Aguardando você", bg: "var(--warning-soft)", fg: "var(--warning)" },
  escritorio: { texto: "Com nossa equipe", bg: "var(--accent-soft)", fg: "var(--accent)" },
  orgao: { texto: "Em análise no órgão", bg: "#EFEAFB", fg: "#5340A0" },
};

export function AcompanhamentoCliente({ proc, escritorio }) {
  const sit = situacaoProcesso(proc);
  const cor = escritorio.corPrimaria || "#0A4D9E";
  const eventos = proc.eventos.filter((e) => e.visivelCliente).slice().reverse();
  const quem = sit.quemAge ? QUEM[sit.quemAge] : null;
  const nome = primeiroNome(proc.clienteNome);

  return (
    <div data-testid="acompanhamento" style={{ fontFamily: "inherit", color: "var(--text)" }}>
      <div style={{ background: cor, color: "#fff", padding: "20px 20px 56px 20px" }}>
        <MarcaCliente escritorio={escritorio} />
        <div style={{ marginTop: 18, fontSize: 20, fontWeight: 600 }}>{nome ? `Olá, ${nome}` : "Acompanhamento"}</div>
        <div style={{ fontSize: 13.5, opacity: 0.85, marginTop: 4 }}>
          {proc.servico} · processo {proc.numero}
        </div>
      </div>

      <div style={{ padding: "0 16px", marginTop: -40, display: "flex", flexDirection: "column", gap: 12 }}>
        <Cartao>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }} data-testid="acomp-status">{sit.statusTexto}</div>
            {quem && <span style={{ fontSize: 11.5, fontWeight: 600, padding: "4px 10px", borderRadius: 8, background: quem.bg, color: quem.fg }}>{quem.texto}</span>}
          </div>
          <div data-testid="acomp-motivo" style={{ fontSize: 14, lineHeight: 1.55, color: "#374151", marginTop: 10 }}>{sit.motivoCliente}</div>
          {sit.total > 0 && (
            <>
              <div style={{ height: 6, borderRadius: 4, background: "var(--border-soft)", overflow: "hidden", marginTop: 14 }}>
                <div style={{ height: "100%", background: cor, width: `${sit.progresso}%` }} />
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
                {sit.feitas} de {sit.total} etapas concluídas
              </div>
            </>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border-soft)" }}>
            <Info label="Previsão" valor={proc.prazoEstimado ? dataCurta(proc.prazoEstimado) : "A definir"} />
            <Info label="Última novidade" valor={sit.quemAge ? textoDias(sit.diasParado) : dataCurta(proc.atualizadoEm)} />
          </div>
          {sit.atrasado && (
            <div data-testid="acomp-atraso" style={{ fontSize: 12.5, color: "var(--warning)", background: "var(--warning-soft)", borderRadius: 6, padding: "8px 10px", marginTop: 12, lineHeight: 1.5 }}>
              A previsão era {dataCurta(proc.prazoEstimado)} e já passou {sit.diasAtraso === 1 ? "1 dia" : `${sit.diasAtraso} dias`}. {sit.quemAge === "orgao" ? "O pedido está no órgão, e seguimos acompanhando todo dia." : "Nossa equipe vai falar com você sobre o novo prazo."}
            </div>
          )}
        </Cartao>

        {sit.docsFaltando.length > 0 && (
          <Cartao>
            <Titulo>O que precisamos de você</Titulo>
            {sit.docsFaltando.map((d) => (
              <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid var(--surface-3)", fontSize: 14 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#D9A13B", flex: "0 0 8px" }} />
                {d.nome}
              </div>
            ))}
            <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 8 }}>Pode mandar em foto ou PDF pelo WhatsApp.</div>
          </Cartao>
        )}

        {sit.total > 0 && (
          <Cartao>
            <Titulo>Etapas</Titulo>
            {sit.etapas.map((e) => {
              const atual = sit.atual?.id === e.id;
              return (
                <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid var(--surface-3)" }}>
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      flex: "0 0 20px",
                      borderRadius: "50%",
                      background: e.concluida ? "var(--success)" : "#fff",
                      border: `2px solid ${e.concluida ? "var(--success)" : atual ? cor : "var(--border)"}`,
                      color: "#fff",
                      fontSize: 11,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {e.concluida ? "✓" : ""}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: atual ? 600 : 400, color: e.concluida ? "var(--text-3)" : "var(--text)" }}>{e.nome}</div>
                    <div style={{ fontSize: 12, color: "var(--text-4)" }}>{e.concluida ? `Concluída em ${dataCurta(e.concluidaEm)}` : atual ? "Etapa atual" : "Próxima"}</div>
                  </div>
                </div>
              );
            })}
          </Cartao>
        )}

        {eventos.length > 0 && (
          <Cartao>
            <Titulo>Histórico</Titulo>
            {eventos.map((ev) => (
              <div key={ev.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--surface-3)" }}>
                <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{ev.descricao}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-4)", marginTop: 2 }}>{dataEHora(ev.criadoEm)}</div>
              </div>
            ))}
          </Cartao>
        )}

        {escritorio.telefone && (
          <a
            href={linkWhatsapp(escritorio.telefone, `Olá! Sou ${proc.clienteNome || "cliente"}, sobre o processo ${proc.numero} (${proc.servico}).`)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: "block", textAlign: "center", padding: 13, borderRadius: 6, background: "#1F8A4C", color: "#fff", fontSize: 14.5, fontWeight: 600, textDecoration: "none" }}
          >
            Falar com {escritorio.nome} no WhatsApp
          </a>
        )}
        <div style={{ textAlign: "center", fontSize: 11.5, color: "var(--text-4)", marginTop: 4 }}>Acompanhamento em tempo real · Deferido</div>
      </div>
    </div>
  );
}

function MarcaCliente({ escritorio }) {
  const iniciais = (escritorio.nome || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {escritorio.logoUrl ? (
        <img src={escritorio.logoUrl} alt={escritorio.nome} style={{ height: 34, maxWidth: 140, objectFit: "contain", background: "var(--surface)", borderRadius: 6, padding: 4 }} />
      ) : (
        <div style={{ width: 34, height: 34, borderRadius: 6, background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 600 }}>{iniciais}</div>
      )}
      <div style={{ fontSize: 14, fontWeight: 600 }}>{escritorio.nome}</div>
    </div>
  );
}

function Cartao({ children }) {
  return <div style={{ background: "var(--surface)", borderRadius: 8, padding: 16, boxShadow: "0 1px 3px rgba(16,24,40,.08)" }}>{children}</div>;
}

function Titulo({ children }) {
  return <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-3)", marginBottom: 4 }}>{children}</div>;
}

function Info({ label, valor }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: "var(--text-4)" }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 500, marginTop: 2 }}>{valor}</div>
    </div>
  );
}
