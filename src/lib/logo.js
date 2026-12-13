// Reduz o logo enviado pelo usuário no próprio navegador antes de gravar
// em escritorios.logo_url. Mantém a proporção, limita o lado maior e
// devolve um data URL (PNG preserva fundo transparente).
export const LADO_MAXIMO = 480;
export const TAMANHO_MAXIMO_ENTRADA = 5 * 1024 * 1024; // 5 MB
export const TAMANHO_MAXIMO_SAIDA = 400 * 1024; // ~400 KB de texto

export function medidasReduzidas(largura, altura, ladoMax = LADO_MAXIMO) {
  if (!largura || !altura) return { largura: ladoMax, altura: ladoMax };
  const escala = Math.min(1, ladoMax / Math.max(largura, altura));
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não consegui abrir essa imagem. Use PNG, JPG ou SVG."));
    img.src = src;
  });
}

function lerComoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(new Error("Não consegui ler o arquivo."));
    leitor.readAsDataURL(file);
  });
}

export async function reduzirLogo(file) {
  if (!file) throw new Error("Nenhum arquivo escolhido.");
  if (!/^image\//.test(file.type)) throw new Error("O logo precisa ser uma imagem (PNG, JPG ou SVG).");
  if (file.size > TAMANHO_MAXIMO_ENTRADA) throw new Error("Imagem muito grande. Use um arquivo de até 5 MB.");

  const original = await lerComoDataUrl(file);
  const img = await carregarImagem(original);
  const { largura, altura } = medidasReduzidas(img.naturalWidth || img.width, img.naturalHeight || img.height);

  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  canvas.getContext("2d").drawImage(img, 0, 0, largura, altura);

  let saida = canvas.toDataURL("image/png");
  if (saida.length > TAMANHO_MAXIMO_SAIDA) saida = canvas.toDataURL("image/webp", 0.9);
  if (saida.length > TAMANHO_MAXIMO_SAIDA) throw new Error("Mesmo reduzido, o logo ficou pesado demais. Tente uma versão mais simples.");
  return saida;
}
