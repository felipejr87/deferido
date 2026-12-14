// Testes do tour guiado do primeiro acesso: passos, memória por pessoa,
// posição do cartão e o conteúdo do cartão. Rodam sem banco e sem
// navegador (`npm test`), como os demais.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

let vite, lib, comp, ctx, router;

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "silent" });
  lib = await vite.ssrLoadModule("/src/lib/tour.js");
  comp = await vite.ssrLoadModule("/src/components/TourGuiado.jsx");
  ctx = await vite.ssrLoadModule("/src/context/AppContext.jsx");
  router = await import("react-router-dom");
});
after(async () => vite && (await vite.close()));

function armazenamentoFalso() {
  const dados = new Map();
  return { getItem: (k) => (dados.has(k) ? dados.get(k) : null), setItem: (k, v) => dados.set(k, String(v)) };
}

test("todo elemento que o tour destaca existe no layout", () => {
  const layout = readFileSync(new URL("../src/components/Layout.jsx", import.meta.url), "utf8");
  for (const p of lib.PASSOS_TOUR.filter((p) => p.alvo)) {
    const direto = layout.includes(`data-tour="${p.alvo}"`);
    const doMenu = p.alvo.startsWith("nav-") && layout.includes("data-tour={`nav-${n.key}`}") && layout.includes(`key: "${p.alvo.slice(4)}"`);
    assert.ok(direto || doMenu, `faltou data-tour="${p.alvo}" no Layout`);
  }
});

test("o tour começa com boas-vindas, termina com o fecho e passa pelas 5 áreas", () => {
  const ids = lib.PASSOS_TOUR.map((p) => p.id);
  assert.equal(ids[0], "boas-vindas");
  assert.equal(ids.at(-1), "fim");
  assert.ok(lib.PASSOS_TOUR.at(-1).final);
  for (const area of ["nav-inicio", "nav-processos", "nav-clientes", "nav-financeiro", "acao-principal"]) {
    assert.ok(lib.PASSOS_TOUR.some((p) => p.alvo === area), area);
  }
});

test("no celular o passo da busca não fala de atalho de teclado", () => {
  const busca = lib.passosParaTela(lib.PASSOS_TOUR, true).find((p) => p.id === "busca");
  assert.ok(!busca.texto.includes("Ctrl"));
  const buscaPc = lib.passosParaTela(lib.PASSOS_TOUR, false).find((p) => p.id === "busca");
  assert.ok(buscaPc.texto.includes("Ctrl+K"));
});

test("cada pessoa vê o tour uma vez, guardado por usuário", () => {
  const mem = armazenamentoFalso();
  const ana = { usuarioId: "u-ana", email: "ana@x.com" };
  const bia = { usuarioId: "u-bia", email: "bia@x.com" };
  assert.equal(lib.tourJaVisto(ana, mem), false);
  lib.marcarTourVisto(ana, "pulado", mem);
  assert.equal(lib.tourJaVisto(ana, mem), true);
  assert.equal(lib.tourJaVisto(bia, mem), false);
  assert.match(lib.chaveTour(ana), /^deferido:tour:v1:u-ana$/);
});

test("se o navegador não deixa guardar, o tour não reabre a cada tela", () => {
  const quebrado = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
  assert.equal(lib.tourJaVisto({ usuarioId: "x" }, quebrado), true);
  assert.doesNotThrow(() => lib.marcarTourVisto({ usuarioId: "x" }, "concluido", quebrado));
});

const TELA = { largura: 1280, altura: 800 };
const CARTAO = { largura: 330, altura: 200 };
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });

test("item da barra lateral: cartão à direita", () => {
  const p = lib.posicaoCartao(rect(10, 100, 196, 40), CARTAO, TELA);
  assert.equal(p.lado, "direita");
  assert.ok(p.left >= 206);
});

test("botão no canto de cima à direita: cartão embaixo e dentro da tela", () => {
  const p = lib.posicaoCartao(rect(1150, 15, 120, 36), CARTAO, TELA);
  assert.equal(p.lado, "baixo");
  assert.ok(p.left + CARTAO.largura <= TELA.largura - 14);
});

test("aba do celular no rodapé: cartão em cima", () => {
  const celular = { largura: 390, altura: 780 };
  const p = lib.posicaoCartao(rect(0, 730, 78, 50), { largura: 362, altura: 190 }, celular);
  assert.equal(p.lado, "cima");
  assert.ok(p.top + 190 <= 730);
  assert.ok(p.left >= 14);
});

test("sem elemento destacado: cartão centralizado", () => {
  const p = lib.posicaoCartao(null, CARTAO, TELA);
  assert.equal(p.lado, "centro");
  assert.equal(p.left, Math.round((TELA.largura - CARTAO.largura) / 2));
});

function cartao(indice) {
  const passo = lib.PASSOS_TOUR[indice];
  return renderToStaticMarkup(
    h(router.MemoryRouter, null, h(ctx.AppProvider, null, h(comp.CartaoTour, { passo, indice, total: lib.PASSOS_TOUR.length, onProximo() {}, onVoltar() {}, onPular() {}, onIrEscritorio() {} }))),
  );
}

test("cartão de boas-vindas: começar ou agora não, sem voltar", () => {
  const html = cartao(0);
  assert.match(html, /Bem-vindo ao Deferido/);
  assert.match(html, /Começar o tour/);
  assert.match(html, /Agora não/);
  assert.doesNotMatch(html, /Voltar/);
  assert.match(html, /role="dialog"/);
});

test("cartão do meio mostra passo, voltar, pular e próximo", () => {
  const html = cartao(3);
  assert.match(html, /Passo 3 de 7/);
  assert.match(html, /Voltar/);
  assert.match(html, /Pular tour/);
  assert.match(html, /Próximo/);
});

test("último passo antes do fecho diz concluir; o fecho leva aos dados do escritório", () => {
  assert.match(cartao(lib.PASSOS_TOUR.length - 2), /Concluir/);
  const fim = cartao(lib.PASSOS_TOUR.length - 1);
  assert.match(fim, /Tudo pronto/);
  assert.match(fim, /Completar dados do escritório/);
  assert.match(fim, /Fechar/);
  assert.doesNotMatch(fim, /Pular tour/);
});
