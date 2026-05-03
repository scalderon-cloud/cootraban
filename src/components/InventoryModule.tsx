"use client";

import { useState, useMemo, useEffect } from "react";
import { supabase } from "../lib/supabase";
import {
  areas,
  calcularCostos,
  COSTO_SO,
  COSTO_OFFICE,
  type Equipment,
} from "../lib/data";
import { useAuth } from "../lib/auth";
import { validateNombreEquipo } from "../lib/validators";

// ---------------------------------------------------------------------------
// Constantes de paginación
// ---------------------------------------------------------------------------
const PAGE_SIZE = 10;

export default function InventoryModule() {
  const { user } = useAuth();
  const [equipList, setEquipList] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [filterArea, setFilterArea] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    async function fetchEquipment() {
      setLoading(true);
      // Leer desde la VISTA equipos_con_costos para no calcular en frontend
      const { data, error } = await supabase
        .from("equipos_con_costos")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching equipment:", error);
      } else if (data) {
        const mapped: Equipment[] = data.map(d => ({
          id: d.id,
          nombre: d.nombre,
          tipo: d.tipo as any,
          areaId: d.area_id,
          soLicenciado: d.so_licenciado,
          officeLicenciado: d.office_licenciado,
          costoRegSO: d.costo_reg_so,
          costoRegOffice: d.costo_reg_office,
          costoTotal: d.costo_total,
          createdAt: d.created_at,
          updatedAt: d.updated_at,
          updatedBy: d.updated_by,
        }));
        setEquipList(mapped);
      }
      setLoading(false);
    }
    fetchEquipment();
  }, []);

  // Form state
  const [formNombre, setFormNombre] = useState("");
  const [formTipo, setFormTipo] = useState<Equipment["tipo"]>("Desktop");
  const [formArea, setFormArea] = useState(areas[0].id);
  const [formSO, setFormSO] = useState(false);
  const [formOffice, setFormOffice] = useState(false);

  // Validation state
  const [nombreError, setNombreError] = useState("");

  const getAreaName = (areaId: string) =>
    areas.find((a) => a.id === areaId)?.nombre ?? "—";

  // --- Memoized state (Optimización de rendimiento) ---
  const filteredEquipment = useMemo(() => {
    return filterArea === "all"
      ? equipList
      : equipList.filter((e) => e.areaId === filterArea);
  }, [equipList, filterArea]);

  const areaRanking = useMemo(() => {
    return areas
      .map((area) => {
        const areaEquip = equipList.filter((e) => e.areaId === area.id);
        const totalCost = areaEquip.reduce((acc, e) => acc + e.costoTotal, 0);
        const sinSO = areaEquip.filter((e) => !e.soLicenciado).length;
        const sinOffice = areaEquip.filter((e) => !e.officeLicenciado).length;
        const riskIndex = totalCost * (6 - area.prioridad);
        return { area, totalCost, sinSO, sinOffice, riskIndex, count: areaEquip.length };
      })
      .filter((r) => r.count > 0)
      .sort((a, b) => b.riskIndex - a.riskIndex);
  }, [equipList]);

  // --- Paginación ---
  const totalPages = Math.max(1, Math.ceil(filteredEquipment.length / PAGE_SIZE));
  const paginatedEquipment = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredEquipment.slice(start, start + PAGE_SIZE);
  }, [filteredEquipment, currentPage]);

  const handleFilterChange = (areaId: string) => {
    setFilterArea(areaId);
    setCurrentPage(1);
  };

  const handleNombreChange = (nombre: string) => {
    setFormNombre(nombre);
    const validation = validateNombreEquipo(nombre);
    setNombreError(validation.valid ? "" : validation.error);
  };

  const openCreate = () => {
    setEditId(null);
    setFormNombre("");
    setFormTipo("Desktop");
    setFormArea(areas[0].id);
    setFormSO(false);
    setFormOffice(false);
    setNombreError("");
    setShowModal(true);
  };

  const openEdit = (eq: Equipment) => {
    setEditId(eq.id);
    setFormNombre(eq.nombre);
    setFormTipo(eq.tipo);
    setFormArea(eq.areaId);
    setFormSO(eq.soLicenciado);
    setFormOffice(eq.officeLicenciado);
    setNombreError("");
    setShowModal(true);
  };

  const isFormValid = (): boolean => {
    return validateNombreEquipo(formNombre).valid && formArea.length > 0;
  };

  const handleSubmit = async () => {
    const validation = validateNombreEquipo(formNombre);
    if (!validation.valid) {
      setNombreError(validation.error);
      return;
    }
    if (!formArea) return;

    const costs = calcularCostos(formSO, formOffice);

    const commonData = {
      nombre: formNombre.trim(),
      tipo: formTipo,
      area_id: formArea,
      so_licenciado: formSO,
      office_licenciado: formOffice,
      updated_at: new Date().toISOString(),
      updated_by: user?.nombre || "Usuario",
    };

    if (editId) {
      const { error } = await supabase
        .from("equipos")
        .update(commonData)
        .eq("id", editId);
        
      if (!error) {
        setEquipList((prev) =>
          prev.map((e) =>
            e.id === editId
              ? {
                  ...e,
                  nombre: commonData.nombre,
                  tipo: commonData.tipo,
                  areaId: commonData.area_id,
                  soLicenciado: commonData.so_licenciado,
                  officeLicenciado: commonData.office_licenciado,
                  ...costs,
                  updatedAt: commonData.updated_at,
                  updatedBy: commonData.updated_by,
                }
              : e
          )
        );
      } else {
        alert("Error al actualizar: " + error.message);
      }
    } else {
      const { data, error } = await supabase
        .from("equipos")
        .insert([{ ...commonData, created_at: new Date().toISOString() }])
        .select()
        .single();
        
      if (!error && data) {
        const newEq: Equipment = {
          id: data.id,
          nombre: data.nombre,
          tipo: data.tipo,
          areaId: data.area_id,
          soLicenciado: data.so_licenciado,
          officeLicenciado: data.office_licenciado,
          ...costs,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
          updatedBy: data.updated_by,
        };
        setEquipList((prev) => [newEq, ...prev]);
      } else if (error) {
        alert("Error al registrar: " + error.message);
      }
    }

    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("¿Estás seguro de eliminar este equipo?")) {
      const { error } = await supabase.from("equipos").delete().eq("id", id);
      if (!error) {
        setEquipList((prev) => prev.filter((e) => e.id !== id));
      } else {
        alert("Error al eliminar: " + error.message);
      }
    }
  };

  const totalCostoGlobal = equipList.reduce((acc, e) => acc + e.costoTotal, 0);

  return (
    <div>
      <div className="page-header">
        <h2>Módulo de Inventario</h2>
        <p>
          Registro de equipos y cálculo automático de costos de regularización
        </p>
      </div>

      {/* Summary stats */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-label">Total Equipos</div>
          <div className="stat-value">{equipList.length}</div>
          <div className="stat-detail">En {new Set(equipList.map((e) => e.areaId)).size} áreas</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Sin SO Licenciado</div>
          <div className="stat-value">
            {equipList.filter((e) => !e.soLicenciado).length}
          </div>
          <div className="stat-detail">
            ${(equipList.filter((e) => !e.soLicenciado).length * COSTO_SO).toLocaleString("es-CO")} COP
          </div>
        </div>
        <div className="stat-card amber">
          <div className="stat-label">Sin Office</div>
          <div className="stat-value">
            {equipList.filter((e) => !e.officeLicenciado).length}
          </div>
          <div className="stat-detail">
            ${(equipList.filter((e) => !e.officeLicenciado).length * COSTO_OFFICE).toLocaleString("es-CO")} COP
          </div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Costo Regularización</div>
          <div className="stat-value">
            ${totalCostoGlobal.toLocaleString("es-CO")}
          </div>
          <div className="stat-detail">COP</div>
        </div>
      </div>

      {/* Priority Ranking */}
      {areaRanking.length > 0 && (
        <div className="card mb-md">
          <div className="card-header">
            <h3>🎯 Prioridad de Intervención</h3>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {areaRanking.map((item, i) => (
                <div
                  key={item.area.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "16px",
                    padding: "12px 16px",
                    background: i === 0 ? "var(--accent-primary-glow)" : "var(--bg-glass)",
                    borderRadius: "var(--radius-sm)",
                    borderLeft: `3px solid ${
                      i === 0
                        ? "var(--accent-primary)"
                        : item.totalCost > 0
                        ? "var(--accent-warning)"
                        : "var(--accent-secondary)"
                    }`,
                  }}
                >
                  <span
                    style={{
                      fontSize: "20px",
                      fontWeight: 800,
                      color: i === 0 ? "var(--accent-primary)" : "var(--text-muted)",
                      minWidth: "30px",
                    }}
                  >
                    #{i + 1}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "14px" }}>
                      {item.area.nombre}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      {item.sinSO} sin SO · {item.sinOffice} sin Office · P{item.area.prioridad}
                    </div>
                  </div>
                  <div className="mono" style={{ fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap", flexShrink: 0, fontSize: "13px" }}>
                    ${item.totalCost.toLocaleString("es-CO")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Actions Bar */}
      <div
        className="flex items-center justify-between"
        style={{ marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}
      >
        <div className="flex items-center gap-md">
          <select
            id="filter-area"
            className="form-select"
            style={{ width: "auto", minWidth: "160px", maxWidth: "200px" }}
            value={filterArea}
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="all">Todas las Áreas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </div>
        <button id="btn-add-equipment" className="btn btn-primary" onClick={openCreate}>
          + Nuevo Equipo
        </button>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Equipo</th>
                  <th>Tipo</th>
                  <th>Área</th>
                  <th>SO</th>
                  <th>Office</th>
                  <th>Costo Reg. SO</th>
                  <th>Costo Reg. Office</th>
                  <th>Total</th>
                  <th>Auditoría</th>
                  <th style={{ textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="text-center text-muted" style={{ padding: "40px" }}>
                      ⏳ Cargando inventario desde Supabase...
                    </td>
                  </tr>
                ) : paginatedEquipment.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center text-muted" style={{ padding: "40px" }}>
                      No se encontraron equipos
                    </td>
                  </tr>
                ) : (
                  paginatedEquipment.map((eq) => (
                    <tr key={eq.id}>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                        {eq.nombre}
                      </td>
                      <td>
                        <span className="badge badge-muted">
                          {eq.tipo === "Desktop"
                            ? "🖥️"
                            : eq.tipo === "Laptop"
                            ? "💻"
                            : eq.tipo === "Impresora"
                            ? "🖨️"
                            : "🖧"}{" "}
                          {eq.tipo}
                        </span>
                      </td>
                      <td>{getAreaName(eq.areaId)}</td>
                      <td>
                        {eq.soLicenciado ? (
                          <span className="badge badge-success">✓ Sí</span>
                        ) : (
                          <span className="badge badge-danger">✗ No</span>
                        )}
                      </td>
                      <td>
                        {eq.officeLicenciado ? (
                          <span className="badge badge-success">✓ Sí</span>
                        ) : (
                          <span className="badge badge-danger">✗ No</span>
                        )}
                      </td>
                      <td className="mono">
                        {eq.costoRegSO > 0
                          ? `$${eq.costoRegSO.toLocaleString("es-CO")}`
                          : "—"}
                      </td>
                      <td className="mono">
                        {eq.costoRegOffice > 0
                          ? `$${eq.costoRegOffice.toLocaleString("es-CO")}`
                          : "—"}
                      </td>
                      <td
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color:
                            eq.costoTotal > 0
                              ? "var(--accent-danger)"
                              : "var(--accent-success)",
                        }}
                      >
                        ${eq.costoTotal.toLocaleString("es-CO")}
                      </td>
                      <td style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {eq.updatedAt ? (
                          <>
                            Por: <strong>{eq.updatedBy}</strong><br />
                            {new Date(eq.updatedAt).toLocaleDateString()}
                          </>
                        ) : (
                          "Sin cambios"
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="flex gap-sm" style={{ justifyContent: "flex-end" }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEdit(eq)}
                          >
                            ✏️
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(eq.id)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pagination + Stat footer */}
      <div
        className="flex items-center justify-between mt-md"
        style={{ fontSize: "13px", color: "var(--text-muted)" }}
      >
        <span>
          Total: {equipList.length} equipos · Mostrando {paginatedEquipment.length} de {filteredEquipment.length}
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-sm">
            <button
              className="btn btn-secondary btn-sm"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              ← Anterior
            </button>
            <span className="mono" style={{ fontSize: "12px" }}>
              {currentPage} / {totalPages}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Siguiente →
            </button>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editId ? "Editar Equipo" : "Nuevo Equipo"}</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Nombre del Equipo</label>
                  <input
                    id="input-equipo-nombre"
                    className={`form-input ${nombreError ? "form-input-error" : ""}`}
                    type="text"
                    placeholder="Ej. PC-GER-01"
                    value={formNombre}
                    onChange={(e) => handleNombreChange(e.target.value)}
                  />
                  {nombreError && (
                    <div className="form-error">{nombreError}</div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select
                    id="input-equipo-tipo"
                    className="form-select"
                    value={formTipo}
                    onChange={(e) =>
                      setFormTipo(e.target.value as Equipment["tipo"])
                    }
                  >
                    <option value="Desktop">🖥️ Desktop</option>
                    <option value="Laptop">💻 Laptop</option>
                    <option value="Impresora">🖨️ Impresora</option>
                    <option value="Servidor">🖧 Servidor</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Área</label>
                <select
                  id="input-equipo-area"
                  className="form-select"
                  value={formArea}
                  onChange={(e) => setFormArea(e.target.value)}
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <div className="form-checkbox-group">
                    <input
                      id="input-equipo-so"
                      type="checkbox"
                      checked={formSO}
                      onChange={(e) => setFormSO(e.target.checked)}
                    />
                    <label style={{ fontSize: "14px", color: "var(--text-secondary)" }}>
                      SO Licenciado
                    </label>
                  </div>
                </div>
                <div className="form-group">
                  <div className="form-checkbox-group">
                    <input
                      id="input-equipo-office"
                      type="checkbox"
                      checked={formOffice}
                      onChange={(e) => setFormOffice(e.target.checked)}
                    />
                    <label style={{ fontSize: "14px", color: "var(--text-secondary)" }}>
                      Office Licenciado
                    </label>
                  </div>
                </div>
              </div>

              {/* Cost Preview - Ahora más visualmente "protegido" */}
              <div
                style={{
                  padding: "16px",
                  background: "var(--bg-glass)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-color)",
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "var(--text-muted)",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <span>🔒 Costo de Regularización (Solo lectura)</span>
                </div>
                <div className="flex justify-between" style={{ marginBottom: "4px" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                    Sistema Operativo:
                  </span>
                  <span className="mono" style={{ color: formSO ? "var(--accent-success)" : "var(--accent-danger)" }}>
                    {formSO ? "$0" : `$${COSTO_SO.toLocaleString("es-CO")}`}
                  </span>
                </div>
                <div className="flex justify-between" style={{ marginBottom: "8px" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                    Microsoft Office:
                  </span>
                  <span className="mono" style={{ color: formOffice ? "var(--accent-success)" : "var(--accent-danger)" }}>
                    {formOffice ? "$0" : `$${COSTO_OFFICE.toLocaleString("es-CO")}`}
                  </span>
                </div>
                <div
                  className="flex justify-between"
                  style={{
                    paddingTop: "8px",
                    borderTop: "1px solid var(--border-color)",
                  }}
                >
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
                    Total:
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: "16px",
                      fontWeight: 800,
                      color:
                        !formSO || !formOffice
                          ? "var(--accent-danger)"
                          : "var(--accent-success)",
                    }}
                  >
                    ${calcularCostos(formSO, formOffice).costoTotal.toLocaleString("es-CO")} COP
                  </span>
                </div>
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
                id="btn-save-equipment"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={!isFormValid()}
                style={!isFormValid() ? { opacity: 0.5, cursor: "not-allowed" } : {}}
              >
                {editId ? "Guardar Cambios" : "Registrar Equipo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
