-- Correções de segurança apontadas pelo painel do Supabase em 13/12/2026.
--
-- 1. Leitura pública aberta demais: as regras "leitura pública" com
--    USING (true) deixavam qualquer pessoa com a chave pública do app (que
--    vai no JavaScript do site) listar TODAS as propostas (com e-mail,
--    documento e telefone do cliente), processos (com observações e os
--    tokens dos links), itens, etapas, documentos, eventos e o catálogo de
--    serviços (com custo de terceiros), sem login e de qualquer escritório.
--    O cliente final só precisa do acompanhamento, que já passa pela função
--    acompanhamento_publico(token). Então as regras abertas saem.
DROP POLICY IF EXISTS "processos: leitura pública por token" ON processos;
DROP POLICY IF EXISTS "propostas: leitura pública por token" ON propostas;
DROP POLICY IF EXISTS "proposta_itens: leitura pública" ON proposta_itens;
DROP POLICY IF EXISTS "processo_etapas: leitura pública" ON processo_etapas;
DROP POLICY IF EXISTS "processo_documentos: leitura pública" ON processo_documentos;
DROP POLICY IF EXISTS "processo_eventos: leitura pública dos visíveis ao cliente" ON processo_eventos;
DROP POLICY IF EXISTS "servicos: leitura pública" ON servicos;

-- 2. provisionar_usuario recebia o id do escritório do próprio navegador e
--    criava um usuário lá para qualquer conta logada. Quem criasse uma conta
--    no Auth podia entrar no escritório de outra pessoa (o id do escritório
--    é fácil de adivinhar). Agora a função só:
--      a) devolve o usuário que já está ligado a esta conta; ou
--      b) liga a conta a um convite: uma linha em usuarios do mesmo
--         escritório, com o mesmo e-mail, ainda sem auth_user_id, e só se
--         o e-mail da conta já foi confirmado.
--    Sem convite, nega. Usuário desativado também não entra.
CREATE OR REPLACE FUNCTION public.provisionar_usuario(p_escritorio_id uuid, p_nome text)
RETURNS usuarios
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_usuario usuarios;
  v_email   text;
  v_confirmado timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'provisionar_usuario exige sessão autenticada';
  END IF;

  SELECT * INTO v_usuario FROM usuarios WHERE auth_user_id = auth.uid();
  IF FOUND THEN
    IF v_usuario.ativo IS FALSE THEN
      RAISE EXCEPTION 'Este acesso foi desativado pelo escritório.';
    END IF;
    UPDATE usuarios SET ultimo_acesso = now() WHERE id = v_usuario.id;
    RETURN v_usuario;
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmado
  FROM auth.users WHERE id = auth.uid();

  IF v_email IS NULL OR v_confirmado IS NULL THEN
    RAISE EXCEPTION 'Confirme seu e-mail antes de entrar.';
  END IF;

  UPDATE usuarios
     SET auth_user_id = auth.uid(), ultimo_acesso = now()
   WHERE id = (
     SELECT id FROM usuarios
      WHERE escritorio_id = p_escritorio_id
        AND lower(email) = lower(v_email)
        AND auth_user_id IS NULL
        AND ativo IS NOT FALSE
      LIMIT 1)
  RETURNING * INTO v_usuario;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta conta não tem acesso a este escritório. Peça um convite ao dono.';
  END IF;

  RETURN v_usuario;
END;
$$;

REVOKE ALL ON FUNCTION public.provisionar_usuario(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provisionar_usuario(uuid, text) TO authenticated;

-- 3. meu_escritorio_id passa a ignorar usuário desativado, para que
--    desativar alguém corte o acesso aos dados na hora.
CREATE OR REPLACE FUNCTION public.meu_escritorio_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT escritorio_id FROM usuarios
   WHERE auth_user_id = auth.uid() AND ativo IS NOT FALSE
   LIMIT 1;
$$;

-- 4. anonimizar_cliente já confere dono e escritório por dentro; só tira de
--    quem não está logado.
REVOKE ALL ON FUNCTION public.anonimizar_cliente(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.anonimizar_cliente(uuid) TO authenticated;

-- 5. Funções sem search_path fixo (aviso do painel). Rodam com as regras de
--    quem chama, então não vazavam dados de outro escritório, mas o caminho
--    fixo evita que alguém troque uma tabela por outra com o mesmo nome.
ALTER FUNCTION public.fila_de_trabalho(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.buscar_tudo(uuid, text) SET search_path = public, pg_temp;
