// Tour guiado do primeiro acesso: os passos, onde fica guardado que a
// pessoa já viu, e a conta de onde o cartão aparece na tela.
//
// Tudo aqui é puro (sem React, sem DOM além do localStorage opcional) para
// poder ser testado em `npm test` sem navegador.

export const VERSAO_TOUR = "v1";

// alvo: valor do atributo data-tour do elemento destacado (null = cartão no
// centro, sem destaque). rota: tela que o tour abre antes de destacar.
// textoCelular: troca o texto quando a tela é estreita (sem barra lateral,
// sem atalho de teclado).
export const PASSOS_TOUR = [
  {
    id: "boas-vindas",
    alvo: null,
    titulo: "Bem-vindo ao Deferido",
    texto:
      "Em menos de um minuto você conhece o caminho do trabalho: proposta, processo e o cliente acompanhando tudo pelo celular.",
  },
  {
    id: "hoje",
    alvo: "nav-inicio",
    rota: "/inicio",
    titulo: "Painel: o que precisa de você",
    texto:
      "Comece o dia por aqui. Prazos vencendo, exigências do órgão, documentos parados e propostas sem resposta aparecem em ordem de urgência.",
  },
  {
    id: "proposta",
    alvo: "acao-principal",
    rota: "/propostas",
    titulo: "Tudo começa numa proposta",
    texto:
      "Escolha o cliente, marque os serviços e mande o link pelo WhatsApp. Você vê quando ele abre e, quando aceita, a proposta vira processo sozinha.",
  },
  {
    id: "processos",
    alvo: "nav-processos",
    rota: "/processos",
    titulo: "Processos, do protocolo ao deferimento",
    texto:
      "Cada serviço vendido vira um processo com etapas, documentos e prazo. A cada etapa o sistema prepara o aviso no WhatsApp, e o cliente acompanha por um link, sem precisar ligar.",
  },
  {
    id: "clientes",
    alvo: "nav-clientes",
    rota: "/clientes",
    titulo: "Clientes e negociações",
    texto: "Quem já é cliente e quem ainda está negociando, separados por etapa da negociação.",
  },
  {
    id: "dinheiro",
    alvo: "nav-financeiro",
    rota: "/financeiro",
    titulo: "Financeiro",
    texto: "O que você tem a receber, o que já entrou e o que está atrasado.",
  },
  {
    id: "busca",
    alvo: "busca",
    titulo: "Ache qualquer coisa",
    texto: "Busque cliente, proposta ou processo pelo nome ou número. Atalho: Ctrl+K.",
    textoCelular: "Busque cliente, proposta ou processo pelo nome ou número.",
  },
  {
    id: "config",
    alvo: "nav-config",
    titulo: "Seu escritório",
    texto:
      "Logo, CNPJ e telefone saem no PDF da proposta. Aqui também ficam a equipe, os textos das mensagens e o botão para rever este tour.",
  },
  {
    id: "fim",
    alvo: null,
    titulo: "Tudo pronto",
    texto:
      "Um bom primeiro passo é completar os dados do escritório. Para rever o tour, toque no ? no topo da tela.",
    final: true,
  },
];

export function passosParaTela(passos, celular) {
  return passos.map((p) => (celular && p.textoCelular ? { ...p, texto: p.textoCelular } : p));
}

// Guardado por pessoa (não por navegador), para que um colega que entra no
// mesmo computador também veja o tour na primeira vez.
export function chaveTour(usuario) {
  const id = usuario?.usuarioId || usuario?.email || "anonimo";
  return `deferido:tour:${VERSAO_TOUR}:${id}`;
}

export function tourJaVisto(usuario, armazenamento = globalThis.localStorage) {
  try {
    return Boolean(armazenamento?.getItem(chaveTour(usuario)));
  } catch {
    // localStorage bloqueado (aba privada etc.): não mostra de novo a cada
    // tela, só não lembra entre visitas.
    return true;
  }
}

export function marcarTourVisto(usuario, como = "concluido", armazenamento = globalThis.localStorage) {
  try {
    armazenamento?.setItem(chaveTour(usuario), como);
  } catch {
    // ignora
  }
}

// Onde o cartão fica em relação ao elemento destacado. Tenta à direita
// (itens da barra lateral), depois embaixo, em cima e à esquerda; se nada
// couber, fica centralizado embaixo. Sempre dentro da tela.
export function posicaoCartao(alvo, cartao, tela, margem = 14) {
  const { largura: lw, altura: la } = cartao;
  const { largura: tw, altura: th } = tela;
  const limitar = (v, min, max) => Math.max(min, Math.min(v, max));
  const xMax = Math.max(margem, tw - lw - margem);
  const yMax = Math.max(margem, th - la - margem);

  if (!alvo) {
    return { lado: "centro", left: Math.round((tw - lw) / 2), top: Math.round(limitar((th - la) / 2, margem, yMax)) };
  }

  const meioX = alvo.left + alvo.width / 2;
  const meioY = alvo.top + alvo.height / 2;
  const opcoes = [
    { lado: "direita", cabe: alvo.right + margem + lw <= tw - margem, left: alvo.right + margem, top: meioY - la / 2 },
    { lado: "baixo", cabe: alvo.bottom + margem + la <= th - margem, left: meioX - lw / 2, top: alvo.bottom + margem },
    { lado: "cima", cabe: alvo.top - margem - la >= margem, left: meioX - lw / 2, top: alvo.top - margem - la },
    { lado: "esquerda", cabe: alvo.left - margem - lw >= margem, left: alvo.left - margem - lw, top: meioY - la / 2 },
  ];
  const escolhida = opcoes.find((o) => o.cabe) || { lado: "centro", left: (tw - lw) / 2, top: th - la - margem };
  return {
    lado: escolhida.lado,
    left: Math.round(limitar(escolhida.left, margem, xMax)),
    top: Math.round(limitar(escolhida.top, margem, yMax)),
  };
}
