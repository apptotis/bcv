-- ==============================================================================
-- BIBLIOTECA TÉCNICA PARA TREINADORES (BCV)
-- Basket Clube de Valença
-- Execute este script no SQL Editor do Supabase
-- ==============================================================================

-- 1. TABELA DE CATEGORIAS DA BIBLIOTECA (Gerida apenas pelo Admin)
CREATE TABLE IF NOT EXISTS public.biblioteca_categorias (
    id BIGSERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    icone VARCHAR(20) DEFAULT '📁',
    ordem INT DEFAULT 0,
    ativo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TABELA DE ITENS / CONTEÚDOS DA BIBLIOTECA (Inseridos pelos Treinadores)
CREATE TABLE IF NOT EXISTS public.biblioteca_itens (
    id BIGSERIAL PRIMARY KEY,
    categoria_id BIGINT REFERENCES public.biblioteca_categorias(id) ON DELETE SET NULL,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    tipo VARCHAR(30) NOT NULL DEFAULT 'pdf', -- 'pdf', 'doc', 'video_link', 'video_file', 'outro'
    ficheiro_url TEXT NOT NULL,
    ficheiro_nome VARCHAR(255),
    tamanho_bytes BIGINT DEFAULT 0,
    autor_id UUID,
    autor_nome VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_biblioteca_itens_categoria ON public.biblioteca_itens(categoria_id);
CREATE INDEX IF NOT EXISTS idx_biblioteca_itens_tipo ON public.biblioteca_itens(tipo);
CREATE INDEX IF NOT EXISTS idx_biblioteca_itens_created ON public.biblioteca_itens(created_at DESC);

-- 3. SEGURANÇA (RLS) - ACESSO EXCLUSIVO A UTILIZADORES AUTENTICADOS (TREINADORES / ADMIN)
ALTER TABLE public.biblioteca_categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biblioteca_itens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Leitura de categorias biblioteca autenticados" ON public.biblioteca_categorias;
CREATE POLICY "Leitura de categorias biblioteca autenticados"
    ON public.biblioteca_categorias FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Gestao de categorias biblioteca autenticados" ON public.biblioteca_categorias;
CREATE POLICY "Gestao de categorias biblioteca autenticados"
    ON public.biblioteca_categorias FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Leitura de itens biblioteca autenticados" ON public.biblioteca_itens;
CREATE POLICY "Leitura de itens biblioteca autenticados"
    ON public.biblioteca_itens FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Gestao de itens biblioteca autenticados" ON public.biblioteca_itens;
CREATE POLICY "Gestao de itens biblioteca autenticados"
    ON public.biblioteca_itens FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- 4. BUCKET DE STORAGE PARA DOCUMENTOS E VÍDEOS DA BIBLIOTECA
INSERT INTO storage.buckets (id, name, public)
VALUES ('biblioteca', 'biblioteca', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Leitura ficheiros biblioteca" ON storage.objects;
CREATE POLICY "Leitura ficheiros biblioteca"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'biblioteca');

DROP POLICY IF EXISTS "Upload ficheiros biblioteca autenticados" ON storage.objects;
CREATE POLICY "Upload ficheiros biblioteca autenticados"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'biblioteca');

DROP POLICY IF EXISTS "Remocao ficheiros biblioteca autenticados" ON storage.objects;
CREATE POLICY "Remocao ficheiros biblioteca autenticados"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'biblioteca');

-- 5. CATEGORIAS INICIAIS (se a tabela estiver vazia)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.biblioteca_categorias LIMIT 1) THEN
        INSERT INTO public.biblioteca_categorias (nome, icone, ordem, ativo)
        VALUES
            ('Planos de Treino', '📋', 1, TRUE),
            ('Ataque', '🏀', 2, TRUE),
            ('Defesa', '🛡️', 3, TRUE),
            ('Preparação Física', '💪', 4, TRUE),
            ('Minibasquete / Formação', '⭐', 5, TRUE),
            ('Scouting / Vídeo', '🎬', 6, TRUE);
    END IF;
END $$;
