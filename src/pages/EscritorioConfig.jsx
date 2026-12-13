import { useEffect, useRef, useState } from "react";
import { Page, Card, Field, inputStyle, PrimaryButton, SecondaryButton } from "../components/ui.jsx";
import { TrackedInput, Tracked } from "../components/Tracked.jsx";
import { useApp } from "../context/AppContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { track } from "../lib/analytics.js";
import { buscarEscritorioReal, salvarEscritorioReal, ESCRITORIO_VAZIO } from "../lib/data.js";
import { reduzirLogo } from "../lib/logo.js";

const CORES = ["#0A4D9E", "#123A5C", "#1F6F5C", "#2E2A26"];
const CHAVE_ONBOARDING = "guia_passo_escritorio";

// Dados do escritório que saem no PDF da proposta: logo, nome, CNPJ,
// contato, endereço e cor. Antes só nome e cor existiam aqui, e ficavam
// apenas na memória do navegador — o PDF mostrava "OL" no lugar do logo e
// "a confirmar" no CNPJ, telefone e endereço.
export default function EscritorioConfig() {
  const { setEscritorio } = useApp();
  const { avisar } = useToast();
  const [form, setForm] = useState(ESCRITORIO_VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const arquivoRef = useRef(null);

  useEffect(() => {
    buscarEscritorioReal().then((res) => {
      setForm(res.dados);
      setCarregando(false);
      if (!res.ok) setErro("Não consegui ler os dados salvos. Se você salvar agora, eles serão gravados de novo.");
    });
  }, []);

  const campo = (chave) => (e) => setForm((f) => ({ ...f, [chave]: e.target.value }));
  const campoEndereco = (chave) => (e) => setForm((f) => ({ ...f, endereco: { ...f.endereco, [chave]: e.target.value } }));

  const escolherLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro("");
    try {
      const logoUrl = await reduzirLogo(file);
      setForm((f) => ({ ...f, logoUrl }));
      track("escritorio_logo_escolhido", { tipo: file.type });
    } catch (err) {
      setErro(err.message);
    }
  };

  const salvar = async () => {
    setSalvando(true);
    setErro("");
    const res = await salvarEscritorioReal(form);
    setSalvando(false);
    if (!res.ok) {
      setErro(res.motivo);
      return;
    }
    setForm(res.dados);
    setEscritorio((s) => ({ ...s, ...res.dados }));
    try {
      localStorage.setItem(CHAVE_ONBOARDING, "1");
    } catch {
      // ignora — só afeta o guia de primeiro acesso
    }
    avisar("Dados do escritório salvos. Eles já aparecem nas propostas.");
  };

  if (carregando) {
    return (
      <Page style={{ maxWidth: 640 }}>
        <Card>Carregando…</Card>
      </Page>
    );
  }

  return (
    <Page style={{ maxWidth: 640 }}>
      <Card style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: 13, color: "#6B7480" }}>Esses dados aparecem no PDF de toda proposta.</div>

        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div
            data-testid="logo-preview"
            style={{ width: 96, height: 96, border: "1px dashed #CBD2DB", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F8FA", overflow: "hidden", flexShrink: 0 }}
          >
            {form.logoUrl ? (
              <img src={form.logoUrl} alt="Logo do escritório" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
            ) : (
              <span style={{ fontSize: 11.5, color: "#98A0AC", textAlign: "center", padding: 6 }}>sem logo</span>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ fontSize: 11.5, color: "#6B7480", letterSpacing: ".03em", textTransform: "uppercase" }}>Logo</span>
            <div style={{ display: "flex", gap: 8 }}>
              <SecondaryButton tag="escritorio_logo_enviar" onClick={() => arquivoRef.current?.click()}>
                {form.logoUrl ? "Trocar logo" : "Enviar logo"}
              </SecondaryButton>
              {form.logoUrl && (
                <SecondaryButton tag="escritorio_logo_remover" onClick={() => setForm((f) => ({ ...f, logoUrl: null }))}>
                  Remover
                </SecondaryButton>
              )}
            </div>
            <span style={{ fontSize: 11.5, color: "#98A0AC" }}>PNG com fundo transparente fica melhor.</span>
            <input ref={arquivoRef} data-testid="logo-input" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={escolherLogo} style={{ display: "none" }} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <Field label="Nome do escritório">
            <TrackedInput tag="escritorio_nome" name="nome" style={inputStyle} value={form.nome} onChange={campo("nome")} />
          </Field>
          <Field label="Razão social">
            <TrackedInput tag="escritorio_razao" name="razaoSocial" style={inputStyle} value={form.razaoSocial} onChange={campo("razaoSocial")} />
          </Field>
          <Field label="CNPJ">
            <TrackedInput tag="escritorio_cnpj" name="cnpj" style={inputStyle} value={form.cnpj} onChange={campo("cnpj")} />
          </Field>
          <Field label="Telefone / WhatsApp">
            <TrackedInput tag="escritorio_telefone" name="telefone" style={inputStyle} value={form.telefone} onChange={campo("telefone")} />
          </Field>
          <Field label="E-mail">
            <TrackedInput tag="escritorio_email" name="email" style={inputStyle} value={form.email} onChange={campo("email")} />
          </Field>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
          <Field label="Rua">
            <TrackedInput tag="escritorio_logradouro" name="logradouro" style={inputStyle} value={form.endereco.logradouro} onChange={campoEndereco("logradouro")} />
          </Field>
          <Field label="Número">
            <TrackedInput tag="escritorio_numero" name="numero" style={inputStyle} value={form.endereco.numero} onChange={campoEndereco("numero")} />
          </Field>
          <Field label="Bairro">
            <TrackedInput tag="escritorio_bairro" name="bairro" style={inputStyle} value={form.endereco.bairro} onChange={campoEndereco("bairro")} />
          </Field>
          <Field label="CEP">
            <TrackedInput tag="escritorio_cep" name="cep" style={inputStyle} value={form.endereco.cep} onChange={campoEndereco("cep")} />
          </Field>
          <Field label="Cidade">
            <TrackedInput tag="escritorio_municipio" name="municipio" style={inputStyle} value={form.endereco.municipio} onChange={campoEndereco("municipio")} />
          </Field>
          <Field label="UF">
            <TrackedInput tag="escritorio_uf" name="uf" style={inputStyle} maxLength={2} value={form.endereco.uf} onChange={campoEndereco("uf")} />
          </Field>
        </div>

        <div>
          <span style={{ fontSize: 11.5, color: "#6B7480", letterSpacing: ".03em", textTransform: "uppercase" }}>Cor da proposta</span>
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            {CORES.map((c) => (
              <Tracked
                key={c}
                as="div"
                tag="escritorio_cor"
                data={{ cor: c }}
                onClick={() => setForm((f) => ({ ...f, corPrimaria: c }))}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 7,
                  background: c,
                  cursor: "pointer",
                  border: form.corPrimaria === c ? "2px solid #14181F" : "2px solid transparent",
                }}
              />
            ))}
          </div>
        </div>

        {erro && <div style={{ fontSize: 12.5, color: "#A33F36", background: "#FBEDEC", borderRadius: 8, padding: "8px 10px" }}>{erro}</div>}

        <PrimaryButton tag="escritorio_salvar" onClick={salvando ? undefined : salvar} style={{ alignSelf: "flex-start" }}>
          {salvando ? "Salvando…" : "Salvar"}
        </PrimaryButton>
      </Card>
    </Page>
  );
}
