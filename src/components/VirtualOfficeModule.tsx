"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function VirtualOfficeModule() {
  const { user } = useAuth();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const [affiliationStatus, setAffiliationStatus] = useState<"idle" | "submitting" | "success">("idle");

  const handleDownloadPDF = () => {
    setIsDownloading(true);
    setDownloadSuccess(false);
    
    // Simular tiempo de generación (consulta al backend Linix)
    setTimeout(() => {
      try {
        const doc = new jsPDF();
        
        // --- 1. ENCABEZADO CORPORATIVO (Banda Verde + Logo) ---
        const pageWidth = doc.internal.pageSize.getWidth();
        const margin = 15;

        doc.setFillColor(51, 129, 68); // Verde Bosque
        doc.rect(0, 0, pageWidth, 42, "F");

        // Logo Corporativo
        try {
          doc.addImage("/logo.png", "PNG", margin, 6, 30, 30);
        } catch (err) {
          console.error("Logo no cargado", err);
        }

        // Accent bar (Naranja Ocre)
        doc.setFillColor(218, 147, 41);
        doc.rect(0, 42, pageWidth, 3, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.setFont("helvetica", "bold");
        doc.text("COOTRABAN", margin + 35, 18);
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text("Cooperativa de Transportadores de Carga de Antioquia", margin + 35, 28);
        doc.text("Estado de Cuenta - Oficina Virtual LINIX", margin + 35, 35);
        
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
        const today = new Date();
        const dateString = today.toLocaleDateString("es-CO", { 
          year: "numeric", month: "short", day: "numeric"
        });
        doc.text(`Fecha: ${dateString}`, pageWidth - margin, 18, { align: "right" });
        doc.text("NIT: 800.134.095-7", pageWidth - margin, 28, { align: "right" });

        // --- 2. DATOS DEL ASOCIADO ---
        let cursorY = 58;
        doc.setFontSize(12);
        doc.setTextColor(51, 129, 68);
        doc.setFont("helvetica", "bold");
        doc.text("Información del Asociado", margin, cursorY);
        
        cursorY += 6;
        doc.setDrawColor(218, 147, 41);
        doc.setLineWidth(1);
        doc.line(margin, cursorY, margin + 40, cursorY);
        
        cursorY += 10;
        doc.setFontSize(10);
        doc.setTextColor(40, 40, 40);
        doc.setFont("helvetica", "bold");
        doc.text("Nombre:", margin, cursorY);
        doc.setFont("helvetica", "normal");
        doc.text(user?.nombre || "N/A", margin + 18, cursorY);

        doc.setFont("helvetica", "bold");
        doc.text("Código Linix:", margin + 80, cursorY);
        doc.setFont("helvetica", "normal");
        doc.text(user?.codigoLinix || "N/A", margin + 105, cursorY);

        cursorY += 6;
        doc.setFont("helvetica", "bold");
        doc.text("Área/Dependencia:", margin, cursorY);
        doc.setFont("helvetica", "normal");
        doc.text(user?.area || "N/A", margin + 35, cursorY);

        // --- 3. TABLA DE APORTES ---
        cursorY += 15;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(51, 129, 68);
        doc.text("Resumen de Aportes y Ahorros", margin, cursorY);
        
        autoTable(doc, {
          startY: cursorY + 5,
          head: [['Concepto', 'Saldo Anterior', 'Aportes Mes', 'Saldo Actual']],
          body: [
            ['Aportes Sociales', '$ 1.250.000', '$ 50.000', '$ 1.300.000'],
            ['Ahorro Permanente', '$ 3.400.000', '$ 150.000', '$ 3.550.000'],
            ['Ahorro a la Vista', '$ 850.000', '$ 0', '$ 850.000'],
          ],
          foot: [['Total Aportes', '', '', '$ 5.700.000']],
          theme: 'striped',
          headStyles: { fillColor: [51, 129, 68], textColor: [255, 255, 255], fontStyle: 'bold' },
          footStyles: { fillColor: [245, 245, 245], textColor: [51, 129, 68], fontStyle: 'bold' },
          margin: { left: margin, right: margin }
        });

        // --- 4. TABLA DE CRÉDITOS ---
        const finalY = (doc as any).lastAutoTable.finalY || 130;
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(51, 129, 68);
        doc.text("Obligaciones de Crédito", margin, finalY + 15);

        const nextMonthDate = new Date(today);
        nextMonthDate.setMonth(today.getMonth() + 1);
        const nextMonthString = nextMonthDate.toLocaleDateString("es-CO", { year: "numeric", month: "2-digit", day: "2-digit" });

        autoTable(doc, {
          startY: finalY + 20,
          head: [['Línea de Crédito', 'Saldo Capital', 'Cuota Mensual', 'Próximo Pago']],
          body: [
            ['Libre Inversión', '$ 4.500.000', '$ 250.000', nextMonthString],
            ['Crédito de Vehículo', '$ 15.200.000', '$ 680.000', nextMonthString],
          ],
          theme: 'grid',
          headStyles: { fillColor: [218, 147, 41], textColor: [255, 255, 255], fontStyle: 'bold' },
          margin: { left: margin, right: margin }
        });

        // --- 5. PIE DE PÁGINA ---
        const pageCount = (doc.internal as any).getNumberOfPages();
        for(let i = 1; i <= pageCount; i++) {
          doc.setPage(i);
          doc.setFontSize(8);
          doc.setTextColor(150, 150, 150);
          doc.setFont("helvetica", "normal");
          doc.text(
            "Generado a través de Linix Web - Módulo de Oficina Virtual",
            105, 285, { align: "center" }
          );
          doc.text(`Página ${i} de ${pageCount}`, 196, 285, { align: "right" });
        }

        // --- 6. DESCARGA AUTOMÁTICA ---
        const fileName = `Estado_Cuenta_LINIX_${user?.codigoLinix || "User"}.pdf`;
        doc.save(fileName);

        setIsDownloading(false);
        setDownloadSuccess(true);
        
        setTimeout(() => {
          setDownloadSuccess(false);
        }, 5000);
      } catch (error) {
        console.error("Error generando PDF:", error);
        setIsDownloading(false);
        alert("Hubo un error al generar el documento.");
      }
    }, 1500); // 1.5s de loader
  };

  const handleAffiliation = (e: React.FormEvent) => {
    e.preventDefault();
    setAffiliationStatus("submitting");
    
    // Simular envío a la base de datos
    setTimeout(() => {
      setAffiliationStatus("success");
      
      // Resetear después de un tiempo
      setTimeout(() => {
        setAffiliationStatus("idle");
      }, 5000);
    }, 1500);
  };

  return (
    <div className="virtual-office-module">
      <div className="page-header">
        <h2>Oficina Virtual</h2>
        <p>Servicios al Asociado y Gestión Personal</p>
      </div>

      <div className="stats-grid" style={{ marginBottom: "24px" }}>
        {/* Tarjeta de Estado de Cuenta */}
        <div className="card" style={{ gridColumn: "span 2" }}>
          <div className="card-header">
            <h3>📄 Consulta de Estado de Cuenta</h3>
          </div>
          <div className="card-body">
            <p style={{ color: "var(--text-muted)", marginBottom: "16px" }}>
              Genera y descarga un reporte detallado de tus aportes, saldos y movimientos como asociado de COOTRABAN.
            </p>
            
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <button 
                className="btn btn-primary" 
                onClick={handleDownloadPDF}
                disabled={isDownloading}
                style={{ minWidth: "200px", justifyContent: "center" }}
              >
                {isDownloading ? (
                  <>
                    <span className="login-spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }} />
                    Generando Reporte...
                  </>
                ) : (
                  <>
                    <span>⬇️</span> Descargar PDF
                  </>
                )}
              </button>
              
              {downloadSuccess && (
                <span style={{ color: "var(--accent-success)", fontSize: "14px", display: "flex", alignItems: "center", gap: "6px", animation: "fadeIn 0.3s ease" }}>
                  <span>✓</span> ¡Estado de Cuenta descargado con éxito!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tarjeta de Intención de Afiliación */}
        <div className="card" style={{ gridColumn: "span 2" }}>
          <div className="card-header">
            <h3>🤝 Intención de Afiliación</h3>
          </div>
          <div className="card-body">
            <p style={{ color: "var(--text-muted)", marginBottom: "16px" }}>
              Si aún no eres asociado o deseas afiliar a un referido, envía una solicitud rápida y nuestro equipo de afiliaciones se contactará contigo.
            </p>
            
            {affiliationStatus === "success" ? (
              <div style={{ padding: "16px", backgroundColor: "var(--accent-success-glow)", borderLeft: "4px solid var(--accent-success)", borderRadius: "var(--radius-sm)", color: "var(--text-primary)" }}>
                <h4 style={{ color: "var(--accent-success)", marginBottom: "8px" }}>¡Solicitud Radicada!</h4>
                <p style={{ fontSize: "14px" }}>Tu intención de afiliación ha sido registrada. Un asesor se pondrá en contacto pronto.</p>
              </div>
            ) : (
              <form onSubmit={handleAffiliation} style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "400px" }}>
                <div>
                  <label className="form-label" style={{ fontSize: "13px" }}>Nombre del Interesado</label>
                  <input type="text" className="form-input" placeholder="Ej. Juan Pérez" required defaultValue={user?.nombre} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: "13px" }}>Teléfono de Contacto</label>
                  <input type="tel" className="form-input" placeholder="Ej. 300 123 4567" required />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-secondary" 
                  disabled={affiliationStatus === "submitting"}
                  style={{ alignSelf: "flex-start", marginTop: "8px" }}
                >
                  {affiliationStatus === "submitting" ? "Enviando..." : "Radicar Solicitud"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
