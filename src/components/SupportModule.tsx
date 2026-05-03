"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import {
  areas,
  type Ticket,
  type TicketEstado,
} from "../lib/data";
import { useAuth } from "../lib/auth";

export default function SupportModule() {
  const { user } = useAuth();
  const isLider = user?.role === "lider_sistemas";
  const [ticketList, setTicketList] = useState<Ticket[]>([]);
  const [employeeList, setEmployeeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filterEstado, setFilterEstado] = useState<TicketEstado | "all">("all");

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      // Cargar empleados para los selects
      const { data: empData } = await supabase.from("empleados").select("id, nombre_completo, cargo");
      if (empData) setEmployeeList(empData);

      // Cargar tickets
      let query = supabase.from("tickets").select("*").order("created_at", { ascending: false });
      if (!isLider && user?.empleadoId) {
        query = query.eq("empleado_id", user.empleadoId);
      }
      const { data: tickData } = await query;
      
      if (tickData) {
        const mapped: Ticket[] = tickData.map(t => ({
          id: t.id,
          empleadoId: t.empleado_id,
          descripcion: t.descripcion,
          tipo: t.tipo,
          tipoLabel: t.tipo_label,
          estado: t.estado as TicketEstado,
          createdAt: t.created_at,
        }));
        setTicketList(mapped);
      }
      setLoading(false);
    }
    fetchData();
  }, [isLider, user?.empleadoId]);
  const [filterTipo, setFilterTipo] = useState<string>("all");

  // Form state
  const [formEmpleado, setFormEmpleado] = useState(employeeList[0]?.id ?? "");
  const [formDescripcion, setFormDescripcion] = useState("");

  const getEmployeeName = (id: string) => {
    const emp = employeeList.find((e) => e.id === id);
    return emp ? emp.nombre_completo : "Desconocido";
  };

  const getEmployeeArea = (id: string) => {
    const emp = employeeList.find((e) => e.id === id);
    if (!emp) return "—";
    return areas.find((a) => a.id === emp.areaId)?.nombre ?? "—";
  };

  const filteredTickets = ticketList.filter((t) => {
    if (filterEstado !== "all" && t.estado !== filterEstado) return false;
    if (filterTipo !== "all" && t.tipo !== Number(filterTipo)) return false;
    return true;
  });

  const getTimeElapsed = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h`;
    return `${Math.floor(hours / 24)} d`;
  };

  const handleDescripcionChange = (desc: string) => {
    setFormDescripcion(desc);
  };

  const handleSubmit = async () => {
    if (!formEmpleado || !formDescripcion.trim())
      return;

    const descLower = formDescripcion.toLowerCase();
    let tipo = 1;
    let tipoLabel = 'Básico / Capacitación';

    if (/(urgente|no puedo|ca[ií]do|bloqueado)/.test(descLower)) {
      tipo = 3;
      tipoLabel = 'Crítico / Urgente';
    } else if (/(error|falla|virus|pantalla)/.test(descLower)) {
      tipo = 2;
      tipoLabel = 'Técnico / Sistemas';
    } else if (/(solicitud|pendiente|instalaci[oó]n|nuevo|configurar)/.test(descLower)) {
      tipo = 4;
      tipoLabel = 'Servicio / Soporte';
    } else if (/(no s[eé]|c[oó]mo|ayuda)/.test(descLower)) {
      tipo = 1;
      tipoLabel = 'Básico / Capacitación';
    }

    const newTicketData = {
      empleado_id: formEmpleado,
      descripcion: formDescripcion.trim(),
      tipo: tipo,
      tipo_label: tipoLabel,
      estado: "pendiente",
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase.from("tickets").insert([newTicketData]).select().single();

    if (!error && data) {
      const newTicket: Ticket = {
        id: data.id,
        empleadoId: data.empleado_id,
        descripcion: data.descripcion,
        tipo: data.tipo,
        tipoLabel: data.tipo_label,
        estado: data.estado as TicketEstado,
        createdAt: data.created_at,
      };
      setTicketList([newTicket, ...ticketList]);
      setShowModal(false);
      setFormDescripcion("");
    } else if (error) {
      alert("Error al crear ticket: " + error.message);
    }
  };

  const updateEstado = async (id: string, nuevoEstado: TicketEstado) => {
    const updateData: any = { estado: nuevoEstado };
    const { error } = await supabase.from("tickets").update(updateData).eq("id", id);
    if (!error) {
      setTicketList(
        ticketList.map((t) => (t.id === id ? { ...t, estado: nuevoEstado } : t))
      );
    } else {
      alert("Error al actualizar: " + error.message);
    }
  };

  const tipoColors: Record<number, string> = {
    1: "badge-info",
    2: "badge-warning",
    3: "badge-danger",
    4: "badge-indigo",
  };

  const tipoIcons: Record<number, string> = {
    1: "📘",
    2: "🔧",
    3: "🚨",
    4: "📦",
  };

  const estadoColors: Record<string, string> = {
    pendiente: "badge-danger",
    en_atencion: "badge-warning",
    resuelto: "badge-success",
  };

  const estadoLabels: Record<string, string> = {
    pendiente: "Pendiente",
    en_atencion: "En atención",
    resuelto: "Resuelto",
  };

  // Stats
  const totalAbierto = ticketList.filter((t) => t.estado === "pendiente").length;
  const totalEnProceso = ticketList.filter((t) => t.estado === "en_atencion").length;
  const totalResuelto = ticketList.filter((t) => t.estado === "resuelto").length;

  return (
    <div>
      <div className="page-header">
        <h2>{isLider ? "Módulo de Soporte" : "Mis Requerimientos"}</h2>
        <p>
          Sistema de tickets con clasificación automática por palabras clave
        </p>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card red">
          <div className="stat-label">Pendientes</div>
          <div className="stat-value">{totalAbierto}</div>
          <div className="stat-detail">Requieren atención</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-label">En Atención</div>
          <div className="stat-value">{totalEnProceso}</div>
          <div className="stat-detail">En resolución</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Resueltos</div>
          <div className="stat-value">{totalResuelto}</div>
          <div className="stat-detail">Completados</div>
        </div>
        <div className="stat-card indigo">
          <div className="stat-label">Total Tickets</div>
          <div className="stat-value">{ticketList.length}</div>
          <div className="stat-detail">Histórico</div>
        </div>
      </div>



      {/* Actions Bar */}
      <div
        className="flex items-center justify-between"
        style={{ marginBottom: "20px" }}
      >
        <div className="flex items-center gap-md">
          <select
            id="filter-estado"
            className="form-select"
            style={{ width: "160px" }}
            value={filterEstado}
            onChange={(e) =>
              setFilterEstado(e.target.value as TicketEstado | "all")
            }
          >
            <option value="all">Todos los Estados</option>
            <option value="pendiente">🔴 Pendiente</option>
            <option value="en_atencion">🟡 En atención</option>
            <option value="resuelto">🟢 Resuelto</option>
          </select>
          <select
            id="filter-tipo"
            className="form-select"
            style={{ width: "160px" }}
            value={filterTipo}
            onChange={(e) => setFilterTipo(e.target.value)}
          >
            <option value="all">Todos los Tipos</option>
            <option value="1">Tipo 1 – Básico</option>
            <option value="2">Tipo 2 – Técnico</option>
            <option value="3">Tipo 3 – Crítico</option>
            <option value="4">Tipo 4 – Servicio</option>
          </select>
        </div>
        {!isLider && (
          <button
            id="btn-new-ticket"
            className="btn btn-primary"
            style={{
              background: "linear-gradient(135deg, var(--accent-secondary) 0%, var(--accent-primary) 100%)",
              border: "none",
              color: "white",
              fontWeight: "700",
              boxShadow: "0 4px 12px rgba(51, 129, 68, 0.25)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "0 20px",
              height: "40px"
            }}
            onClick={() => {
              // Si es empleado, preseleccionar su propio ID
              setFormEmpleado(user?.empleadoId ?? employeeList[0]?.id ?? "");
              setFormDescripcion("");
              setShowModal(true);
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14"></path>
            </svg>
            Solicitar Soporte
          </button>
        )}
      </div>

      {/* Ticket List */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  {isLider && <th>Empleado</th>}
                  {isLider && <th>Área</th>}
                  <th>Descripción</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Tiempo</th>
                  <th style={{ textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted" style={{ padding: "40px" }}>
                      ⏳ Cargando tickets desde Supabase...
                    </td>
                  </tr>
                ) : filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted" style={{ padding: "40px" }}>
                      No se encontraron tickets en esta categoría
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((tk) => (
                    <tr key={tk.id}>
                      <td className="mono" style={{ fontSize: "12px" }}>
                        {tk.id}
                      </td>
                      {isLider && (
                        <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                          {getEmployeeName(tk.empleadoId)}
                        </td>
                      )}
                      {isLider && (
                        <td style={{ fontSize: "13px" }}>
                          {getEmployeeArea(tk.empleadoId)}
                        </td>
                      )}
                      <td
                        style={{
                          maxWidth: "280px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={tk.descripcion}
                      >
                        {tk.descripcion}
                      </td>
                      <td>
                        <span className={`badge ${tipoColors[tk.tipo]}`}>
                          {tipoIcons[tk.tipo]} {tk.tipoLabel}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${estadoColors[tk.estado]}`}>
                          {estadoLabels[tk.estado]}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        ⏱️ {getTimeElapsed(tk.createdAt)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {isLider && tk.estado !== "resuelto" && (
                          <div className="flex gap-sm" style={{ justifyContent: "flex-end" }}>
                            {tk.estado === "pendiente" && (
                              <button
                                className="btn btn-sm"
                                style={{ 
                                  background: "var(--accent-warning)", 
                                  color: "white", 
                                  border: "none",
                                  fontWeight: "700",
                                  padding: "6px 12px",
                                  borderRadius: "6px",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px"
                                }}
                                onClick={() => updateEstado(tk.id, "en_atencion" as any)}
                              >
                                <span>▶</span> Atender
                              </button>
                            )}
                            <button
                              className="btn btn-sm"
                              style={{ 
                                background: "var(--accent-secondary)", 
                                color: "white", 
                                border: "none",
                                fontWeight: "700",
                                padding: "6px 12px",
                                borderRadius: "6px",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px"
                              }}
                              onClick={() => updateEstado(tk.id, "resuelto")}
                            >
                              <span>✓</span> Resolver
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Nuevo Ticket de Soporte</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Empleado Solicitante</label>
                <select
                  id="input-ticket-empleado"
                  className="form-select"
                  value={formEmpleado}
                  onChange={(e) => setFormEmpleado(e.target.value)}
                  disabled={!isLider}
                >
                  {isLider ? (
                    employeeList.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.nombre_completo} ({emp.cargo})
                      </option>
                    ))
                  ) : (
                    <option value={user?.empleadoId ?? ""}>
                      {user?.nombre} (Yo)
                    </option>
                  )}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Descripción del Problema</label>
                <textarea
                  id="input-ticket-desc"
                  className="form-textarea"
                  placeholder='Describe el problema. Usa palabras clave como "error", "urgente", "no sé", "instalación" para activar la clasificación automática...'
                  value={formDescripcion}
                  onChange={(e) => handleDescripcionChange(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Cancelar
              </button>
              <button
                id="btn-save-ticket"
                className="btn btn-primary"
                onClick={handleSubmit}
              >
                Crear Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
