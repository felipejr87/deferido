import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { buscarPropostaCompleta, buscarEscritorioReal } from "../lib/data.js";
import { brl } from "../data/mock.js";

// PDF da proposta — design_handoff_kanban_comercial/Proposta Open
// Legaliza.dc.html, 2 páginas. Sem lib de PDF nova: segue o mesmo padrão
// já usado em NovaProposta.jsx (baixarPdf → window.print()) — imprime
// pro PDF nativo do navegador. Rota própria, sem o chrome do Layout, pra
// imprimir só o conteúdo das 2 páginas.
export default function PropostaImprimir() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [proposta, setProposta] = useState(null);
  const [escritorio, setEscritorio] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    Promise.all([buscarPropostaCompleta(id), buscarEscritorioReal()]).then(([resProposta, resEscritorio]) => {
      if (!resProposta.ok) {
        setErro(resProposta.motivo);
        return;
      }
      setProposta(resProposta.dados);
      setEscritorio(resEscritorio.dados);
    });
  }, [id]);

  if (erro) {
    return (
      <div style={{ padding: 40, fontFamily: "system-ui" }}>
        <p>Não consegui carregar essa proposta: {erro}</p>
        <button onClick={() => navigate(-1)}>Voltar</button>
      </div>
    );
  }
  if (!proposta || !escritorio) {
    return <div style={{ padding: 40, fontFamily: "system-ui", color: "#8C8C8C" }}>Carregando proposta…</div>;
  }

  const numero = String(proposta.numero).padStart(4, "0");
  const hoje = new Date(proposta.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const validade = proposta.validade ? new Date(proposta.validade).toLocaleDateString("pt-BR") : "—";
  const lead = proposta.leads;

  return (
    <div style={{ background: "#F1F1F1", minHeight: "100vh", fontFamily: "'Archivo', system-ui, sans-serif" }}>
      <style>{`
        @media print {
          .ol-no-print { display: none !important; }
          body { background: #fff !important; }
          .ol-pdf-page { box-shadow: none !important; margin: 0 !important; page-break-after: always; }
        }
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap');
      `}</style>

      <div className="ol-no-print" style={{ position: "sticky", top: 0, zIndex: 10, background: "#0B0B0B", color: "#fff", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Proposta {numero} — pré-visualização</span>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => navigate(-1)} style={{ padding: "8px 14px", borderRadius: 7, border: "1px solid #333", background: "transparent", color: "#fff", fontSize: 12.5, cursor: "pointer" }}>Voltar</button>
          <button onClick={() => window.print()} style={{ padding: "8px 14px", borderRadius: 7, border: "none", background: "#0A4D9E", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Baixar PDF</button>
        </div>
      </div>

      {/* Página 1 — capa */}
      <div className="ol-pdf-page" style={{ width: "816px", maxWidth: "94vw", margin: "24px auto", background: "#0A4D9E", color: "#fff", boxShadow: "0 20px 50px rgba(0,0,0,.25)", display: "flex", flexDirection: "column", minHeight: "1056px" }}>
        <div style={{ padding: "48px 56px", flex: 1, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 54, height: 54, background: "#fff", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", color: "#0A4D9E", fontSize: 20, fontWeight: 800 }}>OL</div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>Open Legaliza</div>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".12em", color: "#DCEAF9" }}>CORPORATE SERVICES</div>
            </div>
          </div>

          <div style={{ marginTop: 180 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".14em", color: "#DCEAF9", marginBottom: 14 }}>PROPOSTA DE SERVIÇO</div>
            <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1, maxWidth: 520 }}>Assessoria contábil e fiscal</div>
            <div style={{ width: 72, height: 5, background: "#fff", marginTop: 22, marginBottom: 22 }} />
            <div style={{ fontSize: 17, fontWeight: 600 }}>{proposta.cliente_nome}</div>
          </div>

          <div style={{ marginTop: "auto", fontSize: 13.5, color: "#DCEAF9" }}>
            <div>Santo André, {hoje}</div>
            <div>Validade desta proposta: {validade}</div>
          </div>
        </div>
        <div style={{ background: "#fff", color: "#0B0B0B", padding: "18px 56px", display: "flex", justifyContent: "space-between", fontSize: 12 }}>
          <div>
            <div>Open Legaliza — CNPJ {escritorio.cnpj}</div>
            <div>{escritorio.endereco}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div>telefone {escritorio.telefone}</div>
            <div>e-mail {escritorio.email}</div>
          </div>
        </div>
      </div>

      {/* Página 2 — escopo, investimento, condições */}
      <div className="ol-pdf-page" style={{ width: "816px", maxWidth: "94vw", margin: "24px auto 48px", background: "#fff", boxShadow: "0 20px 50px rgba(0,0,0,.15)", padding: "40px 56px", minHeight: "1056px", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "3px solid #0A4D9E", paddingBottom: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>Proposta de assessoria contábil, fiscal e de pessoal</div>
            <div style={{ fontSize: 12, color: "#6E6E6E", marginTop: 6, maxWidth: 480 }}>
              As condições abaixo foram construídas a partir das informações levantadas junto ao CONTRATANTE. Alteração relevante em qualquer uma delas enseja revisão dos honorários, de comum acordo entre as partes.
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <div style={{ width: 30, height: 30, background: "#0A4D9E", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12, fontWeight: 800 }}>OL</div>
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>Open Legaliza</span>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", border: "1px solid #E2E2E2", borderRadius: 8, overflow: "hidden", marginBottom: 22 }}>
          <Celula label="Razão social" valor={proposta.cliente_nome} />
          <Celula label="CNPJ" valor={proposta.cliente_doc || "—"} />
          <Celula label="Regime de tributação" valor={lead?.regime_tributario || "—"} />
          <Celula label="Faturamento médio mensal" valor={lead?.faturamento_medio ? brl(lead.faturamento_medio) : "—"} />
          <Celula label="Empregados (CLT)" valor={String(lead?.empregados_clt ?? "—")} />
          <Celula label="Notas fiscais por mês" valor={String(lead?.nfs_mes ?? "—")} />
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: ".04em", color: "#0A4D9E", marginBottom: 10 }}>O QUE ESTÁ INCLUÍDO NO HONORÁRIO MENSAL</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20, marginBottom: 24, fontSize: 12.5 }}>
          <Coluna titulo="Contábil" itens={["Escrituração contábil completa", "Balancetes mensais entregues ao cliente", "Balanço patrimonial e demonstrações obrigatórias"]} />
          <Coluna titulo="Fiscal e tributário" itens={["Apuração dos tributos do regime da empresa", "Envio das guias dentro do prazo", "Escrituração fiscal obrigatória"]} />
          <Coluna titulo="Departamento pessoal" itens={["Folha de pagamento e pró-labore", "Admissões, férias e rescisões", "Guias de encargos sociais"]} />
        </div>

        <div style={{ background: "#0A4D9E", color: "#fff", borderRadius: 10, padding: "18px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", color: "#DCEAF9" }}>INVESTIMENTO MENSAL</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{brl(proposta.total)}</div>
          </div>
          <div style={{ fontSize: 11.5, color: "#DCEAF9", textAlign: "right", maxWidth: 220 }}>
            Sem cobrança de 13º honorário — são 12 parcelas por ano, não 13.
          </div>
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: ".04em", color: "#0A4D9E", marginBottom: 10 }}>CONDIÇÕES COMERCIAIS</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginBottom: 20 }}>
          <tbody>
            <LinhaCondicao label="Honorário mensal" valor={`${brl(proposta.total)}, em 12 parcelas anuais.`} />
            <LinhaCondicao label="Forma de pagamento" valor="Boleto bancário com código PIX." />
            <LinhaCondicao label="Início dos serviços" valor="Conforme alinhado com o cliente." />
            <LinhaCondicao label="Reajuste" valor="Anual, conforme contrato." />
          </tbody>
        </table>

        <div style={{ borderLeft: "3px solid #0A4D9E", paddingLeft: 12, marginBottom: 16 }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", color: "#6E6E6E" }}>Validade desta proposta</span>{" "}
          <span style={{ fontSize: 13, fontWeight: 700 }}>{validade}</span>
        </div>
        <div style={{ fontSize: 11, color: "#8C8C8C", lineHeight: 1.5, marginBottom: "auto" }}>
          A Open Legaliza responsabiliza-se pelo sigilo das informações contábeis, financeiras e comerciais a que tiver acesso, nos termos da Lei nº 13.709/2018 (LGPD).
        </div>

        <div style={{ borderTop: "1px solid #E2E2E2", paddingTop: 14, display: "flex", justifyContent: "space-between", fontSize: 11, color: "#8C8C8C" }}>
          <div>OPEN LEGALIZA — CNPJ {escritorio.cnpj} · Santo André/SP</div>
          <div>{escritorio.telefone} · {escritorio.email}</div>
        </div>
      </div>
    </div>
  );
}

function Celula({ label, valor }) {
  return (
    <div style={{ padding: "12px 16px", borderBottom: "1px solid #E2E2E2" }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: "#9B9B9B" }}>{label}</div>
      <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 3 }}>{valor}</div>
    </div>
  );
}

function Coluna({ titulo, itens }) {
  return (
    <div>
      <div style={{ fontSize: 11.5, fontWeight: 800, borderBottom: "2px solid #0A4D9E", paddingBottom: 6, marginBottom: 8 }}>{titulo}</div>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
        {itens.map((it) => (
          <li key={it} style={{ display: "flex", gap: 8 }}>
            <span style={{ width: 4, height: 4, background: "#0A4D9E", marginTop: 6, flexShrink: 0 }} />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LinhaCondicao({ label, valor }) {
  return (
    <tr style={{ borderBottom: "1px solid #EEF0F3" }}>
      <td style={{ padding: "9px 0", fontWeight: 700, width: 180, verticalAlign: "top" }}>{label}</td>
      <td style={{ padding: "9px 0", color: "#3C4453" }}>{valor}</td>
    </tr>
  );
}
