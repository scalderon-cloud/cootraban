-- =============================================================================
-- MIGRACIÓN: Preparar tabla empleados para el módulo de login
-- Ejecutar en Supabase SQL Editor
-- =============================================================================

-- 1. Agregar columna perfil (default 100 = usuario estándar)
ALTER TABLE empleados ADD COLUMN IF NOT EXISTS perfil INTEGER DEFAULT 100;

-- 2. Asignar perfil 700 al Líder de Sistemas (Departamento de Sistemas)
UPDATE empleados SET perfil = 700 WHERE cargo ILIKE '%Líder%' OR cargo ILIKE '%sistemas%';

-- 3. CRÍTICO: Permitir lectura anónima de empleados para validación de login
-- Sin esta política, el formulario de login NO puede validar el código Linix
-- porque el usuario aún no está autenticado al momento de consultar.
DROP POLICY IF EXISTS "Permitir lectura anon para login" ON empleados;
CREATE POLICY "Permitir lectura anon para login" ON empleados
  FOR SELECT TO anon
  USING (true);

-- 4. También permitir lectura anónima de áreas (para mostrar el área en el login)
DROP POLICY IF EXISTS "Areas legibles para anon" ON areas;
CREATE POLICY "Areas legibles para anon" ON areas
  FOR SELECT TO anon
  USING (true);

-- 5. Verificar resultado
SELECT nombre_completo, codigo_linix, cargo, perfil FROM empleados ORDER BY perfil DESC, nombre_completo;
