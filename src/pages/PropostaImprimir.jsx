import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { buscarPropostaCompleta, buscarEscritorioReal } from "../lib/data.js";
import { brl } from "../data/mock.js";
import { itensOrdenados, resumoValores, tituloDaProposta, temContabil, ehRecorrente, textoPagamento } from "../lib/propostaPdf.js";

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

  return <PropostaPdf proposta={proposta} escritorio={escritorio} onVoltar={() => navigate(-1)} />;
}

// Só apresentação: recebe a proposta e o escritório já carregados. Separado
// da página para poder ser renderizado em teste sem banco.
export function PropostaPdf({ proposta, escritorio, onVoltar }) {
  const cor = escritorio.corPrimaria || "#0A4D9E";
  const numero = String(proposta.numero).padStart(4, "0");
  const hoje = new Date(proposta.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const validade = proposta.validade ? new Date(`${proposta.validade}T12:00:00`).toLocaleDateString("pt-BR") : "—";
  const lead = proposta.leads;
  const itens = itensOrdenados(proposta);
  const valores = resumoValores(proposta);
  const titulo = tituloDaProposta(proposta);
  const cidade = escritorio.endereco?.municipio || "";
  const mostrarDadosContabeis = temContabil(proposta) && lead && (lead.regime_tributario || lead.faturamento_medio || lead.empregados_clt != null || lead.nfs_mes != null);
  const contatos = [escritorio.telefone, escritorio.email].filter(Boolean).join(" · ");
  const identificacao = [escritorio.razaoSocial || escritorio.nome, escritorio.cnpj && `CNPJ ${escritorio.cnpj}`].filter(Boolean).join(" — ");

  return (
    <div style={{ background: "#F1F1F1", minHeight: "100vh", fontFamily: "'Archivo', system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap');
        @page { size: A4; margin: 0; }
        @media print {
          .ol-no-print { display: none !important; }
          body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .ol-pdf-page { box-shadow: none !important; margin: 0 !important; page-break-after: always; }
        }
      `}</style>

      <div className="ol-no-print" style={{ position: "sticky", top: 0, zIndex: 10, background: "#0B0B0B", color: "#fff", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Proposta {numero} — pré-visualização</span>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onVoltar} style={{ padding: "8px 14px", borderRadius: 7, border: "1px solid #333", background: "transparent", color: "#fff", fontSize: 12.5, cursor: "pointer" }}>Voltar</button>
          <button onClick={() => window.print()} style={{ padding: "8px 14px", borderRadius: 7, border: "none", background: cor, color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Baixar PDF</button>
        </div>
      </div>
      {!escritorio.cnpj && (
        <div className="ol-no-print" style={{ maxWidth: 816, margin: "16px auto 0", background: "#FFF6E0", color: "#7A5A00", borderRadius: 8, padding: "10px 14px", fontSize: 13 }}>
          Faltam dados do escritório (CNPJ, contato ou logo). Preencha em Configurações → Dados do escritório para que apareçam aqui.
        </div>
      )}

      {/* Página 1 — capa */}
      <div className="ol-pdf-page" data-testid="pdf-capa" style={{ width: "816px", maxWidth: "94vw", margin: "24px auto", background: cor, color: "#fff", boxShadow: "0 20px 50px rgba(0,0,0,.25)", display: "flex", flexDirection: "column", minHeight: "1056px" }}>
        <div style={{ padding: "48px 56px", flex: 1, display: "flex", flexDirection: "column" }}>
          <Marca escritorio={escritorio} cor={cor} grande />

          <div style={{ marginTop: 180 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".14em", opacity: 0.8, marginBottom: 14 }}>PROPOSTA DE SERVIÇO Nº {numero}</div>
            <div data-testid="pdf-titulo" style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1, maxWidth: 560 }}>{titulo}</div>
            <div style={{ width: 72, height: 5, background: "#fff", marginTop: 22, marginBottom: 22 }} />
            <div style={{ fontSize: 17, fontWeight: 600 }}>{proposta.cliente_nome}</div>
          </div>

          <div style={{ marginTop: "auto", fontSize: 13.5, opacity: 0.85 }}>
            <div>{cidade ? `${cidade}, ${hoje}` : hoje}</div>
            <div>Validade desta proposta: {validade}</div>
          </div>
        </div>
        <div style={{ background: "#fff", color: "#0B0B0B", padding: "18px 56px", display: "flex", justifyContent: "space-between", gap: 20, fontSize: 12 }}>
          <div>
            <div>{identificacao}</div>
            {escritorio.enderecoTexto && <div>{escritorio.enderecoTexto}</div>}
          </div>
          <div style={{ textAlign: "right" }}>
            {escritorio.telefone && <div>{escritorio.telefone}</div>}
            {escritorio.email && <div>{escritorio.email}</div>}
          </div>
        </div>
      </div>

      {/* Página 2 — serviços, investimento, condições */}
      <div className="ol-pdf-page" style={{ width: "816px", maxWidth: "94vw", margin: "24px auto 48px", background: "#fff", boxShadow: "0 20px 50px rgba(0,0,0,.15)", padding: "40px 56px", minHeight: "1056px", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, borderBottom: `3px solid ${cor}`, paddingBottom: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>Proposta {numero} · {proposta.cliente_nome}</div>
            <div style={{ fontSize: 12, color: "#6E6E6E", marginTop: 6 }}>
              {[proposta.cliente_doc, proposta.cliente_email, proposta.cliente_telefone].filter(Boolean).join(" · ")}
            </div>
          </div>
          <Marca escritorio={escritorio} cor={cor} />
        </div>

        {mostrarDadosContabeis && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", border: "1px solid #E2E2E2", borderRadius: 8, overflow: "hidden", marginBottom: 22 }}>
            <Celula label="Regime de tributação" valor={lead.regime_tributario || "—"} />
            <Celula label="Faturamento médio mensal" valor={lead.faturamento_medio ? brl(lead.faturamento_medio) : "—"} />
            <Celula label="Empregados (CLT)" valor={String(lead.empregados_clt ?? "—")} />
            <Celula label="Notas fiscais por mês" valor={String(lead.nfs_mes ?? "—")} />
          </div>
        )}

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: ".04em", color: cor, marginBottom: 10 }}>SERVIÇOS</div>
        <table data-testid="pdf-itens" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginBottom: 18 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "#6E6E6E", fontSize: 11, textTransform: "uppercase", letterSpacing: ".04em" }}>
              <th style={{ padding: "8px 0", fontWeight: 700 }}>Serviço</th>
              <th style={{ padding: "8px 0", fontWeight: 700, textAlign: "center", width: 60 }}>Qtd.</th>
              <th style={{ padding: "8px 0", fontWeight: 700, textAlign: "right", width: 120 }}>Valor unit.</th>
              <th style={{ padding: "8px 0", fontWeight: 700, textAlign: "right", width: 120 }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((it, idx) => (
              <tr key={idx} style={{ borderTop: "1px solid #EEF0F3", verticalAlign: "top" }}>
                <td style={{ padding: "10px 12px 10px 0" }}>
                  <div style={{ fontWeight: 700 }}>{it.descricao}</div>
                  {it.servicos?.descricao && <div style={{ color: "#6E6E6E", fontSize: 11.5, marginTop: 3 }}>{it.servicos.descricao}</div>}
                  {it.servicos?.prazo_dias ? <div style={{ color: "#8C8C8C", fontSize: 11, marginTop: 3 }}>Prazo estimado: {it.servicos.prazo_dias} dias</div> : null}
                </td>
                <td style={{ padding: "10px 0", textAlign: "center" }}>{it.quantidade}</td>
                <td style={{ padding: "10px 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{brl(Number(it.valor_unit))}{ehRecorrente(it) ? "/mês" : ""}</td>
                <td style={{ padding: "10px 0", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>{brl(Number(it.valor_total))}{ehRecorrente(it) ? "/mês" : ""}</td>
              </tr>
            ))}
            {itens.length === 0 && (
              <tr>
                <td colSpan={4} style={{ padding: "10px 0", color: "#A33F36" }}>Esta proposta ainda não tem serviços.</td>
              </tr>
            )}
          </tbody>
        </table>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignSelf: "flex-end", width: 300, fontSize: 12.5, marginBottom: 18 }}>
          <LinhaValor label="Subtotal" valor={brl(valores.subtotal)} />
          {valores.desconto > 0 && <LinhaValor label="Desconto" valor={`− ${brl(valores.desconto)}`} />}
        </div>

        {temContabil(proposta) && (
          <>
            <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: ".04em", color: cor, marginBottom: 10 }}>O QUE ESTÁ INCLUÍDO NA ASSESSORIA CONTÁBIL</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20, marginBottom: 24, fontSize: 12.5 }}>
              <Coluna cor={cor} titulo="Contábil" itens={["Escrituração contábil completa", "Balancetes mensais entregues ao cliente", "Balanço patrimonial e demonstrações obrigatórias"]} />
              <Coluna cor={cor} titulo="Fiscal e tributário" itens={["Apuração dos tributos do regime da empresa", "Envio das guias dentro do prazo", "Escrituração fiscal obrigatória"]} />
              <Coluna cor={cor} titulo="Departamento pessoal" itens={["Folha de pagamento e pró-labore", "Admissões, férias e rescisões", "Guias de encargos sociais"]} />
            </div>
          </>
        )}

        <div data-testid="pdf-total" style={{ background: cor, color: "#fff", borderRadius: 10, padding: "18px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 22 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", opacity: 0.8 }}>{valores.mensal > 0 && valores.unico === 0 ? "INVESTIMENTO MENSAL" : "INVESTIMENTO TOTAL"}</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{brl(valores.total)}</div>
          </div>
          {valores.parcelas > 1 && (
            <div style={{ fontSize: 13, opacity: 0.9, textAlign: "right" }}>
              {valores.parcelas}× de {brl(valores.valorParcela)}
              <br />
              sem juros
            </div>
          )}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: ".04em", color: cor, marginBottom: 10 }}>CONDIÇÕES COMERCIAIS</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginBottom: 20 }}>
          <tbody>
            <LinhaCondicao label="Pagamento" valor={textoPagamento(proposta, brl)} />
            <LinhaCondicao label="Início dos serviços" valor="Após o aceite desta proposta e o envio dos documentos." />
            <LinhaCondicao label="Taxas de órgãos" valor="Taxas cobradas por Junta Comercial, Prefeitura e outros órgãos não estão incluídas, salvo quando indicado." />
            {proposta.observacoes && <LinhaCondicao label="Observações" valor={proposta.observacoes} />}
          </tbody>
        </table>

        <div style={{ borderLeft: `3px solid ${cor}`, paddingLeft: 12, marginBottom: 16 }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", color: "#6E6E6E" }}>Validade desta proposta</span>{" "}
          <span style={{ fontSize: 13, fontWeight: 700 }}>{validade}</span>
        </div>
        <div style={{ fontSize: 11, color: "#8C8C8C", lineHeight: 1.5, marginBottom: "auto" }}>
          A {escritorio.nome} responsabiliza-se pelo sigilo das informações a que tiver acesso, nos termos da Lei nº 13.709/2018 (LGPD).
        </div>

        <div style={{ borderTop: "1px solid #E2E2E2", paddingTop: 14, display: "flex", justifyContent: "space-between", gap: 16, fontSize: 11, color: "#8C8C8C" }}>
          <div>{identificacao}</div>
          <div>{contatos}</div>
        </div>
      </div>
    </div>
  );
}

// Logo enviado em Configurações; sem logo, cai para as iniciais do nome.
function Marca({ escritorio, cor, grande }) {
  const iniciais = (escritorio.nome || "OL")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const lado = grande ? 54 : 30;
  return (
    <div data-testid={grande ? "pdf-marca-capa" : "pdf-marca"} style={{ display: "flex", alignItems: "center", gap: grande ? 14 : 8, flexShrink: 0 }}>
      {escritorio.logoUrl ? (
        <img src={escritorio.logoUrl} alt={escritorio.nome} style={{ height: grande ? 64 : 34, maxWidth: grande ? 220 : 120, objectFit: "contain", background: grande ? "#fff" : "transparent", borderRadius: 4, padding: grande ? 6 : 0 }} />
      ) : (
        <div style={{ width: lado, height: lado, background: grande ? "#fff" : cor, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", color: grande ? cor : "#fff", fontSize: grande ? 20 : 12, fontWeight: 800 }}>{iniciais}</div>
      )}
      {(grande || !escritorio.logoUrl) && <div style={{ fontSize: grande ? 17 : 12.5, fontWeight: 700 }}>{escritorio.nome}</div>}
    </div>
  );
}

function LinhaValor({ label, valor }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontVariantNumeric: "tabular-nums" }}>
      <span style={{ color: "#6E6E6E" }}>{label}</span>
      <span style={{ fontWeight: 700 }}>{valor}</span>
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

function Coluna({ titulo, itens, cor = "#0A4D9E" }) {
  return (
    <div>
      <div style={{ fontSize: 11.5, fontWeight: 800, borderBottom: `2px solid ${cor}`, paddingBottom: 6, marginBottom: 8 }}>{titulo}</div>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
        {itens.map((it) => (
          <li key={it} style={{ display: "flex", gap: 8 }}>
            <span style={{ width: 4, height: 4, background: cor, marginTop: 6, flexShrink: 0 }} />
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
