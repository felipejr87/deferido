// Regras do PDF da proposta, separadas da tela para poderem ser testadas
// sem navegador. Entrada: o retorno de buscarPropostaCompleta().
const NOMES_CATEGORIA = {
  mei: "Formalização de MEI",
  abertura: "Abertura de empresa",
  alteracao: "Alteração contratual",
  encerramento: "Encerramento de empresa",
  alvara: "Alvarás e licenças",
  contabil: "Assessoria contábil e fiscal",
  juridico: "Assessoria jurídica",
  curso: "Curso",
};

export function itensOrdenados(proposta) {
  return [...(proposta?.proposta_itens || [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

export function ehRecorrente(item) {
  return item?.servicos?.tipo_cobranca === "recorrente";
}

// Título da capa: o nome do serviço quando há um só; a categoria quando
// todos são da mesma; senão um título genérico.
export function tituloDaProposta(proposta) {
  const itens = itensOrdenados(proposta);
  if (itens.length === 1) return itens[0].descricao;
  const categorias = [...new Set(itens.map((i) => i.servicos?.categoria).filter(Boolean))];
  if (categorias.length === 1 && NOMES_CATEGORIA[categorias[0]]) return NOMES_CATEGORIA[categorias[0]];
  return "Serviços de legalização empresarial";
}

export function temContabil(proposta) {
  return itensOrdenados(proposta).some((i) => i.servicos?.categoria === "contabil");
}

// Soma separada do que é cobrado uma vez e do que é mensal, para o cliente
// não ler uma mensalidade como valor único (ou o contrário).
export function resumoValores(proposta) {
  const itens = itensOrdenados(proposta);
  const unico = itens.filter((i) => !ehRecorrente(i)).reduce((s, i) => s + Number(i.valor_total || 0), 0);
  const mensal = itens.filter(ehRecorrente).reduce((s, i) => s + Number(i.valor_total || 0), 0);
  const subtotal = Number(proposta?.subtotal ?? unico + mensal);
  const desconto = Number(proposta?.desconto || 0);
  const total = Number(proposta?.total ?? subtotal - desconto);
  const parcelas = Math.max(1, Number(proposta?.parcelas || 1));
  return { unico, mensal, subtotal, desconto, total, parcelas, valorParcela: total / parcelas };
}

export function textoPagamento(proposta, brl) {
  const { total, parcelas, valorParcela, mensal, unico } = resumoValores(proposta);
  if (mensal > 0 && unico === 0) return `${brl(total)} por mês, por boleto ou PIX.`;
  if (parcelas > 1) return `${parcelas}× de ${brl(valorParcela)} sem juros, por boleto ou PIX.`;
  return `À vista, ${brl(total)}, por boleto ou PIX.`;
}
