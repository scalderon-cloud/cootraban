-- =============================================================================
-- ESQUEMA DE BASE DE DATOS COOTRABAN PARA SUPABASE (PRODUCCIÓN)
-- =============================================================================

-- 1. EXTENSIONES Y CONFIGURACIÓN INICIAL
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLAS BASE
-- -----------------------------------------------------------------------------

-- Tabla de Configuración de Costos
CREATE TABLE IF NOT EXISTS configuracion_costos (
  id TEXT PRIMARY KEY DEFAULT 'default',
  costo_so NUMERIC NOT NULL DEFAULT 280000,
  costo_office NUMERIC NOT NULL DEFAULT 620000
);
-- Insertar valores iniciales
INSERT INTO configuracion_costos (id, costo_so, costo_office) VALUES ('default', 280000, 620000) ON CONFLICT DO NOTHING;

-- Tabla de Áreas
CREATE TABLE IF NOT EXISTS areas (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  prioridad INTEGER NOT NULL
);

-- Tabla de Empleados
CREATE TABLE IF NOT EXISTS empleados (
  id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  nombre_completo TEXT NOT NULL,
  codigo_linix TEXT UNIQUE NOT NULL,
  area_id TEXT REFERENCES areas(id),
  cargo TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by TEXT,
  updated_by TEXT
);

-- Tabla de Equipos de Cómputo (Inventario)
CREATE TABLE IF NOT EXISTS equipos (
  id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  area_id TEXT REFERENCES areas(id),
  so_licenciado BOOLEAN DEFAULT FALSE,
  office_licenciado BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by TEXT
);

-- Tabla de Tickets (Soporte)
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  empleado_id TEXT REFERENCES empleados(id),
  descripcion TEXT NOT NULL,
  tipo INTEGER NOT NULL CHECK (tipo >= 1 AND tipo <= 4),
  tipo_label TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  atendido_at TIMESTAMP WITH TIME ZONE,
  resuelto_at TIMESTAMP WITH TIME ZONE
);

-- 3. VISTAS Y LÓGICA CALCULADA EN BACKEND
-- -----------------------------------------------------------------------------

DROP VIEW IF EXISTS equipos_con_costos;
CREATE OR REPLACE VIEW equipos_con_costos AS
SELECT 
  e.id,
  e.nombre,
  e.tipo,
  e.area_id,
  e.so_licenciado,
  e.office_licenciado,
  e.created_at,
  e.updated_at,
  e.updated_by,
  CASE WHEN e.so_licenciado THEN 0 ELSE c.costo_so END AS costo_reg_so,
  CASE WHEN e.office_licenciado THEN 0 ELSE c.costo_office END AS costo_reg_office,
  (CASE WHEN e.so_licenciado THEN 0 ELSE c.costo_so END) + 
  (CASE WHEN e.office_licenciado THEN 0 ELSE c.costo_office END) AS costo_total
FROM equipos e
CROSS JOIN configuracion_costos c;

-- 4. FUNCIONES Y TRIGGERS DE NEGOCIO
-- -----------------------------------------------------------------------------

-- Función: Generación atómica de Código Linix
CREATE OR REPLACE FUNCTION generar_codigo_linix_func()
RETURNS TRIGGER AS $$
DECLARE
    palabras TEXT[];
    v_base TEXT := '';
    v_code TEXT := '';
    i INT;
    v_count INT;
    v_surname TEXT;
    v_variant TEXT;
    v_counter INT := 2;
BEGIN
    -- Si ya viene con un código explícito (ej. seed data), respetarlo
    IF NEW.codigo_linix IS NOT NULL AND NEW.codigo_linix <> '' THEN
        RETURN NEW;
    END IF;

    -- Extraer iniciales (base)
    palabras := regexp_split_to_array(trim(NEW.nombre_completo), '\s+');
    FOR i IN 1..array_length(palabras, 1) LOOP
        v_base := v_base || upper(substring(palabras[i] from 1 for 1));
    END LOOP;

    v_code := v_base;

    -- Verificar colisión
    SELECT count(*) INTO v_count FROM empleados WHERE codigo_linix = v_code AND id <> NEW.id;
    
    IF v_count = 0 THEN
        NEW.codigo_linix := v_code;
        RETURN NEW;
    END IF;

    -- Regla empresarial: Segunda letra del apellido (asumiendo penúltima o última palabra)
    IF array_length(palabras, 1) > 1 THEN
        IF array_length(palabras, 1) > 2 THEN
            v_surname := palabras[array_length(palabras, 1) - 1];
            i := array_length(palabras, 1) - 1;
        ELSE
            v_surname := palabras[array_length(palabras, 1)];
            i := array_length(palabras, 1);
        END IF;

        IF length(v_surname) > 1 THEN
            -- Reemplazar letra en la posición 'i'
            v_variant := substring(v_base from 1 for i - 1) || upper(substring(v_surname from 2 for 1)) || substring(v_base from i + 1);
            
            SELECT count(*) INTO v_count FROM empleados WHERE codigo_linix = v_variant AND id <> NEW.id;
            IF v_count = 0 THEN
                NEW.codigo_linix := v_variant;
                RETURN NEW;
            END IF;
        END IF;
    END IF;

    -- Fallback numérico
    LOOP
        v_variant := v_base || v_counter::TEXT;
        SELECT count(*) INTO v_count FROM empleados WHERE codigo_linix = v_variant AND id <> NEW.id;
        IF v_count = 0 THEN
            NEW.codigo_linix := v_variant;
            RETURN NEW;
        END IF;
        v_counter := v_counter + 1;
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_generar_codigo_linix ON empleados;
CREATE TRIGGER trg_generar_codigo_linix
BEFORE INSERT OR UPDATE ON empleados
FOR EACH ROW
EXECUTE FUNCTION generar_codigo_linix_func();

-- Función: Clasificación automática de Tickets
CREATE OR REPLACE FUNCTION clasificar_ticket_func()
RETURNS TRIGGER AS $$
DECLARE
    v_desc TEXT := lower(NEW.descripcion);
BEGIN
    IF v_desc ~* '(urgente|caído|bloqueado|emergencia|crítico)' THEN
        NEW.tipo := 3;
        NEW.tipo_label := 'Crítico';
    ELSIF v_desc ~* '(instalación|instalar|nuevo|configurar|configuración|solicitud)' THEN
        NEW.tipo := 4;
        NEW.tipo_label := 'Servicio';
    ELSIF v_desc ~* '(error|falla|pantalla|reinicia|lento|no funciona|no abre)' THEN
        NEW.tipo := 2;
        NEW.tipo_label := 'Técnico';
    ELSE
        NEW.tipo := 1;
        NEW.tipo_label := 'Básico';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_clasificar_ticket ON tickets;
CREATE TRIGGER trg_clasificar_ticket
BEFORE INSERT ON tickets
FOR EACH ROW
EXECUTE FUNCTION clasificar_ticket_func();


-- 5. SEGURIDAD A NIVEL DE FILAS (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE empleados ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Políticas ÁREAS
DROP POLICY IF EXISTS "Areas son legibles para todos los autenticados" ON areas;
CREATE POLICY "Areas son legibles para todos los autenticados" ON areas FOR SELECT TO authenticated USING (true);

-- Políticas EMPLEADOS
DROP POLICY IF EXISTS "Empleados legibles para todos los autenticados" ON empleados;
CREATE POLICY "Empleados legibles para todos los autenticados" ON empleados FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Solo líder de sistemas puede modificar empleados" ON empleados;
CREATE POLICY "Solo líder de sistemas puede modificar empleados" ON empleados FOR ALL TO authenticated 
USING (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas')
WITH CHECK (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas');

-- Políticas EQUIPOS
DROP POLICY IF EXISTS "Equipos legibles para todos los autenticados" ON equipos;
CREATE POLICY "Equipos legibles para todos los autenticados" ON equipos FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Solo líder de sistemas puede modificar equipos" ON equipos;
CREATE POLICY "Solo líder de sistemas puede modificar equipos" ON equipos FOR ALL TO authenticated 
USING (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas')
WITH CHECK (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas');

-- Políticas TICKETS
DROP POLICY IF EXISTS "Líder puede ver y modificar todos los tickets" ON tickets;
CREATE POLICY "Líder puede ver y modificar todos los tickets" ON tickets FOR ALL TO authenticated 
USING (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas')
WITH CHECK (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas');

DROP POLICY IF EXISTS "Empleados ven sus propios tickets" ON tickets;
CREATE POLICY "Empleados ven sus propios tickets" ON tickets FOR SELECT TO authenticated 
USING (
  empleado_id = (auth.jwt() -> 'user_metadata' ->> 'empleadoId')
  OR auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas'
);

DROP POLICY IF EXISTS "Empleados pueden insertar sus tickets" ON tickets;
CREATE POLICY "Empleados pueden insertar sus tickets" ON tickets FOR INSERT TO authenticated 
WITH CHECK (
  empleado_id = (auth.jwt() -> 'user_metadata' ->> 'empleadoId') 
  OR auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas'
);

-- Políticas CONFIGURACION_COSTOS
ALTER TABLE configuracion_costos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Configuracion legible para todos" ON configuracion_costos;
CREATE POLICY "Configuracion legible para todos" ON configuracion_costos FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Solo líder puede modificar configuracion" ON configuracion_costos;
CREATE POLICY "Solo líder puede modificar configuracion" ON configuracion_costos FOR ALL TO authenticated 
USING (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas')
WITH CHECK (auth.jwt() -> 'user_metadata' ->> 'role' = 'lider_sistemas');
