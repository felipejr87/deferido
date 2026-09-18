-- Módulo comercial (Kanban de leads) — ver design_handoff_kanban_comercial/
-- README.md. Decisão de modelagem (confirmada com o usuário): as colunas
-- "Proposta enviada / aceita / assinado" NÃO são valores novos de
-- leads.etapa — são derivadas da proposta vinculada (propostas.lead_id já
-- existe), reaproveitando o que fluxo_transicoes/gerarProcessoDaProposta já
-- fazem em vez de duplicar estado em dois lugares:
--   etapa='proposta' + proposta.status in (enviada,vista)  → Proposta enviada
--   etapa='proposta' + proposta.status='aceita'            → Proposta aceita
--   etapa='proposta' + proposta.contrato_assinado_em is not null → Contrato assinado
-- (nesse ponto o lead já "virou" processo via gerarProcessoDaProposta)

ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS documento        text,   -- CNPJ ou CPF
  ADD COLUMN IF NOT EXISTS regime_tributario text,  -- mei | simples | presumido | real
  ADD COLUMN IF NOT EXISTS cnae             text,
  ADD COLUMN IF NOT EXISTS porte            text,   -- mei | me | epp | demais
  ADD COLUMN IF NOT EXISTS faturamento_medio numeric,
  ADD COLUMN IF NOT EXISTS nfs_mes          int,
  ADD COLUMN IF NOT EXISTS empregados_clt   int;

ALTER TABLE propostas
  ADD COLUMN IF NOT EXISTS contrato_assinado_em timestamptz,
  ADD COLUMN IF NOT EXISTS contrato_arquivo_url text;

-- Timeline do drawer do lead (etapas + observações no mesmo feed,
-- ordenado por criado_em) — mesmo padrão de processo_eventos.
CREATE TABLE lead_eventos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id    uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  tipo       text NOT NULL,  -- criado | etapa | observacao | proposta_gerada | perdido | reaberto
  descricao  text NOT NULL,
  usuario_id uuid REFERENCES usuarios(id),
  criado_em  timestamptz DEFAULT now()
);
CREATE INDEX idx_lead_eventos_lead ON lead_eventos(lead_id, criado_em DESC);

ALTER TABLE lead_eventos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lead_eventos: do usuário logado" ON lead_eventos
  FOR ALL USING (
    lead_id IN (SELECT id FROM leads WHERE escritorio_id = meu_escritorio_id())
  );

-- Bucket de Storage pros contratos assinados (upload no "Marcar como
-- assinado"). Privado — RLS de objeto abaixo restringe ao escritório via
-- prefixo de path (contratos/<escritorio_id>/...), mesma convenção que o
-- resto do projeto usaria pra arquivos de cliente.
INSERT INTO storage.buckets (id, name, public)
VALUES ('contratos', 'contratos', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "contratos: leitura do próprio escritório" ON storage.objects
  FOR SELECT USING (bucket_id = 'contratos' AND (storage.foldername(name))[1] = meu_escritorio_id()::text);
CREATE POLICY "contratos: upload do próprio escritório" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'contratos' AND (storage.foldername(name))[1] = meu_escritorio_id()::text);

-- Fila de trabalho e busca global também deveriam enxergar leads
-- esfriando com dados de contato — já cobrem isso (fila_de_trabalho item
-- lead_frio, buscar_tudo não inclui lead ainda). Fora de escopo deste
-- módulo — só uma nota, não mexe aqui.
