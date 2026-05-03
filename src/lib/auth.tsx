"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { supabase } from "./supabase";

// =============================================================================
// TIPOS
// =============================================================================

export type UserRole = "lider_sistemas" | "empleado";

export interface AuthUser {
  id: string;
  nombre: string;
  role: UserRole;
  perfil: number;
  cargo: string;
  area: string;
  areaId: string;
  empleadoId: string;
  codigoLinix: string;
}

export type ModuleKey = "dashboard" | "users" | "inventory" | "support" | "virtual_office";

// =============================================================================
// RBAC — Control de Acceso Basado en Roles
// =============================================================================

/**
 * Determina si un perfil numérico tiene acceso a un módulo dado.
 * Perfil 700 (Sistemas) = acceso total
 * Otros perfiles = solo módulo de soporte
 */
export function canAccess(role: UserRole, module: ModuleKey): boolean {
  if (role === "lider_sistemas") return true;
  return module === "support" || module === "virtual_office";
}

export function getAccessibleModules(role: UserRole): ModuleKey[] {
  const allModules: ModuleKey[] = [
    "dashboard",
    "users",
    "inventory",
    "support",
    "virtual_office",
  ];
  return allModules.filter((m) => canAccess(role, m));
}

export function getDefaultModule(role: UserRole): ModuleKey {
  return role === "lider_sistemas" ? "dashboard" : "support";
}

/**
 * Mapea un perfil numérico al rol del sistema.
 * 700 = lider_sistemas (acceso administrativo total)
 * Cualquier otro = empleado (solo soporte)
 */
export function perfilToRole(perfil: number): UserRole {
  return perfil === 700 ? "lider_sistemas" : "empleado";
}

// =============================================================================
// CONSTANTES
// =============================================================================

/** Contraseña global para todos los empleados (fase inicial) */
const GLOBAL_PASSWORD = "Cootraban2026!";

/** Dominio sintético para emails de Supabase Auth */
const EMAIL_DOMAIN = "cootraban.local";

// =============================================================================
// CONTEXTO DE AUTENTICACIÓN
// =============================================================================

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  loginWithLinix: (
    codigoLinix: string
  ) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // -------------------------------------------------------------------------
  // Mapear usuario de Supabase Auth a AuthUser usando metadata
  // -------------------------------------------------------------------------
  const mapSupabaseUser = useCallback((supabaseUser: any) => {
    const meta = supabaseUser.user_metadata || {};
    const perfil = meta.perfil ?? 100;
    setUser({
      id: supabaseUser.id,
      nombre: meta.nombre || "Usuario Desconocido",
      role: perfilToRole(perfil),
      perfil,
      cargo: meta.cargo || "",
      area: meta.area || "",
      areaId: meta.areaId || "",
      empleadoId: meta.empleadoId || "",
      codigoLinix: meta.codigoLinix || "",
    });
    setLoading(false);
  }, []);

  // -------------------------------------------------------------------------
  // Listener de sesión al montar
  // -------------------------------------------------------------------------
  useEffect(() => {
    // Verificar sesión actual
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        mapSupabaseUser(session.user);
      } else {
        setLoading(false);
      }
    });

    // Escuchar cambios de autenticación
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        mapSupabaseUser(session.user);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [mapSupabaseUser]);

  // -------------------------------------------------------------------------
  // LOGIN CON CÓDIGO LINIX
  // -------------------------------------------------------------------------
  const loginWithLinix = async (
    codigoLinix: string
  ): Promise<{ success: boolean; error?: string }> => {
    const code = codigoLinix.trim().toUpperCase();

    if (!code) {
      return { success: false, error: "Ingresa tu Código Linix." };
    }

    setLoading(true);

    try {
      // 1. Buscar empleado en la tabla por codigo_linix
      // Usamos select(*) para ser resilientes si la columna 'perfil' aún no existe
      const { data: empleado, error: dbError } = await supabase
        .from("empleados")
        .select("*")
        .eq("codigo_linix", code)
        .single();

      if (dbError || !empleado) {
        setLoading(false);
        // Distinguir entre "no encontrado" y error de BD/RLS
        if (dbError?.code === "PGRST116") {
          // No rows found
          return {
            success: false,
            error: `Código Linix "${code}" no encontrado en el sistema. Verifica tu código con el Departamento de Sistemas.`,
          };
        }
        if (dbError) {
          console.error("Error de base de datos al buscar empleado:", dbError);
          return {
            success: false,
            error: `Error al consultar la base de datos. Asegúrate de haber ejecutado el script migration_perfil.sql en Supabase. (${dbError.message})`,
          };
        }
        return {
          success: false,
          error: `Código Linix "${code}" no encontrado en el sistema.`,
        };
      }

      // 2. Obtener nombre del área
      let areaNombre = "";
      if (empleado.area_id) {
        const { data: areaData } = await supabase
          .from("areas")
          .select("nombre")
          .eq("id", empleado.area_id)
          .single();
        areaNombre = areaData?.nombre || "";
      }

      // 3. Construir email sintético y metadata
      const email = `${code.toLowerCase()}@${EMAIL_DOMAIN}`;
      const perfil = empleado.perfil ?? 100;
      const metadata = {
        nombre: empleado.nombre_completo,
        role: perfilToRole(perfil),
        perfil,
        cargo: empleado.cargo,
        area: areaNombre,
        areaId: empleado.area_id,
        empleadoId: empleado.id,
        codigoLinix: empleado.codigo_linix,
      };

      // 4. Cerrar sesión previa
      await supabase.auth.signOut();

      // 5. Intentar login
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: GLOBAL_PASSWORD,
      });

      // 6. Si falla, intentar registro automático (primer ingreso del empleado)
      if (signInError) {
        if (
          signInError.message.includes("Invalid login credentials") ||
          signInError.message.includes("User not found")
        ) {
          const { error: signUpError, data: signUpData } =
            await supabase.auth.signUp({
              email,
              password: GLOBAL_PASSWORD,
              options: { data: metadata },
            });

          if (signUpError) {
            setLoading(false);
            return {
              success: false,
              error: `Error al registrar usuario: ${signUpError.message}`,
            };
          }

          // Si requiere confirmación de email
          if (signUpData.user && !signUpData.session) {
            setLoading(false);
            return {
              success: false,
              error:
                'Usuario creado, pero requiere confirmación de email. Deshabilita "Confirm Email" en Supabase → Authentication → Providers → Email.',
            };
          }

          return { success: true };
        }

        // Otro error
        setLoading(false);
        return {
          success: false,
          error: signInError.message.includes("Email not confirmed")
            ? 'Email no confirmado. Deshabilita "Confirm Email" en Supabase → Authentication → Providers → Email.'
            : `Error de autenticación: ${signInError.message}`,
        };
      }

      // 7. Login exitoso — actualizar metadata si ya existía el usuario
      // (para reflejar cambios de perfil/cargo/área)
      await supabase.auth.updateUser({ data: metadata });

      return { success: true };
    } catch (err: any) {
      setLoading(false);
      return {
        success: false,
        error: err?.message || "Error inesperado. Intenta de nuevo.",
      };
    }
  };

  // -------------------------------------------------------------------------
  // CERRAR SESIÓN
  // -------------------------------------------------------------------------
  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithLinix, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

// =============================================================================
// HOOK
// =============================================================================

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de un <AuthProvider>");
  }
  return ctx;
}
