// Testes do acompanhamento de processo: tela interna, link do cliente,
// aviso por WhatsApp e conferência antes de protocolar. Rodam sem banco e
// sem navegador (`npm test`), como os da proposta em PDF.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

let vite, lib, tela, acomp, ctx, toast, router;

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "silent" });
  lib = await vite.ssrLoadModule("/src/lib/processo.js");
  tela = await vite.ssrLoadModule("/src/pages/Processo.jsx");
  acomp = await vite.ssrLoadModule("/src/pages/Acompanhamento.jsx");
  ctx = await vite.ssrLoadModule("/src/context/AppContext.jsx");
  toast = await vite.ssrLoadModule("/src/context/ToastContext.jsx");
  router = await import("react-router-dom");
});
after(async () => vite && (await vite.close()));

const HOJE = new Date("2026-12-13T15:00:00");

function processo(extra = {}) {
  return {
    id: "p1",
    numero: "#0087",
    servico: "Abertura ME / LTDA",
    status: "aguardando_docs",
    orgao: "Junta Comercial de SP",
    protocolo: "",
    prazoEstimado: "2026-12-20",
    atualizadoEm: "2026-12-07T10:00:00",
    token: "abc123",
    clienteNome: "Ricardo Menezes",
    cliente: {
      nome: "Ricardo Menezes",
      telefone: "(11) 98888-7777",
      endereco: { logradouro: "Rua A", numero: "10", cep: "09080-300" },
      socios: [{ nome: "Ricardo Menezes", cpf: "529.982.247-25" }],
      cnaePrincipal: "7319-0/02",
    },
    etapas: [
      { id: "e2", nome: "Contrato social", ordem: 1, concluida: false },
      { id: "e1", nome: "Consulta de viabilidade", ordem: 0, concluida: true, concluidaEm: "2026-12-05T10:00:00" },
      { id: "e3", nome: "Registro na Junta", ordem: 2, concluida: false },
    ],
    documentos: [
      { id: "d1", nome: "RG e CPF dos sócios", obrigatorio: true, recebido: true },
      { id: "d2", nome: "IPTU do imóvel da sede", obrigatorio: true, recebido: false },
      { id: "d3", nome: "Foto da fachada", obrigatorio: false, recebido: false },
    ],
    eventos: [
      { id: "v1", tipo: "criado", descricao: "Processo aberto.", visivelCliente: true, criadoEm: "2026-12-04T09:00:00" },
      { id: "v2", tipo: "nota", descricao: "Cliente enrolado com o IPTU.", visivelCliente: false, criadoEm: "2026-12-07T10:00:00" },
    ],
    ...extra,
  };
}

test("situação diz quem precisa agir, há quantos dias parou e o atraso", () => {
  const s = lib.situacaoProcesso(processo(), HOJE);
  assert.equal(s.feitas, 1);
  assert.equal(s.total, 3);
  assert.equal(s.atual.nome, "Contrato social", "segue a ordem, não a posição no array");
  assert.equal(s.quemAge, "cliente");
  assert.equal(s.diasParado, 6);
  assert.equal(s.parado, true);
  assert.equal(s.atrasado, false);
  assert.match(s.motivoCliente, /Falta você enviar: IPTU do imóvel da sede/);
  assert.doesNotMatch(s.motivoCliente, /fachada/, "documento opcional não trava");

  const orgao = lib.situacaoProcesso(processo({ status: "aguardando_orgao", protocolo: "JCSP-1", prazoEstimado: "2026-12-10" }), HOJE);
  assert.equal(orgao.quemAge, "orgao");
  assert.match(orgao.motivoCliente, /Junta Comercial de SP, protocolo JCSP-1/);
  assert.equal(orgao.diasAtraso, 3);

  const fim = lib.situacaoProcesso(processo({ status: "concluido", prazoEstimado: "2026-12-01" }), HOJE);
  assert.equal(fim.quemAge, null);
  assert.equal(fim.atrasado, false, "concluído não conta atraso");
});

test("aviso de etapa e cobrança saem prontos para o WhatsApp", () => {
  const p = processo();
  const etapas = p.etapas.map((e) => (e.id === "e2" ? { ...e, concluida: true } : e));
  const msg = lib.mensagemEtapaConcluida({ proc: { ...p, etapas }, etapa: p.etapas[0], escritorioNome: "Open Legaliza", link: "https://x/acompanhar/abc123" });
  assert.match(msg, /^Olá Ricardo!/);
  assert.match(msg, /concluímos a etapa "Contrato social"/);
  assert.match(msg, /Agora seguimos para: Registro na Junta/);
  assert.match(msg, /ainda precisamos de: IPTU do imóvel da sede/);
  assert.match(msg, /https:\/\/x\/acompanhar\/abc123/);
  assert.match(msg, /Equipe Open Legaliza$/);

  const cobranca = lib.mensagemCobrarDocumentos({ proc: p, escritorioNome: "Open Legaliza", link: "" });
  assert.match(cobranca, /• IPTU do imóvel da sede/);
  assert.doesNotMatch(cobranca, /RG e CPF/);

  const url = lib.linkWhatsapp("(11) 98888-7777", "Olá & tchau");
  assert.equal(url, "https://wa.me/5511988887777?text=Ol%C3%A1%20%26%20tchau");
  assert.equal(lib.linkWhatsapp("", "oi"), "https://wa.me/?text=oi");
});

test("conferência pega CPF errado, endereço incompleto e documento faltando", () => {
  assert.equal(lib.cpfValido("529.982.247-25"), true);
  assert.equal(lib.cpfValido("529.982.247-26"), false);
  assert.equal(lib.cpfValido("111.111.111-11"), false);

  const bom = lib.conferenciaAutomatica(processo({ documentos: [{ id: "d", nome: "RG", obrigatorio: true, recebido: true }] }));
  assert.ok(bom.every((a) => a.ok), JSON.stringify(bom));

  const ruim = lib.conferenciaAutomatica(
    processo({ cliente: { socios: [{ nome: "Paula", cpf: "123.456.789-00" }], endereco: { logradouro: "Rua A" }, cnaePrincipal: "" } }),
  );
  const textos = ruim.filter((a) => !a.ok).map((a) => a.texto).join(" | ");
  assert.match(textos, /Falta 1 documento obrigatório: IPTU/);
  assert.match(textos, /CPF com erro de digitação: Paula/);
  assert.match(textos, /CNAE principal não preenchido/);
  assert.match(textos, /Endereço da sede incompleto/);

  const marcados = lib.ITENS_CONFERENCIA.map((i) => i.id);
  const resumo = lib.resumoConferencia(processo({ documentos: [] }), marcados);
  assert.equal(resumo.completa, true);
  const desc = lib.descricaoConferencia(["capital", "taxas"], resumo);
  assert.deepEqual(lib.marcadosDoHistorico([{ tipo: "conferencia", descricao: desc, criadoEm: "2026-12-13" }]), ["capital", "taxas"]);
});

function renderTela(proc) {
  return renderToStaticMarkup(
    h(router.MemoryRouter, null, h(toast.ToastProvider, null, h(ctx.AppProvider, null, h(tela.ProcessoTela, { numero: "0087", proc, setProc: () => {} })))),
  );
}

test("tela interna mostra o processo real, parado, cobrança e conferência", () => {
  const html = renderTela(processo({ atualizadoEm: new Date(Date.now() - 6 * 86400000).toISOString() }));
  assert.match(html, /Ricardo Menezes/);
  assert.match(html, /#0087 · Abertura ME \/ LTDA/);
  assert.match(html, /Parado há 6 dias/);
  assert.match(html, /Esperando IPTU do imóvel da sede do cliente/);
  assert.match(html, /Cobrar no WhatsApp/);
  assert.match(html, /1 de 3 concluídas/);
  assert.match(html, /Conferência antes de protocolar/);
  assert.match(html, /Objeto social descreve as atividades dos CNAEs/);
  assert.match(html, /Cliente enrolado com o IPTU/, "nota interna aparece só aqui");
  assert.match(html, /Mandar link de acompanhamento/);
  assert.doesNotMatch(html, /demonstração/);
});

test("página do cliente explica a espera, esconde notas internas e mostra o atraso", () => {
  const p = processo({ status: "aguardando_orgao", protocolo: "JCSP-1", prazoEstimado: "2026-01-01" });
  const esc = { nome: "Open Legaliza", telefone: "(11) 4000-0000", corPrimaria: "#1F6F5C", logoUrl: null };
  const html = renderToStaticMarkup(h(acomp.AcompanhamentoCliente, { proc: p, escritorio: esc }));
  assert.match(html, /Olá, Ricardo/);
  assert.match(html, /Em análise no órgão/);
  assert.match(html, /protocolo JCSP-1/);
  assert.match(html, /A previsão era 01 jan e já passou/);
  assert.match(html, /O que precisamos de você/);
  assert.match(html, /Processo aberto\./);
  assert.doesNotMatch(html, /enrolado/, "nota interna nunca chega ao cliente");
  assert.match(html, /wa\.me\/551140000000/);
});
