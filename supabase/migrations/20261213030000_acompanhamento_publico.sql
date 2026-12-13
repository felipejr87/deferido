-- Acompanhamento do cliente sem login, pelo token do link.
--
-- A tabela escritorios só pode ser lida por quem está logado, então o
-- portal do cliente não conseguia mostrar nome, logo e telefone do
-- escritório. Esta função devolve só o necessário para um token válido:
-- processo, etapas, documentos, eventos visíveis ao cliente, o primeiro
-- nome do cliente e os dados públicos do escritório. Nada de CPF, sócios,
-- endereço do cliente ou notas internas.
CREATE OR REPLACE FUNCTION acompanhamento_publico(p_token text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'processo', jsonb_build_object(
      'id', p.id,
      'numero', p.numero,
      'titulo', p.titulo,
      'status', p.status,
      'orgao', p.orgao,
      'protocolo', p.protocolo,
      'iniciado_em', p.iniciado_em,
      'prazo_estimado', p.prazo_estimado,
      'atualizado_em', p.atualizado_em,
      'token_publico', p.token_publico,
      'clientes', jsonb_build_object('nome', split_part(c.nome, ' ', 1)),
      'servicos', CASE WHEN s.id IS NULL THEN NULL ELSE jsonb_build_object('nome', s.nome) END,
      'propostas', NULL,
      'processo_etapas', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'ordem', e.ordem, 'concluida', e.concluida, 'concluida_em', e.concluida_em, 'prazo', e.prazo) ORDER BY e.ordem)
        FROM processo_etapas e WHERE e.processo_id = p.id), '[]'::jsonb),
      'processo_documentos', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'obrigatorio', d.obrigatorio, 'recebido', d.recebido, 'recebido_em', d.recebido_em))
        FROM processo_documentos d WHERE d.processo_id = p.id), '[]'::jsonb),
      'processo_eventos', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', v.id, 'tipo', v.tipo, 'descricao', v.descricao, 'visivel_cliente', v.visivel_cliente, 'criado_em', v.criado_em) ORDER BY v.criado_em)
        FROM processo_eventos v WHERE v.processo_id = p.id AND v.visivel_cliente), '[]'::jsonb)
    ),
    'escritorio', jsonb_build_object(
      'nome', o.nome,
      'razao_social', o.razao_social,
      'cnpj', o.cnpj,
      'telefone', o.telefone,
      'email', o.email,
      'endereco', o.endereco,
      'logo_url', o.logo_url,
      'cor_primaria', o.cor_primaria
    )
  )
  FROM processos p
  JOIN escritorios o ON o.id = p.escritorio_id
  LEFT JOIN clientes c ON c.id = p.cliente_id
  LEFT JOIN servicos s ON s.id = p.servico_id
  WHERE p.token_publico = p_token
    AND p.status <> 'cancelado'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION acompanhamento_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION acompanhamento_publico(text) TO anon, authenticated;
