"use client";

import { useState, useEffect, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import DashboardModule from "@/components/DashboardModule";
import UsersModule from "@/components/UsersModule";
import InventoryModule from "@/components/InventoryModule";
import SupportModule from "@/components/SupportModule";
import VirtualOfficeModule from "@/components/VirtualOfficeModule";
import AccessDenied from "@/components/AccessDenied";
import {
  AuthProvider,
  useAuth,
  canAccess,
  getDefaultModule,
  type ModuleKey,
} from "../lib/auth";

// Re-export para uso en Sidebar y otros componentes
export type { ModuleKey } from "../lib/auth";

// =============================================================================
// PANTALLA DE LOGIN
// =============================================================================
function LoginScreen() {
  const { loginWithLinix, loading } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    const result = await loginWithLinix(code);
    if (!result.success) {
      setError(result.error || "Error desconocido.");
      setIsSubmitting(false);
    }
    // Si es exitoso, el AuthProvider actualizará el user y se renderizará AppShell
  };

  return (
    <div className="login-layout">
      <div className="login-side-image">
        <div className="login-image-overlay" />
      </div>
      <div className="login-side-form">
        <div className="login-card">
          {/* Brand header */}
        <div className="login-brand">
          <div className="login-logo">
            <img src="/logo.png" alt="COOTRABAN Logo" className="login-logo-img" />
          </div>
          <h1 className="login-title" style={{ fontSize: "26px", color: "var(--accent-secondary)", lineHeight: "1.1" }}>
            COOPERATIVA<br/>COOTRABAN
          </h1>

        </div>

        {/* Divider */}
        <div className="login-divider" />

        {/* Form */}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-form-header">
            <h2>Iniciar Sesión</h2>
            <p>Ingresa tu código de usuario para acceder al sistema</p>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="input-linix-code">
              Código Linix
            </label>
            <div className="login-input-wrapper">
              <span className="login-input-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <input
                ref={inputRef}
                id="input-linix-code"
                type="text"
                className="form-input login-input"
                placeholder="Ej: ASMG, LGVC"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError("");
                }}
                autoComplete="off"
                spellCheck={false}
                disabled={isSubmitting || loading}
                maxLength={10}
              />
            </div>
          </div>

          {/* Error message */}
          {error && (
            <div className="login-error" role="alert">
              <span className="login-error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <button
            id="btn-login"
            type="submit"
            className="btn btn-primary login-btn"
            disabled={isSubmitting || loading || !code.trim()}
          >
            {isSubmitting || loading ? (
              <>
                <span className="login-spinner" />
                Verificando...
              </>
            ) : (
              <>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Ingresar al Sistema
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="login-footer">
          <p>
            Cooperativa de Transportadores de Carga de Antioquia
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// BANNER DE BIENVENIDA
// =============================================================================
function WelcomeBanner({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  const { user } = useAuth();
  if (!user) return null;

  const isAdmin = user.role === "lider_sistemas";

  return (
    <div className="welcome-banner">
      <div className="welcome-banner-content">
        <div className="welcome-banner-left">
          <div className="welcome-avatar">
            <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div className="welcome-info">
            <h3>
              ¡Bienvenido/a, {user.nombre.split(" ")[0]}!
            </h3>
            <div className="welcome-details">
              <span>
                <strong>{user.nombre}</strong>
              </span>
              <span className="welcome-separator">·</span>
              <span>Cód: {user.codigoLinix}</span>
              <span className="welcome-separator">·</span>
              <span>Área: {user.area || user.cargo}</span>
            </div>
          </div>
        </div>
        <div className="welcome-banner-right">
          <span
            className={`badge ${isAdmin ? "badge-indigo" : "badge-info"}`}
            style={{ fontSize: "12px", padding: "5px 14px" }}
          >
            {isAdmin ? "🛡️ Administrador" : "👤 Usuario"} · Perfil{" "}
            {user.perfil}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onDismiss}
            style={{ marginLeft: "12px" }}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// APP SHELL — Layout principal con protección de rutas
// =============================================================================
function AppShell() {
  const { user, loading } = useAuth();
  const [activeModule, setActiveModule] = useState<ModuleKey>("dashboard");
  const [showWelcome, setShowWelcome] = useState(true);
  const [accessDeniedAttempt, setAccessDeniedAttempt] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Redirigir al módulo por defecto según perfil al cargar
  useEffect(() => {
    if (user) {
      const defaultMod = getDefaultModule(user.role);
      setActiveModule(defaultMod);
      setShowWelcome(true);
      setAccessDeniedAttempt(false);
    }
  }, [user]);

  // Guard: si el usuario no tiene acceso al módulo activo, mostrar acceso denegado
  useEffect(() => {
    if (user && !canAccess(user.role, activeModule)) {
      setAccessDeniedAttempt(true);
    } else {
      setAccessDeniedAttempt(false);
    }
  }, [user, activeModule]);

  // Loading state
  if (loading) {
    return (
      <div className="login-container">
        <div style={{ textAlign: "center" }}>
          <div className="login-spinner" style={{ width: "40px", height: "40px", borderWidth: "3px" }} />
          <h2 style={{ marginTop: "20px", color: "var(--text-primary)" }}>
            Cargando Sesión...
          </h2>
          <p style={{ color: "var(--text-muted)" }}>
            Conectando con el servidor de COOTRABAN
          </p>
        </div>
      </div>
    );
  }

  // No user → Login screen
  if (!user) {
    return <LoginScreen />;
  }

  // Navegación protegida
  const handleNavigate = (key: ModuleKey) => {
    if (canAccess(user.role, key)) {
      setActiveModule(key);
      setAccessDeniedAttempt(false);
    } else {
      setActiveModule(key);
      setAccessDeniedAttempt(true);
    }
  };

  const renderModule = () => {
    // Si hay intento de acceso denegado, mostrar la página de acceso denegado
    if (accessDeniedAttempt) {
      return (
        <AccessDenied
          onGoBack={() => {
            setActiveModule(getDefaultModule(user.role));
            setAccessDeniedAttempt(false);
          }}
        />
      );
    }

    switch (activeModule) {
      case "dashboard":
        return <DashboardModule />;
      case "users":
        return <UsersModule />;
      case "inventory":
        return <InventoryModule />;
      case "support":
        return <SupportModule />;
      case "virtual_office":
        return <VirtualOfficeModule />;
      default:
        return <DashboardModule />;
    }
  };

  return (
    <div className="app-layout">
      {/* Cabecera Móvil */}
      <div className="mobile-header">
        <button 
          className="mobile-menu-btn" 
          onClick={() => setIsSidebarOpen(true)}
          aria-label="Abrir menú"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <div className="mobile-header-logo">
          COOTRABAN
        </div>
        <div style={{ width: 24 }}></div> {/* Spacer */}
      </div>

      <Sidebar 
        active={activeModule} 
        onNavigate={handleNavigate} 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <main className="main-content">
        {showWelcome && (
          <WelcomeBanner onDismiss={() => setShowWelcome(false)} />
        )}
        {renderModule()}
      </main>
    </div>
  );
}

// =============================================================================
// COMPONENTE RAÍZ
// =============================================================================
export default function Home() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
