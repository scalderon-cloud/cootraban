"use client";

interface AccessDeniedProps {
  onGoBack: () => void;
}

export default function AccessDenied({ onGoBack }: AccessDeniedProps) {
  return (
    <div className="access-denied-container">
      <div className="access-denied-card">
        {/* Shield icon */}
        <div className="access-denied-icon">
          <svg
            width="64"
            height="64"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <line x1="9" y1="9" x2="15" y2="15" />
            <line x1="15" y1="9" x2="9" y2="15" />
          </svg>
        </div>

        <h2 className="access-denied-title">Acceso Denegado</h2>

        <p className="access-denied-message">
          No tienes los permisos necesarios para acceder a esta sección. 
          Esta área está reservada para el <strong>Departamento de Sistemas</strong> (Perfil 700).
        </p>

        <div className="access-denied-info">
          <div className="access-denied-info-icon">ℹ️</div>
          <div>
            Si necesitas acceso a esta funcionalidad, contacta al Líder de Sistemas 
            o crea un ticket de soporte desde tu módulo.
          </div>
        </div>

        <button
          id="btn-go-back"
          className="btn btn-primary"
          onClick={onGoBack}
          style={{ marginTop: "24px", width: "100%" }}
        >
          ← Volver al Módulo de Soporte
        </button>
      </div>
    </div>
  );
}
