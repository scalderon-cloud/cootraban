"use client";

import type { ModuleKey } from "../lib/auth";
import { useAuth, getAccessibleModules } from "../lib/auth";

interface SidebarProps {
  active: ModuleKey;
  onNavigate: (key: ModuleKey) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

const allNavItems: { key: ModuleKey; icon: string; label: string }[] = [
  { key: "dashboard", icon: "📊", label: "Dashboard" },
  { key: "users", icon: "👥", label: "Usuarios" },
  { key: "inventory", icon: "🖥️", label: "Inventario" },
  { key: "support", icon: "🎫", label: "Mesa de Ayuda" },
  { key: "virtual_office", icon: "🏛️", label: "Oficina Virtual" },
];

export default function Sidebar({ active, onNavigate, isOpen, onClose }: SidebarProps) {
  const { user, signOut } = useAuth();

  if (!user) return null;

  // Filtrar ítems de navegación según el rol del usuario
  const accessibleModules = getAccessibleModules(user.role);
  const navItems = allNavItems.filter((item) =>
    accessibleModules.includes(item.key)
  );

  const isAdmin = user.role === "lider_sistemas";

  return (
    <>
      {/* Overlay para móvil */}
      {isOpen && (
        <div 
          className="sidebar-overlay" 
          onClick={onClose}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 90,
            backdropFilter: 'blur(2px)'
          }}
        />
      )}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      {/* Logo / Brand */}
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon" style={{ background: 'transparent', boxShadow: 'none' }}>
            <img src="/logo.png" alt="CT" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div className="sidebar-logo-text">
            <h1>COOTRABAN</h1>
            <p>Gestión TI</p>
          </div>
        </div>
      </div>

      {/* Información del usuario autenticado */}
      <div className="sidebar-user">
        <div className="sidebar-user-avatar">
          {user.nombre
            .split(" ")
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </div>
        <div className="sidebar-user-info">
          <div className="sidebar-user-name">{user.nombre.split(" ").slice(0, 2).join(" ")}</div>
          <div className="sidebar-user-role">{user.cargo}</div>
          <div className="sidebar-user-area">{user.area}</div>
        </div>
        <span
          className={`badge ${isAdmin ? "badge-indigo" : "badge-muted"}`}
          style={{ fontSize: "9px", marginTop: "4px", alignSelf: "flex-start" }}
        >
          {isAdmin ? "🛡️ Admin" : "👤 Usuario"}
        </span>
      </div>

      {/* Navegación */}
      <nav className="sidebar-nav">
        <span className="sidebar-section-label">Módulos</span>
        {navItems.map((item) => (
          <button
            key={item.key}
            id={`nav-${item.key}`}
            className={`nav-item ${active === item.key ? "active" : ""}`}
            onClick={() => {
              onNavigate(item.key);
              if (onClose) onClose();
            }}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}

        {/* Código Linix del usuario */}
        <div className="sidebar-linix-badge">
          <span className="sidebar-section-label" style={{ padding: "12px 0 6px" }}>
            Identificación
          </span>
          <div className="sidebar-linix-code">
            <span className="sidebar-linix-label">Código Linix</span>
            <span className="sidebar-linix-value">{user.codigoLinix}</span>
          </div>
          <div className="sidebar-linix-code" style={{ marginTop: "4px" }}>
            <span className="sidebar-linix-label">Perfil</span>
            <span className="sidebar-linix-value">{user.perfil}</span>
          </div>
        </div>
      </nav>

      {/* Pie del sidebar */}
      <div className="sidebar-footer">
        <button
          id="btn-signout"
          className="btn btn-danger btn-sm"
          style={{ width: "100%", fontSize: "12px" }}
          onClick={() => signOut()}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ marginRight: "6px" }}
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          Cerrar Sesión
        </button>
      </div>
    </aside>
    </>
  );
}
