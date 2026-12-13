// Testes da primeira versão da proposta em PDF. Rodam sem banco e sem
// navegador: `npm test`. O componente JSX é carregado pelo próprio Vite
// (ssrLoadModule) e renderizado em HTML com react-dom/server.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

let vite;
let pdf;
let view;
let logo;
let data;

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "silent" });
  pdf = await vite.ssrLoadModule("/src/lib/propostaPdf.js");
  view = await vite.ssrLoadModule("/src/pages/PropostaImprimir.jsx");
  logo = await vite.ssrLoadModule("/src/lib/logo.js");
  data = await vite.ssrLoadModule("/src/lib/data.js");
});
after(async () => vite && (await vite.close()));

const brl = (n) => "R$ " + Number(n).toFixed(2);

const propostaAbertura = {
  numero: 42,
  cliente_nome: "Maria Silva Modas LTDA",
  cliente_doc: "12.345.678/0001-90",
  cliente_email: "maria@exemplo.com",
  cliente_telefone: "(11) 99999-0000",
  criado_em: "2026-12-13T10:00:00Z",
  validade: "2026-12-28",
  subtotal: 2300,
  desconto: 100,
  total: 2200,
  parcelas: 2,
  proposta_itens: [
    { descricao: "Alvará de funcionamento", quantidade: 1, valor_unit: 500, valor_total: 500, ordem: 1, servicos: { categoria: "alvara", tipo_cobranca: "pontual", prazo_dias: 30 } },
    { descricao: "Abertura de LTDA", quantidade: 1, valor_unit: 1800, valor_total: 1800, ordem: 0, servicos: { categoria: "abertura", tipo_cobranca: "pontual", prazo_dias: 15, descricao: "Contrato social, Junta e CNPJ" } },
  ],
  leads: null,
};

const escritorio = {
  nome: "Open Legaliza",
  razaoSocial: "Open Legaliza Corporate Services LTDA",
  cnpj: "11.222.333/0001-44",
  telefone: "(11) 4000-0000",
  email: "contato@openlegaliza.com.br",
  endereco: { municipio: "Santo André", uf: "SP" },
  enderecoTexto: "Santo André/SP",
  logoUrl: "data:image/png;base64,AAAA",
  corPrimaria: "#1F6F5C",
};

test("título usa o serviço único ou a categoria comum", () => {
  assert.equal(pdf.tituloDaProposta({ proposta_itens: [propostaAbertura.proposta_itens[1]] }), "Abertura de LTDA");
  const doisContabeis = { proposta_itens: [{ descricao: "A", servicos: { categoria: "contabil" } }, { descricao: "B", servicos: { categoria: "contabil" } }] };
  assert.equal(pdf.tituloDaProposta(doisContabeis), "Assessoria contábil e fiscal");
  assert.equal(pdf.tituloDaProposta(propostaAbertura), "Serviços de legalização empresarial");
});

test("valores separam único e mensal e calculam parcela", () => {
  const v = pdf.resumoValores(propostaAbertura);
  assert.equal(v.unico, 2300);
  assert.equal(v.mensal, 0);
  assert.equal(v.total, 2200);
  assert.equal(v.valorParcela, 1100);
  assert.equal(pdf.textoPagamento(propostaAbertura, brl), "2× de R$ 1100.00 sem juros, por boleto ou PIX.");
  const mensal = { total: 450, parcelas: 1, proposta_itens: [{ valor_total: 450, servicos: { tipo_cobranca: "recorrente" } }] };
  assert.equal(pdf.textoPagamento(mensal, brl), "R$ 450.00 por mês, por boleto ou PIX.");
});

test("PDF lista os serviços reais, na ordem, com logo, cor e dados do escritório", () => {
  const html = renderToStaticMarkup(createElement(view.PropostaPdf, { proposta: propostaAbertura, escritorio, onVoltar: () => {} }));
  assert.ok(html.includes("Abertura de LTDA"));
  assert.ok(html.includes("Alvará de funcionamento"));
  assert.ok(html.indexOf("Abertura de LTDA") < html.indexOf("Alvará de funcionamento"), "itens fora de ordem");
  assert.ok(html.includes("Contrato social, Junta e CNPJ"));
  assert.ok(html.includes('src="data:image/png;base64,AAAA"'), "logo não aparece");
  assert.ok(html.includes("#1F6F5C"), "cor do escritório não aplicada");
  assert.ok(html.includes("CNPJ 11.222.333/0001-44"));
  assert.ok(html.includes("contato@openlegaliza.com.br"));
  assert.ok(html.includes("Santo André, "));
  assert.ok(html.includes("28/12/2026"), "validade não aparece");
  assert.ok(html.includes("PROPOSTA DE SERVIÇO Nº 0042"));
  // Não pode mais sair o texto fixo de contabilidade numa proposta de abertura.
  assert.ok(!html.includes("Assessoria contábil e fiscal"));
  assert.ok(!html.includes("Departamento pessoal"));
  assert.ok(!html.includes("a confirmar"));
  assert.ok(!html.includes("Faltam dados do escritório"));
});

test("PDF sem logo nem CNPJ mostra iniciais e o aviso para completar", () => {
  const semDados = { ...escritorio, logoUrl: null, cnpj: "", telefone: "", email: "" };
  const html = renderToStaticMarkup(createElement(view.PropostaPdf, { proposta: propostaAbertura, escritorio: semDados, onVoltar: () => {} }));
  assert.ok(html.includes(">OL<"), "iniciais não aparecem");
  assert.ok(html.includes("Faltam dados do escritório"));
  assert.ok(!html.includes("CNPJ "), "não deve imprimir CNPJ vazio");
});

test("proposta contábil mostra o bloco do que está incluído", () => {
  const contabil = { ...propostaAbertura, proposta_itens: [{ descricao: "Contabilidade mensal", quantidade: 1, valor_unit: 450, valor_total: 450, servicos: { categoria: "contabil", tipo_cobranca: "recorrente" } }], subtotal: 450, desconto: 0, total: 450, parcelas: 1 };
  const html = renderToStaticMarkup(createElement(view.PropostaPdf, { proposta: contabil, escritorio, onVoltar: () => {} }));
  assert.ok(html.includes("O QUE ESTÁ INCLUÍDO NA ASSESSORIA CONTÁBIL"));
  assert.ok(html.includes("INVESTIMENTO MENSAL"));
  assert.ok(html.includes("/mês"));
});

test("logo é reduzido mantendo a proporção", () => {
  assert.deepEqual(logo.medidasReduzidas(1920, 1080), { largura: 480, altura: 270 });
  assert.deepEqual(logo.medidasReduzidas(200, 100), { largura: 200, altura: 100 });
});

test("proposta nova vale 15 dias e endereço vira uma linha", () => {
  assert.equal(data.validadePadrao(new Date("2026-12-13T12:00:00")), "2026-12-28");
  assert.equal(
    data.enderecoEmTexto({ logradouro: "Rua A", numero: "10", bairro: "Centro", municipio: "Santo André", uf: "SP", cep: "09000-000" }),
    "Rua A, 10 · Centro · Santo André/SP · CEP 09000-000",
  );
  assert.equal(data.enderecoEmTexto({}), null);
});
