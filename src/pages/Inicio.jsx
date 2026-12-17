import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, supabaseConectado } from "../lib/supabaseClient.js";
import { ESCRITORIO_ID } from "../config/escritorio.js";
import { useApp } from "../context/AppContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { Page, Card, EstadoVazio, SecondaryButton, PrimaryButton, Carregando, Erro, Explicacao, Insight } from "../components/ui.jsx";
import { Tracked } from "../components/Tracked.jsx";
import { CheckCircle2, Circle, ChevronRight, Target } from "lucide-react";
import { track } from "../lib/analytics.js";
import { traduzirErro } from "../lib/erros.js";
import { buscarClientesReais, buscarPropostasReais } from "../lib/data.js";

// Parte 2 da spec de fluxos: a tela inicial não é dashboard de números — é
// uma fila de trabalho priorizada. fila_de_trabalho() é uma função SQL real
// (migration 20260904120000) que varre processos/propostas/leads/cobranças
// atrasadas do escritório.
//
// Correção pós-auditoria: esta tela NUNCA mostra fila de mock — nem sem
// Supabase conectado, nem se a RPC falhar. Inventar pendência que não
// existe é pior que não mostrar nada (alguém pode perseguir um prazo que
// não é real). Diferente do resto do app (que tem "dados de exemplo" como
// modo offline honesto e rotulado), a fila de trabalho é a única tela onde
// mesmo esse mock é arriscado demais — vira estado vazio/erro em vez disso.
const CORES = {
  prazo_critico: { rotulo: "Prazo crítico", cor: "erro" },
  pendencia: { rotulo: "Pendência", cor: "atencao" },
  doc_pendente: { rotulo: "Documento", cor: "atencao" },
  proposta_parada: { rotulo: "Proposta parada", cor: "atencao" },
  lead_frio: { rotulo: "Negociação parada", cor: "neutro" },
  cobranca_vencida: { rotulo: "Cobrança vencida", cor: "erro" },
};

const TONS = {
  erro: { bg: "var(--danger-soft)", fg: "var(--danger)", dot: "var(--danger)" },
  atencao: { bg: "var(--warning-soft)", fg: "var(--warning)", dot: "var(--warning-dot)" },
  neutro: { bg: "var(--surface-3)", fg: "var(--text-2)", dot: "var(--text-4)" },
};

// Faixa de indicadores no topo do painel: só conta o que veio da fila real.
const INDICADORES = [
  { chave: "prazos", rotulo: "Prazos críticos", tipos: ["prazo_critico"], tom: "erro" },
  { chave: "pendencias", rotulo: "Pendências e documentos", tipos: ["pendencia", "doc_pendente"], tom: "atencao" },
  { chave: "propostas", rotulo: "Propostas e negociações paradas", tipos: ["proposta_parada", "lead_frio"], tom: "atencao" },
  { chave: "cobrancas", rotulo: "Cobranças vencidas", tipos: ["cobranca_vencida"], tom: "erro" },
];

function FaixaIndicadores({ fila }) {
  return (
    <div className="ol-kpis">
    <div className="ol-kpis-grade" style={{ gap: 1, background: "var(--border-soft)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", overflow: "hidden", boxShadow: "var(--shadow-card)" }}>
      {INDICADORES.map((ind) => {
        const total = fila.filter((f) => ind.tipos.includes(f.tipo)).length;
        const tom = TONS[ind.tom];
        return (
          <div key={ind.chave} className="ol-kpi" style={{ padding: "14px 18px", background: "var(--surface)", display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ fontSize: 12.5, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: total ? tom.dot : "var(--border-strong)" }} />
              {ind.rotulo}
            </div>
            <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-.02em", color: total ? "var(--text)" : "var(--text-4)" }}>{total}</div>
          </div>
        );
      })}
    </div>
    </div>
  );
}

const CHAVE_PULAR_GUIA = "guia_primeiro_acesso_pulado";

// Passo 6 da simplificação de navegação: substitui a rota /onboarding por
// um guia embutido no topo do "Hoje", que some sozinho quando os 4 passos
// terminam. Dois passos têm sinal real (cliente/proposta cadastrados no
// banco); os outros dois (config do escritório, revisar catálogo) não têm
// onde persistir "feito" no schema atual — usam localStorage, marcado
// quando a pessoa de fato salva/visita essas telas (ver EscritorioConfig.jsx
// e Servicos.jsx), honesto sobre ser um sinal local, não um dado real.
function GuiaPrimeiroAcesso() {
  const navigate = useNavigate();
  const { escritorio } = useApp();
  const [totalClientes, setTotalClientes] = useState(null);
  const [totalPropostas, setTotalPropostas] = useState(null);
  const [pulado, setPulado] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_PULAR_GUIA) === "1";
    } catch {
      return false;
    }
  });
  const lido = (chave) => {
    try {
      return localStorage.getItem(chave) === "1";
    } catch {
      return false;
    }
  };

  useEffect(() => {
    buscarClientesReais().then((res) => setTotalClientes(res.ok ? res.dados.length : 0));
    buscarPropostasReais().then((res) => setTotalPropostas(res.ok ? res.dados.length : 0));
  }, []);

  if (pulado || totalClientes === null || totalPropostas === null) return null;

  const passos = [
    { chave: "escritorio", label: "Complete os dados do seu escritório", ajuda: "Nome e cor aparecem nas propostas que o cliente recebe", feito: lido("guia_passo_escritorio") || escritorio.nome !== "Open Legaliza", path: "/config/escritorio" },
    { chave: "servicos", label: "Confira seu catálogo de serviços", ajuda: "Ajuste os valores para os seus", feito: lido("guia_passo_servicos"), path: "/servicos" },
    { chave: "cliente", label: "Cadastre seu primeiro cliente", ajuda: "Digite só o CNPJ — o resto o sistema busca sozinho", feito: totalClientes > 0, path: "/clientes" },
    { chave: "proposta", label: "Crie sua primeira proposta", ajuda: "Escolha o cliente, marque os serviços e envie o link", feito: totalPropostas > 0, path: "/propostas/nova" },
  ];

  const feitos = passos.filter((p) => p.feito).length;
  if (feitos === passos.length) return null;

  const pular = () => {
    try {
      localStorage.setItem(CHAVE_PULAR_GUIA, "1");
    } catch {
      // ignora
    }
    track("guia_primeiro_acesso_pular", { feitos });
    setPulado(true);
  };

  return (
    <Card style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>Configuração inicial</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{feitos} de {passos.length} concluídos</div>
      </div>
      <div style={{ height: 4, borderRadius: 3, background: "var(--border-soft)", overflow: "hidden" }}>
        <div style={{ height: "100%", background: "var(--accent)", width: `${(feitos / passos.length) * 100}%` }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {passos.map((p) => (
          <div key={p.chave} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid var(--border-soft)" }}>
            {p.feito ? <CheckCircle2 size={16} style={{ color: "var(--success)", flex: "0 0 16px" }} /> : <Circle size={16} style={{ color: "var(--border-strong)", flex: "0 0 16px" }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, textDecoration: p.feito ? "line-through" : "none", color: p.feito ? "var(--text-4)" : "var(--text)" }}>{p.label}</div>
              {!p.feito && <div style={{ fontSize: 11.5, color: "var(--text-4)", marginTop: 1 }}>{p.ajuda}</div>}
            </div>
            {!p.feito && (
              <SecondaryButton tag="guia_passo_ir" data={{ chave: p.chave }} onClick={() => navigate(p.path)}>
                {p.chave === "cliente" ? "Cadastrar" : p.chave === "proposta" ? "Criar" : "Ajustar"}
              </SecondaryButton>
            )}
          </div>
        ))}
      </div>
      <div style={{ textAlign: "right" }}>
        <Tracked as="div" tag="guia_pular" onClick={pular} style={{ fontSize: 12, color: "var(--text-4)", cursor: "pointer", display: "inline-block" }}>
          Pular por enquanto
        </Tracked>
      </div>
    </Card>
  );
}

export default function Inicio() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [fila, setFila] = useState(null);
  const [erro, setErro] = useState(null);
  const [semConexao, setSemConexao] = useState(false);

  const carregar = useCallback(async () => {
    setErro(null);
    setSemConexao(false);
    if (!supabaseConectado) {
      setFila(null);
      setSemConexao(true);
      return;
    }
    try {
      const { data, error } = await supabase.rpc("fila_de_trabalho", { p_escritorio_id: ESCRITORIO_ID });
      if (error) throw error;
      setFila(data || []);
    } catch (e) {
      // NUNCA cair pro mock aqui.
      setFila(null);
      setErro(traduzirErro(e));
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const primeiroNome = session?.nome?.split(" ")[0] || "";
  const saudacao = new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite";

  const dataExtenso = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hoje = dataExtenso.charAt(0).toUpperCase() + dataExtenso.slice(1);
  const resumo =
    erro || semConexao
      ? ""
      : fila === null
        ? "Carregando pendências…"
        : fila.length
          ? `${fila.length} ${fila.length > 1 ? "pendências pedem" : "pendência pede"} sua atenção.`
          : "Nenhuma pendência no momento.";

  return (
    <Page style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 1120 }}>
      <Explicacao chave="inicio">
        Esta é sua lista de pendências. O sistema olha prazos, documentos e propostas e mostra o que precisa de você primeiro.
      </Explicacao>

      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>
            {saudacao}{primeiroNome ? `, ${primeiroNome}` : ""}
          </div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>
            <span>{hoje}</span>
            {resumo ? ` · ${resumo}` : ""}
          </div>
        </div>
        <SecondaryButton tag="inicio_ver_numeros" onClick={() => navigate("/relatorios")}>
          Números do mês
        </SecondaryButton>
      </div>

      {!erro && !semConexao && fila !== null && <FaixaIndicadores fila={fila} />}

      {!erro && !semConexao && fila !== null && fila.length > 0 && (
        <Insight
          Icone={Target}
          titulo="Por onde começar"
          origem="pela ordem de urgência da fila"
          acoes={
            <PrimaryButton
              tag="inicio_comecar_por"
              onClick={() => {
                track("fila_item_clicar", { tipo: fila[0].tipo, origem: "por_onde_comecar" });
                navigate(fila[0].acao_rota);
              }}
            >
              {fila[0].acao_rotulo}
            </PrimaryButton>
          }
        >
          <strong style={{ fontWeight: 600, color: "var(--text)" }}>{fila[0].titulo}</strong>
          {fila[0].subtitulo ? ` · ${fila[0].subtitulo}.` : "."}
          {fila.length > 1 ? ` Depois disso, ${fila.length - 1 === 1 ? "resta mais 1 item" : `restam mais ${fila.length - 1} itens`} na fila.` : " É o único item na fila."}
        </Insight>
      )}

      <GuiaPrimeiroAcesso />

      {erro && (
        <Card>
          <Erro
            titulo="Não consegui carregar suas pendências"
            motivo={erro.motivo}
            acoes={erro.acoes?.length ? erro.acoes : [{ rotulo: "Tentar de novo", onClick: carregar }]}
          />
        </Card>
      )}

      {!erro && semConexao && (
        <Card>
          <EstadoVazio
            titulo="Sem conexão com o servidor"
            explicacao="Não foi possível consultar as pendências agora. Verifique sua conexão e recarregue a página."
          />
        </Card>
      )}

      {!erro && !semConexao && fila === null && <Carregando linhas={4} />}

      {!erro && !semConexao && fila !== null && fila.length === 0 && (
        <Card>
          <EstadoVazio
            titulo="Nada pedindo atenção agora"
            explicacao="Prazos, exigências de órgão, documentos parados e propostas sem resposta aparecem aqui assim que surgirem."
            acoes={[
              { rotulo: "Nova proposta", tag: "inicio_nova_proposta", onClick: () => navigate("/propostas/nova") },
              { rotulo: "Ver processos", tag: "inicio_ver_processos", onClick: () => navigate("/processos") },
            ]}
          />
        </Card>
      )}

      {!erro && !semConexao && fila !== null && fila.length > 0 && (
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", overflow: "hidden", boxShadow: "var(--shadow-card)" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Fila de trabalho</div>
            <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Ordenada por urgência</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "150px 1fr auto", gap: 16, padding: "8px 16px", background: "var(--surface-2)", borderBottom: "1px solid var(--border)", fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>
            <div>Tipo</div>
            <div>Pendência</div>
            <div style={{ textAlign: "right" }}>Ação</div>
          </div>
          {fila.map((item, i) => {
            const meta = CORES[item.tipo] || CORES.lead_frio;
            const tom = TONS[meta.cor];
            return (
              <div key={i} className="ol-row" style={{ display: "grid", gridTemplateColumns: "150px 1fr auto", gap: 16, alignItems: "center", padding: "var(--row-py) 16px", borderBottom: i < fila.length - 1 ? "1px solid var(--border-soft)" : "none" }}>
                <div>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px", borderRadius: "var(--radius-sm)", fontSize: 12, fontWeight: 500, lineHeight: "18px", background: tom.bg, color: tom.fg, whiteSpace: "nowrap" }}>
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: tom.dot }} />
                    {meta.rotulo}
                  </span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text)" }}>{item.titulo}</div>
                  {item.subtitulo && <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 1 }}>{item.subtitulo}</div>}
                </div>
                <Tracked
                  as="div"
                  tag="fila_item_acao"
                  data={{ tipo: item.tipo }}
                  className="ol-link-acao"
                  onClick={() => {
                    track("fila_item_clicar", { tipo: item.tipo });
                    navigate(item.acao_rota);
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: 13, fontWeight: 500, color: "var(--accent)", cursor: "pointer", whiteSpace: "nowrap", padding: "4px 0" }}
                >
                  {item.acao_rotulo}
                  <ChevronRight size={15} />
                </Tracked>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}
