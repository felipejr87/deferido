import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CATS, brl } from "../data/mock.js";
import { useApp } from "../context/AppContext.jsx";
import { useFeature } from "../context/FeatureContext.jsx";
import { Tracked, TrackedInput } from "../components/Tracked.jsx";
import { track } from "../lib/analytics.js";
import { buscarCnpj } from "../lib/integracoes.js";
import { sugerirCnae } from "../data/cnae.js";
import { salvarPropostaReal } from "../lib/data.js";
import { supabaseConectado } from "../lib/supabaseClient.js";
import { SecondaryButton, Badge } from "../components/ui.jsx";
import { useIsMobile } from "../hooks/useIsMobile.js";
import { useAutoSave, IndicadorSalvamento } from "../hooks/useAutoSave.jsx";

const OPCOES_PARCELAS = [
  { value: "1", label: "À vista" },
  { value: "2", label: "2× sem juros" },
  { value: "3", label: "3× sem juros" },
  { value: "6", label: "6× sem juros" },
];

const TOKEN = "a7f3c1e908d2b45f";

export default function NovaProposta() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const {
    escritorio,
    catalogo,
    linhas,
    addItem,
    bumpItem,
    removeItem,
    desconto,
    setDesconto,
    parcelas,
    setParcelas,
    cliente,
    setCliente,
    subtotal,
    descontoNum,
    total,
    custos,
    margem,
    parcelasNum,
  } = useApp();

  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(null);
  const propostaIdRef = useRef(null);

  const mostrarMargem = useFeature("fase1_mostrar_margem");
  const whatsappOn = useFeature("fase1_whatsapp_share");
  const pdfOn = useFeature("fase1_pdf_proposta");
  const cnpjLookupOn = useFeature("e_cnpj_lookup");
  const cnpjAvancadoOn = useFeature("captura_cnpj_avancado");
  const cnaeSugestaoOn = useFeature("captura_cnae_sugestao");

  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [erroCnpj, setErroCnpj] = useState("");
  const [dadosCnpj, setDadosCnpj] = useState(null);
  const [atividade, setAtividade] = useState("");

  const ehCnpj = cliente.doc.replace(/\D/g, "").length === 14;
  const cnaeSugerido = cnaeSugestaoOn ? sugerirCnae(atividade) : null;

  const handleBuscarCnpj = async () => {
    setErroCnpj("");
    setBuscandoCnpj(true);
    const res = await buscarCnpj(cliente.doc);
    setBuscandoCnpj(false);
    if (!res.ok) {
      setErroCnpj(res.error);
      setDadosCnpj(null);
      return;
    }
    setCliente((s) => ({
      ...s,
      nome: res.data.razaoSocial || s.nome,
      email: res.data.email || s.email,
      tel: res.data.telefone || s.tel,
    }));
    if (cnpjAvancadoOn) setDadosCnpj(res.data);
    track("captura_cnpj_avancado_preenchido", { socios: res.data.socios?.length ?? 0, regime: res.data.regimeProvavel });
  };

  const margemCor = total > 0 && margem / total < 0.4 ? "var(--danger)" : "var(--success)";
  const parcelaTexto = parcelasNum > 1 ? `${parcelasNum}× de ${brl(total / parcelasNum)}` : "Pagamento à vista";

  // Abre o PDF numa aba nova (rota /propostas/:id/imprimir) depois de
  // gravar — antes o botão imprimia a própria tela de edição.
  // A aba é aberta já no clique (antes de esperar o banco) para o
  // navegador não bloquear como pop-up.
  const abrirPdf = async () => {
    const aba = window.open("", "_blank");
    const res = await gravar();
    if (res.skip || !res.ok) {
      aba?.close();
      setSalvo({ ok: false, motivo: res.motivo || motivoSemSalvar() });
      return null;
    }
    setSalvo(res);
    track("proposta_baixar_pdf", { numero: res.numero });
    const url = `/propostas/${res.id}/imprimir`;
    if (aba) aba.location.href = url;
    else window.open(url, "_blank");
    return res;
  };

  // WhatsApp não anexa arquivo por link: a conversa abre com o texto pronto
  // e o PDF fica no link "Ver PDF" logo abaixo dos botões. Antes a mensagem levava o link
  // da tela de demonstração (/propostas/publica), que não mostra a
  // proposta real.
  const enviarWhatsapp = async () => {
    const aba = window.open("", "_blank");
    const res = await gravar();
    if (res.skip || !res.ok) {
      aba?.close();
      setSalvo({ ok: false, motivo: res.motivo || motivoSemSalvar() });
      return;
    }
    setSalvo(res);
    track("proposta_enviar_whatsapp", { numero: res.numero, total });
    const primeiroNome = cliente.nome.trim().split(" ")[0] || "";
    const msg = encodeURIComponent(
      `Olá ${primeiroNome}! Segue a proposta ${res.numero} da ${escritorio.nome}, no valor de ${brl(total)}. Envio o PDF aqui em seguida.`,
    );
    const tel = cliente.tel.replace(/\D/g, "");
    const url = `https://wa.me/${tel ? "55" + tel : ""}?text=${msg}`;
    if (aba) aba.location.href = url;
    else window.open(url, "_blank", "noopener");
  };

  const motivoSemSalvar = () => {
    if (!supabaseConectado) return "Sem conexão com o banco. A proposta não foi salva.";
    if (linhas.length === 0) return "Adicione ao menos um serviço antes de salvar.";
    if (!cliente.nome.trim()) return "Preencha o nome do cliente antes de salvar.";
    return "Não foi possível salvar.";
  };

  const itemMock = linhas.find((l) => l.servico._mock);

  // Compartilhado pelo botão manual e pelo auto-save — os dois gravam na
  // MESMA proposta depois da primeira vez (propostaIdRef), nunca duas
  // linhas por causa de rascunho automático + clique manual.
  const gravar = async () => {
    if (!supabaseConectado || linhas.length === 0 || !cliente.nome.trim()) return { skip: true };
    if (itemMock) return { ok: false, motivo: `"${itemMock.servico.nome}" não está no catálogo real (dados de exemplo offline) — recarregue a página ou cadastre o serviço em Catálogo antes de salvar.` };
    const res = await salvarPropostaReal({ propostaId: propostaIdRef.current, cliente, linhas, subtotal, descontoNum, total, parcelasNum });
    if (res.ok && res.id) propostaIdRef.current = res.id;
    return res;
  };

  const salvarRascunho = async () => {
    track("proposta_salvar_rascunho", {});
    setSalvando(true);
    setSalvo(null);
    const res = await gravar();
    setSalvando(false);
    if (res.skip) {
      setSalvo({ ok: false, motivo: motivoSemSalvar() });
      return;
    }
    setSalvo(res);
  };

  // Parte 0.7: salva sozinho 2s depois da última mudança — o botão manual
  // continua existindo pra quem quer a confirmação explícita na hora.
  const autoSaveValor = { cliente, itens: linhas.map((l) => ({ id: l.id, qtd: l.qtd })), desconto, parcelas };
  const estadoAutoSave = useAutoSave(
    autoSaveValor,
    async () => {
      const res = await gravar();
      if (!res.skip && !res.ok) throw new Error(res.motivo);
    },
    { ativo: supabaseConectado && linhas.length > 0 && Boolean(cliente.nome.trim()) },
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0,1fr) 372px", gap: 0, alignItems: "start", minHeight: "100%" }}>
      <div style={{ minWidth: 0, padding: isMobile ? "16px 16px 24px 16px" : "24px 28px 40px 28px", display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Cliente</div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 12 }}>
            <Field label="Nome / razão social">
              <TrackedInput
                tag="cliente_nome_input"
                className="ol-input"
                style={inputStyle}
                value={cliente.nome}
                onChange={(e) => setCliente((c) => ({ ...c, nome: e.target.value }))}
              />
            </Field>
            <Field label="CPF / CNPJ">
              <div style={{ display: "flex", gap: 6 }}>
                <TrackedInput
                  tag="cliente_doc_input"
                  className="ol-input"
                  style={{ ...inputStyle, fontVariantNumeric: "tabular-nums" }}
                  value={cliente.doc}
                  onChange={(e) => setCliente((c) => ({ ...c, doc: e.target.value }))}
                />
                {cnpjLookupOn && ehCnpj && (
                  <SecondaryButton tag="cliente_buscar_cnpj" onClick={handleBuscarCnpj} style={{ whiteSpace: "nowrap", padding: "9px 12px" }}>
                    {buscandoCnpj ? "…" : "Buscar"}
                  </SecondaryButton>
                )}
              </div>
              {erroCnpj && <span style={{ fontSize: 11, color: "var(--danger)" }}>{erroCnpj}</span>}
            </Field>
            <Field label="WhatsApp">
              <TrackedInput
                tag="cliente_tel_input"
                className="ol-input"
                style={{ ...inputStyle, fontVariantNumeric: "tabular-nums" }}
                value={cliente.tel}
                onChange={(e) => setCliente((c) => ({ ...c, tel: e.target.value }))}
              />
            </Field>
            <Field label="E-mail">
              <TrackedInput
                tag="cliente_email_input"
                className="ol-input"
                style={inputStyle}
                value={cliente.email}
                onChange={(e) => setCliente((c) => ({ ...c, email: e.target.value }))}
              />
            </Field>
            {cnaeSugestaoOn && (
              <Field label="Atividade pretendida" hint="sugere CNAE por palavra-chave, sem IA">
                <TrackedInput
                  tag="cliente_atividade_input"
                  className="ol-input"
                  style={inputStyle}
                  placeholder="ex: comércio de roupas, cabeleireiro, consultoria em TI…"
                  value={atividade}
                  onChange={(e) => setAtividade(e.target.value)}
                />
                {cnaeSugerido && (
                  <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, fontFamily: "monospace", color: "var(--text-3)" }}>{cnaeSugerido.codigo}</span>
                    <span style={{ fontSize: 12.5 }}>{cnaeSugerido.descricao}</span>
                    {cnaeSugerido.permitidoMei ? (
                      <Badge bg="var(--success-soft)" fg="var(--success)">permitido MEI</Badge>
                    ) : (
                      <Badge bg="var(--danger-soft)" fg="var(--danger)">não permitido MEI</Badge>
                    )}
                  </div>
                )}
                {!cnaeSugerido && atividade.trim().length > 2 && (
                  <div style={{ marginTop: 6, fontSize: 11.5, color: "var(--text-4)" }}>Nenhum CNAE do recorte casou com esse termo — busque em Consulta de CNAE.</div>
                )}
              </Field>
            )}
          </div>

          {dadosCnpj && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border-soft)", display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 12, color: "var(--text-4)" }}>
                Preenchido automaticamente pela Receita (BrasilAPI)
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <Badge bg="var(--accent-soft)" fg="var(--accent)">{dadosCnpj.situacao}</Badge>
                {dadosCnpj.cnaePrincipal && <Badge bg="var(--surface-3)" fg="var(--text-3)">{dadosCnpj.cnaeCodigo} · {dadosCnpj.cnaePrincipal}</Badge>}
                <Badge bg="var(--surface-3)" fg="var(--text-3)">regime provável: {dadosCnpj.regimeProvavel}</Badge>
              </div>
              {dadosCnpj.socios?.length > 0 && (
                <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>
                  Sócios: {dadosCnpj.socios.map((s) => s.nome).join(", ")}
                </div>
              )}
              {dadosCnpj.endereco?.logradouro && (
                <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>
                  {dadosCnpj.endereco.logradouro}, {dadosCnpj.endereco.numero} — {dadosCnpj.endereco.municipio}/{dadosCnpj.endereco.uf}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: 18 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Catálogo de serviços</div>
            <div style={{ fontSize: 12, color: "var(--text-4)" }}>
              {catalogo.carregando ? "Carregando…" : "Clique para adicionar à proposta"}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
            {catalogo.servicos.map((s) => {
              const margemS = s.valor - s.custo;
              return (
                <Tracked
                  key={s.id}
                  as="div"
                  tag="catalogo_add_item"
                  data={{ servico_id: s.id, nome: s.nome }}
                  className="ol-catalogo-card"
                  onClick={() => addItem(s.id)}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "12px 13px",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 7,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span
                      style={{
                        fontSize: 12,
                        color: "var(--text-3)",
                        background: "var(--surface-3)",
                        padding: "2px 7px",
                        borderRadius: 4,
                      }}
                    >
                      {CATS[s.cat]}
                    </span>
                    <span style={{ fontSize: 10.5, color: "var(--text-4)" }}>{s.prazo ? `${s.prazo} dias` : "recorrente"}</span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 500 }}>{s.nome}</div>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 14, fontWeight: 600 }}>
                      {s.cobranca === "recorrente" ? `${brl(s.valor)}/mês` : brl(s.valor)}
                    </span>
                    <span style={{ fontSize: 11.5, color: "var(--text-4)" }}>
                      {s.custo ? `margem ${brl(margemS)}` : "sem custo externo"}
                    </span>
                  </div>
                </Tracked>
              );
            })}
          </div>
        </div>
      </div>

      <div
        style={{
          borderLeft: isMobile ? "none" : "1px solid var(--border)",
          borderTop: isMobile ? "1px solid var(--border)" : "none",
          background: "var(--surface)",
          padding: isMobile ? "20px 16px 32px 16px" : "24px 24px 40px 24px",
          minHeight: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{salvo?.ok ? `Proposta ${salvo.numero}` : "Nova proposta"}</div>
          {estadoAutoSave !== "ocioso" ? <IndicadorSalvamento estado={estadoAutoSave} /> : <div style={{ fontSize: 11.5, color: "var(--text-4)" }}>Rascunho</div>}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {linhas.map((l) => (
            <div key={l.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "11px 0", borderBottom: "1px solid var(--border-soft)" }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{l.servico.nome}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Tracked
                    as="div"
                    tag="item_qtd_menos"
                    data={{ servico_id: l.id }}
                    className="ol-stepper"
                    onClick={() => bumpItem(l.id, -1)}
                    style={stepperStyle}
                  >
                    −
                  </Tracked>
                  <div style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums", minWidth: 14, textAlign: "center" }}>
                    {l.qtd}
                  </div>
                  <Tracked
                    as="div"
                    tag="item_qtd_mais"
                    data={{ servico_id: l.id }}
                    className="ol-stepper"
                    onClick={() => bumpItem(l.id, 1)}
                    style={stepperStyle}
                  >
                    +
                  </Tracked>
                  <div style={{ fontSize: 12, color: "var(--text-4)" }}>× {brl(l.servico.valor)}</div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{brl(l.total)}</div>
                <Tracked
                  as="div"
                  tag="item_remover"
                  data={{ servico_id: l.id }}
                  className="ol-remover"
                  onClick={() => removeItem(l.id)}
                  style={{ fontSize: 11.5, color: "var(--text-4)", cursor: "pointer" }}
                >
                  remover
                </Tracked>
              </div>
            </div>
          ))}
        </div>

        {linhas.length === 0 && (
          <div style={{ border: "1px dashed var(--border)", borderRadius: 6, padding: "22px 14px", textAlign: "center", fontSize: 12.5, color: "var(--text-4)" }}>
            Nenhum serviço adicionado
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 9, paddingTop: 4 }}>
          <Row label="Subtotal" value={brl(subtotal)} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
            <span style={{ color: "var(--text-3)" }}>Desconto</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ color: "var(--text-4)", fontSize: 12.5 }}>R$</span>
              <TrackedInput
                tag="desconto_input"
                className="ol-input"
                style={{ width: 78, padding: "6px 9px", border: "1px solid var(--border)", borderRadius: 6, textAlign: "right", outline: "none", fontSize: 13, fontVariantNumeric: "tabular-nums" }}
                value={desconto}
                onChange={(e) => setDesconto(e.target.value)}
              />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
            <span style={{ color: "var(--text-3)" }}>Pagamento</span>
            <TrackedInput
              as="select"
              tag="parcelas_select"
              className="ol-select"
              style={{ padding: "6px 9px", border: "1px solid var(--border)", borderRadius: 6, background: "var(--surface)", outline: "none", fontSize: 13 }}
              value={parcelas}
              onChange={(e) => setParcelas(e.target.value)}
            >
              {OPCOES_PARCELAS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </TrackedInput>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", paddingTop: 11, borderTop: "1px solid var(--border)" }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Total</span>
            <span style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-.02em", fontVariantNumeric: "tabular-nums" }}>{brl(total)}</span>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "var(--text-4)", fontVariantNumeric: "tabular-nums" }}>{parcelaTexto}</div>
        </div>

        {mostrarMargem && (
          <div style={{ background: "var(--surface-2)", border: "1px solid var(--border-soft)", borderRadius: 6, padding: "12px 13px", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 12, color: "var(--text-4)" }}>Margem estimada</div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Custos de terceiros</span>
              <span style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}>− {brl(custos)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>Sobra real</span>
              <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: "tabular-nums", color: margemCor }}>{brl(margem)}</span>
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto", paddingTop: 8 }}>
          {whatsappOn && (
            <Tracked
              as="div"
              tag="enviar_whatsapp"
              className="ol-btn-primary"
              onClick={enviarWhatsapp}
              style={{ padding: 11, borderRadius: 6, background: "var(--accent)", color: "#fff", textAlign: "center", fontSize: 13, fontWeight: 500, cursor: "pointer" }}
            >
              Enviar por WhatsApp
            </Tracked>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <Tracked
              as="div"
              tag="salvar_rascunho"
              className="ol-btn-secondary"
              onClick={salvarRascunho}
              style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 6, textAlign: "center", fontSize: 12.5, cursor: "pointer", color: "var(--text-2)" }}
            >
              {salvando ? "Salvando…" : "Salvar rascunho"}
            </Tracked>
            {pdfOn && (
              <Tracked
                as="div"
                tag="baixar_pdf"
                className="ol-btn-secondary"
                onClick={abrirPdf}
                style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 6, textAlign: "center", fontSize: 12.5, cursor: "pointer" }}
              >
                Baixar PDF
              </Tracked>
            )}
          </div>
          {salvo && (
            <div style={{ fontSize: 12, color: salvo.ok ? "var(--success)" : "var(--danger)", background: salvo.ok ? "var(--success-soft)" : "var(--danger-soft)", borderRadius: 6, padding: "8px 10px" }}>
              {salvo.ok ? (
                <>
                  Proposta {salvo.numero} salva.{" "}
                  <a href={`/propostas/${salvo.id}/imprimir`} target="_blank" rel="noopener" style={{ color: "var(--success)", fontWeight: 600 }}>
                    Ver PDF
                  </a>
                </>
              ) : (
                salvo.motivo
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 11, color: "var(--text-4)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>{hint}</span>}
    </label>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
      <span style={{ color: "var(--text-3)" }}>{label}</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </div>
  );
}

const inputStyle = {
  padding: "9px 11px",
  border: "1px solid var(--border)",
  borderRadius: 6,
  background: "var(--surface)",
  outline: "none",
  fontSize: 13.5,
};

const stepperStyle = {
  width: 20,
  height: 20,
  border: "1px solid var(--border)",
  borderRadius: 4,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  fontSize: 13,
  color: "var(--text-3)",
};
