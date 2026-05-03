"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { COSTO_SO, COSTO_OFFICE, areas } from "../lib/data";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function DashboardModule() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      const [empRes, eqRes, tickRes] = await Promise.all([
        supabase.from("empleados").select("*"),
        supabase.from("equipos_con_costos").select("*"),
        supabase.from("tickets").select("*")
      ]);
      
      if (empRes.data) setEmployees(empRes.data);
      if (eqRes.data) setEquipment(eqRes.data);
      if (tickRes.data) setTickets(tickRes.data);
      setLoading(false);
    }
    loadDashboard();
  }, []);
  // --- Metrics ---
  const totalEmployees = employees.length;
  const totalEquipment = equipment.length;
  const totalTickets = tickets.length;
  const openTickets = tickets.filter((t) => t.estado === "pendiente").length;

  const sinSO = equipment.filter((e) => !e.so_licenciado).length;
  const sinOffice = equipment.filter((e) => !e.office_licenciado).length;
  const costoTotalRegularizacion = equipment.reduce(
    (acc, e) => acc + e.costo_total,
    0
  );

  const pctLicenciados = Math.round(
    ((totalEquipment - sinSO) / totalEquipment) * 100
  );

  // --- Alertas críticas ---
  type Alert = {
    type: "danger" | "warning" | "info" | "success";
    icon: string;
    title: string;
    message: string;
  };

  const alerts: Alert[] = [];

  // Equipos sin SO en áreas financieras (Riesgo de Cumplimiento Legal)
  const financialAreas = areas.filter((a) =>
    ["Contabilidad", "Cartera"].includes(a.nombre)
  );
  financialAreas.forEach((area) => {
    const sinSOenArea = equipment.filter(
      (e) => e.area_id === area.id && !e.so_licenciado
    );
    if (sinSOenArea.length > 0) {
      alerts.push({
        type: "danger",
        icon: "🚨",
        title: `Riesgo de Cumplimiento Legal: ${area.nombre}`,
        message: `${sinSOenArea.length} equipo(s) operando sin licencia de SO. Acción inmediata requerida por impacto legal.`,
      });
    }
  });

  // Áreas con deuda técnica mayor a $5.000.000 (Riesgo Financiero Crítico)
  areas.forEach((area) => {
    const costoArea = equipment
      .filter((e) => e.area_id === area.id)
      .reduce((acc, e) => acc + e.costo_total, 0);
    if (costoArea > 5000000) {
      alerts.push({
        type: "danger",
        icon: "💸",
        title: `Riesgo Financiero Crítico: ${area.nombre}`,
        message: `Deuda técnica acumulada de $${costoArea.toLocaleString("es-CO")} COP. Requiere escalamiento automático a Gerencia.`,
      });
    }
  });

  // Tickets críticos abiertos
  const criticalTickets = tickets.filter(
    (t) => t.tipo === 3 && t.estado === "pendiente"
  );
  if (criticalTickets.length > 0) {
    alerts.push({
      type: "warning",
      icon: "⚠️",
      title: `${criticalTickets.length} ticket(s) crítico(s) sin resolver`,
      message: "Requiere atención inmediata del equipo de TI.",
    });
  }

  if (sinOffice > 6) {
    alerts.push({
      type: "warning",
      icon: "📋",
      title: `${sinOffice} de ${totalEquipment} equipos sin Microsoft Office`,
      message: `Inversión requerida: $${(
        sinOffice * COSTO_OFFICE
      ).toLocaleString("es-CO")} COP`,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      type: "success",
      icon: "✅",
      title: "Sin alertas críticas",
      message: "Todos los sistemas operan con normalidad.",
    });
  }

  // --- Recomendaciones automáticas ---
  const recommendations: string[] = [];

  // --- Inventario por área (mini tabla) ---
  const inventoryByArea = areas.map((area) => {
    const areaEquip = equipment.filter((e) => e.area_id === area.id);
    const sinSOcount = areaEquip.filter((e) => !e.so_licenciado).length;
    const sinOfficeCount = areaEquip.filter((e) => !e.office_licenciado).length;
    const costo = areaEquip.reduce((acc, e) => acc + e.costo_total, 0);
    return {
      area: area.nombre,
      total: areaEquip.length,
      sinSO: sinSOcount,
      sinOffice: sinOfficeCount,
      costo,
      prioridad: area.prioridad,
    };
  });

  // --- Utilidad: limpiar emojis y caracteres no-ASCII problemáticos ---
  const cleanText = (text: string): string =>
    text.replace(/[\u{1F300}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu, "").trim();

  // --- Exportación a PDF (Reporte Ejecutivo Profesional) ---
  const handleExportarReporte = () => {
    const btn = document.getElementById("btn-export");
    if (btn) btn.textContent = "Generando PDF...";

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      const maxContentWidth = pageWidth - margin * 2;
      const date = new Date().toLocaleDateString("es-CO", {
        year: "numeric", month: "long", day: "numeric",
      });

      // Cursor Y que rastreamos en todo el documento
      let cursorY = 0;

      // Función helper para asegurar que hay espacio suficiente, si no, nueva página
      const ensureSpace = (needed: number) => {
        if (cursorY + needed > pageHeight - 25) {
          doc.addPage();
          cursorY = 20;
        }
      };

      // ===== HEADER (banda corporativa verde) =====
      doc.setFillColor(51, 129, 68);
      doc.rect(0, 0, pageWidth, 42, "F");

      // Logo Corporativo
      try {
        // El logo está en /public/logo.png, jsPDF en navegador puede cargarlo por URL
        doc.addImage("/logo.png", "PNG", margin, 6, 30, 30);
      } catch (err) {
        console.error("Logo no cargado en PDF", err);
      }

      // Accent bar (naranja ocre corporativo)
      doc.setFillColor(218, 147, 41);
      doc.rect(0, 42, pageWidth, 3, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.text("COOTRABAN", margin + 35, 18);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Cooperativa de Transportadores de Carga de Antioquia", margin + 35, 28);
      doc.text("Sistema de Gestion de Activos Tecnologicos", margin + 35, 35);

      doc.setFontSize(9);
      doc.text(`Fecha: ${date}`, pageWidth - margin, 18, { align: "right" });
      doc.text("Confidencial - Uso Ejecutivo", pageWidth - margin, 28, { align: "right" });

      // ===== TÍTULO DEL REPORTE =====
      cursorY = 56;
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text("REPORTE EJECUTIVO DE RIESGO TECNOLOGICO", margin, cursorY);

      // Línea accent (naranja ocre)
      cursorY += 4;
      doc.setDrawColor(218, 147, 41);
      doc.setLineWidth(1.5);
      doc.line(margin, cursorY, margin + 50, cursorY);
      cursorY += 12;

      // ===== SECCIÓN 1: RESUMEN EJECUTIVO =====
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("1. Resumen de Operacion", margin, cursorY);
      cursorY += 5;

      const equiposLicenciados = totalEquipment - sinSO;
      const pctLic = totalEquipment > 0 ? Math.round((equiposLicenciados / totalEquipment) * 100) : 0;

      autoTable(doc, {
        startY: cursorY,
        head: [["Indicador", "Valor", "Observacion"]],
        body: [
          ["Total Empleados", String(totalEmployees), "Registrados en la plataforma"],
          ["Total Equipos", String(totalEquipment), `${pctLic}% con SO licenciado`],
          ["Equipos sin SO", String(sinSO), sinSO > 0 ? "Requiere regularizacion" : "Cumplimiento total"],
          ["Equipos sin Office", String(sinOffice), sinOffice > 0 ? "Requiere regularizacion" : "Cumplimiento total"],
          ["Tickets Pendientes", String(openTickets), `${totalTickets} totales registrados`],
          ["Inversion Requerida", `$${costoTotalRegularizacion.toLocaleString("es-CO")} COP`, "Licenciamiento SO + Office"],
        ],
        theme: "striped",
        headStyles: { fillColor: [51, 129, 68], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 245, 250] },
        styles: { fontSize: 9, cellPadding: 4 },
        margin: { left: margin, right: margin },
      });
      cursorY = (doc as any).lastAutoTable.finalY + 12;

      // ===== SECCIÓN 2: ANÁLISIS POR ÁREA =====
      ensureSpace(30);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("2. Estado de Regularizacion por Area", margin, cursorY);
      cursorY += 5;

      const areaTableData = inventoryByArea
        .sort((a, b) => b.costo - a.costo)
        .map((row) => [
          row.area,
          `P${row.prioridad}`,
          String(row.total),
          String(row.sinSO),
          String(row.sinOffice),
          `$${row.costo.toLocaleString("es-CO")}`,
          row.costo > 1500000 ? "ALTO" : row.costo > 0 ? "MEDIO" : "BAJO",
        ]);

      autoTable(doc, {
        startY: cursorY,
        head: [["Area", "Prioridad", "Equipos", "Sin SO", "Sin Office", "Inversion", "Riesgo"]],
        body: areaTableData,
        theme: "grid",
        headStyles: { fillColor: [218, 147, 41], textColor: [255, 255, 255], fontStyle: "bold" },
        styles: { fontSize: 8, cellPadding: 3 },
        columnStyles: {
          5: { fontStyle: "bold" },
          6: { fontStyle: "bold" },
        },
        didParseCell: (data: any) => {
          // Colorear celda de riesgo
          if (data.column.index === 6 && data.section === "body") {
            const val = data.cell.raw;
            if (val === "ALTO") data.cell.styles.textColor = [220, 38, 38];
            else if (val === "MEDIO") data.cell.styles.textColor = [217, 119, 6];
            else data.cell.styles.textColor = [22, 163, 74];
          }
        },
        margin: { left: margin, right: margin },
      });
      cursorY = (doc as any).lastAutoTable.finalY + 12;

      // ===== SECCIÓN 3: ANALÍTICA DE SOPORTE =====
      ensureSpace(30);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("3. Analitica de Soporte Tecnico", margin, cursorY);
      cursorY += 5;

      const tipoLabels: Record<number, string> = {
        1: "Basico (Capacitacion)",
        2: "Tecnico (Hardware/Software)",
        3: "Critico (Impacto operativo)",
        4: "Servicio (Instalaciones/Config.)",
      };

      autoTable(doc, {
        startY: cursorY,
        head: [["Tipo", "Clasificacion", "Cantidad", "% del Total"]],
        body: [1, 2, 3, 4].map((tipo) => {
          const count = tickets.filter((t) => t.tipo === tipo).length;
          const pct = totalTickets > 0 ? ((count / totalTickets) * 100).toFixed(1) : "0.0";
          return [`Tipo ${tipo}`, tipoLabels[tipo], String(count), `${pct}%`];
        }),
        theme: "striped",
        headStyles: { fillColor: [51, 129, 68], textColor: [255, 255, 255] },
        styles: { fontSize: 9, cellPadding: 3 },
        margin: { left: margin, right: margin },
      });
      cursorY = (doc as any).lastAutoTable.finalY + 12;

      // ===== SECCIÓN 4: ALERTAS CRÍTICAS =====
      if (alerts.length > 0) {
        ensureSpace(30);
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(17, 24, 39);
        doc.text("4. Alertas Criticas", margin, cursorY);
        cursorY += 5;

        const alertRows = alerts.map((a) => [
          a.type === "danger" ? "CRITICO" : a.type === "warning" ? "ADVERTENCIA" : "INFO",
          cleanText(a.title),
          cleanText(a.message),
        ]);

        autoTable(doc, {
          startY: cursorY,
          head: [["Severidad", "Alerta", "Detalle"]],
          body: alertRows,
          theme: "grid",
          headStyles: { fillColor: [180, 50, 50], textColor: [255, 255, 255] },
          styles: { fontSize: 8, cellPadding: 3 },
          columnStyles: {
            0: { cellWidth: 28, fontStyle: "bold" },
            1: { cellWidth: 55, fontStyle: "bold" },
          },
          didParseCell: (data: any) => {
            if (data.column.index === 0 && data.section === "body") {
              const val = data.cell.raw;
              if (val === "CRITICO") data.cell.styles.textColor = [220, 38, 38];
              else if (val === "ADVERTENCIA") data.cell.styles.textColor = [217, 119, 6];
            }
          },
          margin: { left: margin, right: margin },
        });
        cursorY = (doc as any).lastAutoTable.finalY + 12;
      }

      // ===== SECCIÓN 5: RECOMENDACIONES ESTRATÉGICAS =====
      ensureSpace(30);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("5. Recomendaciones Estrategicas", margin, cursorY);
      cursorY += 5;

      const recRows = recommendations.map((rec, i) => [
        String(i + 1),
        cleanText(rec),
      ]);

      autoTable(doc, {
        startY: cursorY,
        head: [["#", "Recomendacion"]],
        body: recRows,
        theme: "striped",
        headStyles: { fillColor: [218, 147, 41], textColor: [255, 255, 255] },
        styles: { fontSize: 9, cellPadding: 4 },
        columnStyles: { 0: { cellWidth: 12, halign: "center", fontStyle: "bold" } },
        margin: { left: margin, right: margin },
      });
      cursorY = (doc as any).lastAutoTable.finalY + 12;

      // ===== SECCIÓN 6: PROGRESO DE LICENCIAMIENTO =====
      ensureSpace(25);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("6. Indicador de Cumplimiento", margin, cursorY);
      cursorY += 8;

      // Barra de progreso visual
      const barWidth = maxContentWidth;
      const barHeight = 10;
      const fillWidth = (pctLic / 100) * barWidth;

      // Fondo barra
      doc.setFillColor(229, 231, 235);
      doc.roundedRect(margin, cursorY, barWidth, barHeight, 2, 2, "F");

      // Llenado
      const barColor: [number, number, number] = pctLic >= 80 ? [51, 129, 68] : pctLic >= 50 ? [218, 147, 41] : [180, 50, 50];
      doc.setFillColor(...barColor);
      if (fillWidth > 0) {
        doc.roundedRect(margin, cursorY, fillWidth, barHeight, 2, 2, "F");
      }

      // Texto sobre barra
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      if (fillWidth > 30) {
        doc.text(`${pctLic}%`, margin + fillWidth / 2, cursorY + 7, { align: "center" });
      }

      cursorY += barHeight + 5;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 100, 100);
      doc.text(`Progreso de licenciamiento de SO: ${pctLic}% (${equiposLicenciados} de ${totalEquipment} equipos)`, margin, cursorY);
      cursorY += 14;

      // ===== FIRMA / CIERRE =====
      ensureSpace(30);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(margin, cursorY, pageWidth - margin, cursorY);
      cursorY += 8;

      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(120, 120, 120);
      doc.text("Este reporte fue generado automaticamente por el Sistema de Gestion TI de COOTRABAN.", margin, cursorY);
      cursorY += 5;
      doc.text("Los datos reflejan el estado actual de la infraestructura tecnologica de la cooperativa.", margin, cursorY);
      cursorY += 5;
      doc.text(`Generado el ${date} - Departamento de Sistemas - NIT: 890.933.955`, margin, cursorY);

      // ===== PIE DE PÁGINA EN TODAS LAS PÁGINAS =====
      const totalPages = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7);
        doc.setTextColor(170, 170, 170);
        doc.text(
          `COOTRABAN | Reporte Ejecutivo de Riesgo Tecnologico | Pagina ${i} de ${totalPages}`,
          pageWidth / 2,
          pageHeight - 8,
          { align: "center" }
        );
      }

      // ===== GUARDAR =====
      doc.save(`Reporte_Ejecutivo_TI_COOTRABAN_${new Date().toISOString().split("T")[0]}.pdf`);

      if (btn) btn.textContent = "PDF Generado";
      setTimeout(() => {
        if (btn) btn.textContent = "Generar Reporte Ejecutivo (PDF)";
      }, 3000);
    } catch (error) {
      console.error("Error generating PDF:", error);
      if (btn) btn.textContent = "Error al generar";
      setTimeout(() => {
        if (btn) btn.textContent = "Generar Reporte Ejecutivo (PDF)";
      }, 3000);
    }
  };

  // Priorizar áreas con mayor costo
  const areaRisk = inventoryByArea
    .filter((r) => r.costo > 0)
    .sort((a, b) => b.costo - a.costo);

  if (areaRisk.length > 0) {
    const topArea = areaRisk[0];
    recommendations.push(
      `🎯 Acción prioritaria: Regularizar ${topArea.total} equipo(s) en ${topArea.area} para mitigar riesgos operativos (Inversión estimada: $${topArea.costo.toLocaleString("es-CO")})`
    );
  }

  // --- Analítica de Soporte ---
  const tipoCounts = {
    1: tickets.filter(t => t.tipo === 1).length,
    2: tickets.filter(t => t.tipo === 2).length,
    3: tickets.filter(t => t.tipo === 3).length,
    4: tickets.filter(t => t.tipo === 4).length,
  };
  const maxTipo = Object.entries(tipoCounts).reduce((a, b) => a[1] > b[1] ? a : b);

  if (tipoCounts[1] >= 2 || maxTipo[0] === "1") {
    recommendations.push(
      `📚 La carga principal de soporte es de Tipo 1 (Básico). Se recomienda programar capacitaciones generales sobre el uso del sistema para reducir la carga de TI.`
    );
  } else if (maxTipo[0] === "2") {
    recommendations.push(
      `🔧 Alta incidencia de tickets Tipo 2 (Técnico). Evaluar el estado de los equipos más antiguos y programar mantenimientos preventivos.`
    );
  }

  recommendations.push(
    `💡 Licenciamiento total estimado: $${costoTotalRegularizacion.toLocaleString(
      "es-CO"
    )} COP. Considerar acuerdo corporativo con Microsoft para descuentos por volumen.`
  );

  return (
    <div>
      <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h2>Dashboard Ejecutivo</h2>
          <p>
            Vista consolidada de la gestión tecnológica de COOTRABAN
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            id="btn-export"
            className="btn btn-primary"
            style={{ 
              background: "linear-gradient(135deg, var(--accent-secondary) 0%, var(--accent-primary) 100%)", 
              border: "none", 
              color: "white",
              fontWeight: "700",
              boxShadow: "0 4px 15px rgba(51, 129, 68, 0.3)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "0 24px",
              height: "44px"
            }}
            onClick={handleExportarReporte}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
            Generar Reporte Ejecutivo (PDF)
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card indigo">
          <div className="stat-label">Empleados</div>
          <div className="stat-value">{totalEmployees}</div>
          <div className="stat-detail">Registrados en el sistema</div>
        </div>
        <div className="stat-card blue">
          <div className="stat-label">Equipos</div>
          <div className="stat-value">{totalEquipment}</div>
          <div className="stat-detail">
            {pctLicenciados}% con SO licenciado
          </div>
        </div>
        <div className="stat-card amber">
          <div className="stat-label">Tickets Abiertos</div>
          <div className="stat-value">{openTickets}</div>
          <div className="stat-detail">
            {totalTickets} totales registrados
          </div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Costo Regularización</div>
          <div className="stat-value" style={{ fontSize: "24px" }}>
            ${costoTotalRegularizacion.toLocaleString("es-CO")}
          </div>
          <div className="stat-detail">COP – SO + Office pendiente</div>
        </div>
      </div>

      {/* === CHARTS ROW: Donut + Bar === */}
      <div className="grid-2 mb-md">
        {/* Donut Chart: Cumplimiento de Licenciamiento */}
        <div className="card">
          <div className="card-header">
            <h3>📊 Cumplimiento de Licenciamiento</h3>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "32px", flexWrap: "wrap" }}>
              {/* SVG Donut */}
              <div style={{ position: "relative", width: "180px", height: "180px" }}>
                <svg viewBox="0 0 36 36" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                  {/* Background ring */}
                  <circle cx="18" cy="18" r="15.91549430918954" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                  {/* SO licenciado */}
                  <circle cx="18" cy="18" r="15.91549430918954" fill="none"
                    stroke="#338144" strokeWidth="3"
                    strokeDasharray={`${totalEquipment > 0 ? ((totalEquipment - sinSO) / totalEquipment) * 100 : 0} ${100 - (totalEquipment > 0 ? ((totalEquipment - sinSO) / totalEquipment) * 100 : 0)}`}
                    strokeLinecap="round"
                    style={{ transition: "stroke-dasharray 1s ease" }}
                  />
                  {/* Office licenciado (inner ring) */}
                  <circle cx="18" cy="18" r="12" fill="none"
                    stroke="#da9329" strokeWidth="2.5"
                    strokeDasharray={`${totalEquipment > 0 ? ((totalEquipment - sinOffice) / totalEquipment) * 100 : 0} ${100 - (totalEquipment > 0 ? ((totalEquipment - sinOffice) / totalEquipment) * 100 : 0)}`}
                    strokeLinecap="round"
                    style={{ transition: "stroke-dasharray 1s ease" }}
                  />
                </svg>
                {/* Center label */}
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>
                    {pctLicenciados}%
                  </span>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>SO Licenciado</span>
                </div>
              </div>
              {/* Legend */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "#338144" }} />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>Windows Licenciado</div>
                    <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{totalEquipment - sinSO} de {totalEquipment} equipos</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "#da9329" }} />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>Office Licenciado</div>
                    <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{totalEquipment - sinOffice} de {totalEquipment} equipos</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "#e5e7eb" }} />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>Sin Licencia</div>
                    <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{sinSO} SO + {sinOffice} Office</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Bar Chart: Inversión por Área */}
        <div className="card">
          <div className="card-header">
            <h3>💰 Inversión Requerida por Área</h3>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {(() => {
                const sorted = [...inventoryByArea].sort((a, b) => b.costo - a.costo);
                const maxCosto = sorted.length > 0 ? sorted[0].costo : 1;
                const barColors = ["#338144", "#da9329", "#e67e22", "#27ae60", "#95a5a6"];
                return sorted.map((row, i) => (
                  <div key={row.area}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{row.area}</span>
                      <span className="mono" style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                        ${row.costo.toLocaleString("es-CO")}
                      </span>
                    </div>
                    <div style={{ height: "10px", background: "rgba(0,0,0,0.05)", borderRadius: "5px", overflow: "hidden" }}>
                      <div style={{
                        height: "100%",
                        width: maxCosto > 0 ? `${(row.costo / maxCosto) * 100}%` : "0%",
                        background: `linear-gradient(90deg, ${barColors[i % barColors.length]}, ${barColors[i % barColors.length]}dd)`,
                        borderRadius: "5px",
                        transition: "width 1s ease",
                      }} />
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* === CHARTS ROW 2: Tickets Donut + Alertas === */}
      <div className="grid-2 mb-md">
        {/* Donut: Distribución de Tickets por Tipo */}
        <div className="card">
          <div className="card-header">
            <h3>📋 Distribución de Tickets</h3>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "32px", flexWrap: "wrap" }}>
              {/* SVG Pie-style donut */}
              <div style={{ position: "relative", width: "160px", height: "160px" }}>
                <svg viewBox="0 0 36 36" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                  {(() => {
                    const colors = ["#da9329", "#e67e22", "#e74c3c", "#338144"];
                    const counts = [tipoCounts[1], tipoCounts[2], tipoCounts[3], tipoCounts[4]];
                    const total = counts.reduce((a, b) => a + b, 0);
                    let offset = 0;
                    if (total === 0) return <circle cx="18" cy="18" r="15.91549430918954" fill="none" stroke="#e5e7eb" strokeWidth="3.5" />;
                    return counts.map((count, idx) => {
                      const pct = (count / total) * 100;
                      const el = (
                        <circle key={idx} cx="18" cy="18" r="15.91549430918954" fill="none"
                          stroke={colors[idx]} strokeWidth="3.5"
                          strokeDasharray={`${pct} ${100 - pct}`}
                          strokeDashoffset={`${-offset}`}
                          style={{ transition: "all 1s ease" }}
                        />
                      );
                      offset += pct;
                      return el;
                    });
                  })()}
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: "24px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>{totalTickets}</span>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>Total</span>
                </div>
              </div>
              {/* Legend */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  { label: "Básico", count: tipoCounts[1], color: "#da9329", icon: "📘" },
                  { label: "Técnico", count: tipoCounts[2], color: "#e67e22", icon: "🔧" },
                  { label: "Crítico", count: tipoCounts[3], color: "#e74c3c", icon: "🚨" },
                  { label: "Servicio", count: tipoCounts[4], color: "#338144", icon: "📦" },
                ].map((item) => (
                  <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: item.color, flexShrink: 0 }} />
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "12px", color: "var(--text-primary)", fontWeight: 600 }}>{item.icon} {item.label}</span>
                      <span className="mono" style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {item.count} ({totalTickets > 0 ? ((item.count / totalTickets) * 100).toFixed(0) : 0}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Stacked bar */}
            <div style={{ marginTop: "20px" }}>
              <div style={{ display: "flex", height: "10px", borderRadius: "5px", overflow: "hidden" }}>
                {totalTickets > 0 && (
                  <>
                    <div style={{ width: `${(tipoCounts[1]/totalTickets)*100}%`, background: "#da9329", transition: "width 1s ease" }} />
                    <div style={{ width: `${(tipoCounts[2]/totalTickets)*100}%`, background: "#e67e22", transition: "width 1s ease" }} />
                    <div style={{ width: `${(tipoCounts[3]/totalTickets)*100}%`, background: "#e74c3c", transition: "width 1s ease" }} />
                    <div style={{ width: `${(tipoCounts[4]/totalTickets)*100}%`, background: "#338144", transition: "width 1s ease" }} />
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Alertas */}
        <div className="card">
          <div className="card-header">
            <h3>🚨 Alertas Críticas</h3>
            <span className="badge badge-danger">{alerts.length}</span>
          </div>
          <div className="card-body">
            {alerts.map((alert, i) => (
              <div
                key={i}
                className={`alert alert-${alert.type}`}
                style={
                  alert.type === "danger"
                    ? {
                        borderLeft: "4px solid #ff4757",
                        background: "rgba(255, 71, 87, 0.1)",
                        boxShadow: "0 0 20px rgba(255, 71, 87, 0.2)",
                        transform: "scale(1.02)",
                        transition: "all 0.3s ease",
                      }
                    : {}
                }
              >
                <span className="alert-icon" style={alert.type === "danger" ? { fontSize: "24px" } : {}}>{alert.icon}</span>
                <div className="alert-content">
                  <strong style={alert.type === "danger" ? { color: "#ff4757", fontSize: "15px" } : {}}>{alert.title}</strong>
                  <div style={alert.type === "danger" ? { color: "var(--text-primary)", fontWeight: 500, marginTop: "4px" } : {}}>
                    {alert.message}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recomendaciones */}
      <div className="card mb-md">
        <div className="card-header">
          <h3>💡 Recomendaciones Técnicas</h3>
        </div>
        <div className="card-body">
          {recommendations.map((rec, i) => (
            <div
              key={i}
              style={{
                padding: "12px 16px",
                background: "var(--bg-glass)",
                borderRadius: "var(--radius-sm)",
                marginBottom: "8px",
                fontSize: "13px",
                lineHeight: "1.5",
                color: "var(--text-secondary)",
                borderLeft: "3px solid var(--accent-primary)",
              }}
            >
              {rec}
            </div>
          ))}
        </div>
      </div>

      {/* Tabla resumen inventario por área */}
      <div className="card">
        <div className="card-header">
          <h3>📊 Estado de Regularización por Área</h3>
        </div>
        <div className="card-body">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Área</th>
                  <th>Prioridad</th>
                  <th>Equipos</th>
                  <th>Sin SO</th>
                  <th>Sin Office</th>
                  <th>Costo Total</th>
                  <th>Riesgo</th>
                </tr>
              </thead>
              <tbody>
                {inventoryByArea
                  .sort((a, b) => b.costo - a.costo)
                  .map((row, i) => {
                    const riskLevel =
                      row.costo > 1500000
                        ? "danger"
                        : row.costo > 0
                        ? "warning"
                        : "success";
                    const riskLabel =
                      row.costo > 1500000
                        ? "Alto"
                        : row.costo > 0
                        ? "Medio"
                        : "OK";
                    return (
                      <tr key={i}>
                        <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                          {row.area}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              row.prioridad <= 2
                                ? "badge-danger"
                                : "badge-muted"
                            }`}
                          >
                            P{row.prioridad}
                          </span>
                        </td>
                        <td>{row.total}</td>
                        <td>
                          {row.sinSO > 0 ? (
                            <span className="text-danger">{row.sinSO}</span>
                          ) : (
                            <span className="text-success">0</span>
                          )}
                        </td>
                        <td>
                          {row.sinOffice > 0 ? (
                            <span className="text-warning">{row.sinOffice}</span>
                          ) : (
                            <span className="text-success">0</span>
                          )}
                        </td>
                        <td className="mono">
                          ${row.costo.toLocaleString("es-CO")}
                        </td>
                        <td>
                          <span className={`badge badge-${riskLevel}`}>
                            {riskLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Progress bar: % licenciado */}
          <div className="mt-lg">
            <div
              className="flex items-center justify-between"
              style={{ marginBottom: "6px" }}
            >
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                Progreso de licenciamiento general
              </span>
              <span
                className="mono"
                style={{ fontSize: "12px", color: "var(--text-secondary)" }}
              >
                {pctLicenciados}%
              </span>
            </div>
            <div className="progress-bar">
              <div
                className={`progress-fill ${
                  pctLicenciados >= 80
                    ? "green"
                    : pctLicenciados >= 50
                    ? "amber"
                    : "red"
                }`}
                style={{ width: `${pctLicenciados}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
