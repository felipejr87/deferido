-- O seed de fluxo_transicoes só tinha vista→aceita (o operador acompanha o
-- cliente "abrindo" via PropostaPublica.jsx antes de aceitar). Mas
-- PropostaPublica.jsx ainda é 100% demo — não lê proposta real nem grava
-- vista_em — então nenhuma proposta real chega a "vista" hoje. O Kanban
-- comercial (design_handoff_kanban_comercial/) precisa aceitar direto de
-- 'enviada', que é o estado real em que toda proposta enviada pelo
-- sistema fica.
INSERT INTO fluxo_transicoes (entidade, de, para, rotulo, efeitos, automatica, ordem) VALUES
  ('proposta', 'enviada', 'aceita', 'Aceitar', '["registrar_aceite","criar_cobranca"]', false, 3)
ON CONFLICT (entidade, de, para) DO NOTHING;
