-- Seed de verificação do Kanban comercial — mesmo padrão das seeds de
-- propostas/processos (0004/0005): dados de exemplo coerentes com o resto
-- do app, cobrindo as 5 colunas + perdidos, pra conferir visualmente antes
-- de considerar o módulo pronto. Reaproveita propostas reais já existentes
-- (settando lead_id nelas) em vez de duplicar.

INSERT INTO leads (id, escritorio_id, nome, telefone, email, origem, servico_id, etapa, criado_em, atualizado_em)
VALUES
  ('a0000000-0000-0000-0000-00000000001a', '00000000-0000-0000-0000-000000000001', 'Bruna Sales Estética', NULL, NULL, 'Indicação', NULL, 'novo', now() - interval '2 days', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-00000000002a', '00000000-0000-0000-0000-000000000001', 'Transportes Ipê LTDA', '11988884444', NULL, 'WhatsApp', NULL, 'contatado', now() - interval '12 days', now() - interval '12 days'),
  ('a0000000-0000-0000-0000-00000000003a', '00000000-0000-0000-0000-000000000001', 'Studio Nove Arquitetura', '11977773333', 'contato@studionove.com.br', 'Instagram', (SELECT id FROM servicos WHERE nome = 'Abertura ME / LTDA' LIMIT 1), 'qualificado', now() - interval '11 days', now() - interval '11 days'),
  ('a0000000-0000-0000-0000-00000000004a', '00000000-0000-0000-0000-000000000001', 'Clínica Vitta ME', '11966662222', NULL, 'Site', NULL, 'perdido', now() - interval '20 days', now() - interval '9 days')
ON CONFLICT (id) DO NOTHING;

UPDATE leads SET motivo_perda = 'Fechou com concorrente' WHERE id = 'a0000000-0000-0000-0000-00000000004a';

-- Liga leads a propostas reais já existentes, pra testar as colunas
-- derivadas do status da proposta sem inventar valor novo.
UPDATE leads SET etapa = 'proposta', documento = '48.201.775/0001-90', regime_tributario = 'Simples Nacional'
WHERE nome = 'Ateliê Casa Nove LTDA';
INSERT INTO leads (id, escritorio_id, nome, telefone, documento, regime_tributario, origem, etapa, criado_em, atualizado_em)
VALUES ('a0000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-000000000001', 'Ateliê Casa Nove LTDA', '11955551111', '48.201.775/0001-90', 'Simples Nacional', 'Indicação', 'proposta', now() - interval '6 days', now() - interval '6 days')
ON CONFLICT (id) DO NOTHING;
UPDATE propostas SET lead_id = 'a0000000-0000-0000-0000-00000000005a', validade = (CURRENT_DATE + 2)
WHERE cliente_nome = 'Ateliê Casa Nove LTDA' AND lead_id IS NULL;

INSERT INTO leads (id, escritorio_id, nome, telefone, documento, regime_tributario, origem, etapa, criado_em, atualizado_em)
VALUES ('a0000000-0000-0000-0000-00000000006a', '00000000-0000-0000-0000-000000000001', 'Ricardo Menezes', '11944440000', '128.440.902-55', 'MEI', 'Indicação', 'proposta', now() - interval '3 days', now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;
UPDATE propostas SET lead_id = 'a0000000-0000-0000-0000-00000000006a'
WHERE cliente_nome = 'Ricardo Menezes' AND lead_id IS NULL;

INSERT INTO leads (id, escritorio_id, nome, telefone, documento, regime_tributario, origem, etapa, criado_em, atualizado_em)
VALUES ('a0000000-0000-0000-0000-00000000007a', '00000000-0000-0000-0000-000000000001', 'Padaria Trigo Bom', '11933339999', '22.906.318/0001-73', 'Simples Nacional', 'Site', 'proposta', now() - interval '1 day', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;
UPDATE propostas SET lead_id = 'a0000000-0000-0000-0000-00000000007a', contrato_assinado_em = now() - interval '1 day', contrato_arquivo_url = NULL
WHERE cliente_nome = 'Padaria Trigo Bom' AND lead_id IS NULL;
