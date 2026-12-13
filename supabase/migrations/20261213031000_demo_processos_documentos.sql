-- Dados de demonstração para os processos de exemplo (#0082 a #0087).
--
-- Os processos do seed 0004 têm etapas, mas nenhum documento pedido e
-- nenhum histórico, e as datas pararam em agosto/setembro de 2026: na demo
-- tudo aparecia "parado há mais de 100 dias". Este script só mexe em
-- processos de exemplo que ainda estão intocados (sem documentos e sem
-- eventos), dá nome às etapas e traz as datas para perto de hoje. Rodar de novo não faz nada.
DO $$
DECLARE
  r record;
  base date;
BEGIN
  FOR r IN
    SELECT p.id, p.numero, p.status, s.nome AS servico
    FROM processos p
    LEFT JOIN servicos s ON s.id = p.servico_id
    WHERE p.escritorio_id = '00000000-0000-0000-0000-000000000001'
      AND p.numero BETWEEN 82 AND 87
      AND NOT EXISTS (SELECT 1 FROM processo_documentos d WHERE d.processo_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM processo_eventos v WHERE v.processo_id = p.id)
  LOOP
    base := CURRENT_DATE - (6 + (87 - r.numero) * 3);

    UPDATE processos SET
      iniciado_em = base,
      prazo_estimado = base + CASE WHEN r.numero = 84 THEN 10 ELSE 25 END,
      atualizado_em = now() - make_interval(days => CASE r.numero WHEN 87 THEN 6 WHEN 85 THEN 8 WHEN 84 THEN 4 ELSE 1 END)
    WHERE id = r.id;

    UPDATE processo_etapas SET concluida_em = (base + ordem * 2)::timestamptz + interval '14 hours'
    WHERE processo_id = r.id AND concluida;

    -- o seed antigo gravou "Etapa 1", "Etapa 2"...: usa o nome do modelo do serviço
    UPDATE processo_etapas e SET nome = s.etapas_template -> (e.ordem - 1) ->> 'nome'
    FROM processos p JOIN servicos s ON s.id = p.servico_id
    WHERE p.id = r.id AND e.processo_id = r.id
      AND e.nome ~ '^Etapa [0-9]+$'
      AND s.etapas_template -> (e.ordem - 1) ->> 'nome' IS NOT NULL;

    INSERT INTO processo_documentos (processo_id, nome, obrigatorio, recebido, recebido_em)
    SELECT r.id, d.nome, d.obrigatorio,
           -- o #0085 fica esperando documentos do cliente, os demais já receberam
           CASE WHEN r.numero = 85 THEN d.ordem = 0 ELSE true END,
           CASE WHEN r.numero = 85 AND d.ordem <> 0 THEN NULL ELSE (base + 1)::timestamptz + interval '16 hours' END
    FROM (VALUES
      (0, 'RG e CPF dos sócios', true),
      (1, 'Comprovante de endereço dos sócios', true),
      (2, 'IPTU do imóvel da sede', true),
      (3, 'Contrato de locação', true)
    ) AS d(ordem, nome, obrigatorio);

    INSERT INTO processo_eventos (processo_id, tipo, descricao, visivel_cliente, criado_em) VALUES
      (r.id, 'criado', 'Processo aberto a partir da proposta aceita.', true, base::timestamptz + interval '9 hours');

    INSERT INTO processo_eventos (processo_id, tipo, descricao, visivel_cliente, criado_em)
    SELECT r.id, 'etapa', 'Etapa concluída: ' || e.nome || '.', true, e.concluida_em
    FROM processo_etapas e WHERE e.processo_id = r.id AND e.concluida;

    IF r.status = 'pendencia' THEN
      INSERT INTO processo_eventos (processo_id, tipo, descricao, visivel_cliente, criado_em) VALUES
        (r.id, 'status', 'O órgão pediu a planta baixa assinada pelo responsável técnico. Já estamos providenciando.', true, now() - interval '4 days');
    END IF;
  END LOOP;
END $$;
