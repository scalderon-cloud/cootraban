"use client";

import { useState, useMemo, useEffect } from "react";
import { supabase } from "../lib/supabase";
import {
  areas,
  type Employee,
} from "../lib/data";
import { useAuth } from "../lib/auth";
import { validateNombreCompleto, validateCargo } from "../lib/validators";

// ---------------------------------------------------------------------------
// Constantes de paginación
// ---------------------------------------------------------------------------
const PAGE_SIZE = 10;

export default function UsersModule() {
  const { user } = useAuth();
  const [employeeList, setEmployeeList] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch employees from Supabase
  useEffect(() => {
    async function fetchEmployees() {
      setLoading(true);
      const { data, error } = await supabase
        .from("empleados")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching employees:", error);
      } else if (data) {
        // Mapear de snake_case (DB) a camelCase (UI)
        const mapped: Employee[] = data.map(d => ({
          id: d.id,
          nombreCompleto: d.nombre_completo,
          codigoLinix: d.codigo_linix,
          areaId: d.area_id,
          cargo: d.cargo,
          createdAt: d.created_at,
          updatedAt: d.updated_at,
          updatedBy: d.updated_by,
        }));
        setEmployeeList(mapped);
      }
      setLoading(false);
    }
    fetchEmployees();
  }, []);

  // Form state
  const [formName, setFormName] = useState("");
  const [formArea, setFormArea] = useState("");
  const [formCargo, setFormCargo] = useState("");

  // Validation state
  const [nameError, setNameError] = useState("");
  const [cargoError, setCargoError] = useState("");

  const getAreaName = (areaId: string) =>
    areas.find((a) => a.id === areaId)?.nombre ?? "—";

  // --- Memoized filtered list (optimización de rendimiento) ---
  const filteredEmployees = useMemo(() => {
    const lowerSearch = search.toLowerCase();
    return employeeList.filter(
      (e) =>
        e.nombreCompleto.toLowerCase().includes(lowerSearch) ||
        e.codigoLinix.toLowerCase().includes(lowerSearch) ||
        e.cargo.toLowerCase().includes(lowerSearch) ||
        getAreaName(e.areaId).toLowerCase().includes(lowerSearch)
    );
  }, [employeeList, search]);

  // --- Paginación ---
  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredEmployees.slice(start, start + PAGE_SIZE);
  }, [filteredEmployees, currentPage]);

  // Reset a la primera página al cambiar búsqueda
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handleNameChange = (name: string) => {
    setFormName(name);

    // Validación inline
    const validation = validateNombreCompleto(name);
    setNameError(validation.valid ? "" : validation.error);
  };

  const handleCargoChange = (cargo: string) => {
    setFormCargo(cargo);
    const validation = validateCargo(cargo);
    setCargoError(validation.valid ? "" : validation.error);
  };

  const openCreate = () => {
    setEditId(null);
    setFormName("");
    setFormArea(areas[0].id);
    setFormCargo("");
    setNameError("");
    setCargoError("");
    setShowModal(true);
  };

  const openEdit = (emp: Employee) => {
    setEditId(emp.id);
    setFormName(emp.nombreCompleto);
    setFormArea(emp.areaId);
    setFormCargo(emp.cargo);
    setNameError("");
    setCargoError("");
    setShowModal(true);
  };

  // Verificar si el formulario es válido
  const isFormValid = (): boolean => {
    const nameVal = validateNombreCompleto(formName);
    const cargoVal = validateCargo(formCargo);
    return nameVal.valid && cargoVal.valid && formArea.length > 0;
  };

  const handleSubmit = async () => {
    // Validación final antes de guardar
    const nameVal = validateNombreCompleto(formName);
    const cargoVal = validateCargo(formCargo);

    if (!nameVal.valid) { setNameError(nameVal.error); return; }
    if (!cargoVal.valid) { setCargoError(cargoVal.error); return; }
    if (!formArea) return;

    const commonData = {
      nombre_completo: formName.trim(),
      codigo_linix: "", // Backend will generate this
      area_id: formArea,
      cargo: formCargo.trim(),
      updated_at: new Date().toISOString(),
      updated_by: user?.nombre || "Usuario",
    };

    if (editId) {
      const { error } = await supabase
        .from("empleados")
        .update(commonData)
        .eq("id", editId);
      
      if (!error) {
        setEmployeeList((prev) =>
          prev.map((e) =>
            e.id === editId
              ? {
                  ...e,
                  nombreCompleto: commonData.nombre_completo,
                  codigoLinix: commonData.codigo_linix,
                  areaId: commonData.area_id,
                  cargo: commonData.cargo,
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
        .from("empleados")
        .insert([{ 
          nombre_completo: commonData.nombre_completo,
          area_id: commonData.area_id,
          cargo: commonData.cargo,
          created_by: user?.nombre || "Usuario",
          updated_by: user?.nombre || "Usuario"
        }])
        .select()
        .single();
      
      if (!error && data) {
        const newEmp: Employee = {
          id: data.id,
          nombreCompleto: data.nombre_completo,
          codigoLinix: data.codigo_linix,
          areaId: data.area_id,
          cargo: data.cargo,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
          updatedBy: data.updated_by,
        };
        setEmployeeList((prev) => [newEmp, ...prev]);
      } else if (error) {
        alert("Error al crear: " + error.message);
      }
    }

    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("¿Estás seguro de eliminar este empleado?")) {
      const { error } = await supabase.from("empleados").delete().eq("id", id);
      if (!error) {
        setEmployeeList((prev) => prev.filter((e) => e.id !== id));
      } else {
        alert("Error al eliminar: " + error.message);
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Módulo de Usuarios</h2>
        <p>
          Gestión de empleados con generación automática de Código Linix
        </p>
      </div>

      {/* Actions Bar */}
      <div
        className="flex items-center justify-between"
        style={{ marginBottom: "20px" }}
      >
        <div className="search-bar">
          <span className="search-bar-icon">🔍</span>
          <input
            id="user-search"
            type="text"
            placeholder="Buscar empleado, código o cargo..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <button id="btn-add-user" className="btn btn-primary" onClick={openCreate}>
          + Nuevo Empleado
        </button>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Nombre Completo</th>
                  <th>Código Linix</th>
                  <th>Área</th>
                  <th>Cargo</th>
                  <th>Auditoría</th>
                  <th style={{ textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted" style={{ padding: "40px" }}>
                      ⏳ Cargando empleados desde Supabase...
                    </td>
                  </tr>
                ) : paginatedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted" style={{ padding: "40px" }}>
                      No se encontraron empleados
                    </td>
                  </tr>
                ) : (
                  paginatedEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                        {emp.nombreCompleto}
                      </td>
                      <td>
                        <span className="badge badge-indigo mono">
                          {emp.codigoLinix}
                        </span>
                      </td>
                      <td>{getAreaName(emp.areaId)}</td>
                      <td>{emp.cargo}</td>
                      <td style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {emp.updatedAt ? (
                          <>
                            Por: <strong>{emp.updatedBy}</strong><br />
                            {new Date(emp.updatedAt).toLocaleDateString()}
                          </>
                        ) : (
                          "Sin cambios"
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="flex gap-sm" style={{ justifyContent: "flex-end" }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEdit(emp)}
                          >
                            ✏️ Editar
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(emp.id)}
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
          Total: {employeeList.length} empleados · Mostrando {paginatedEmployees.length} de {filteredEmployees.length}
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
              <h3>{editId ? "Editar Empleado" : "Nuevo Empleado"}</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Nombre Completo</label>
                <input
                  id="input-nombre"
                  className={`form-input ${nameError ? "form-input-error" : ""}`}
                  type="text"
                  placeholder="Ej. Juan Pablo García López"
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                />
                {nameError && (
                  <div className="form-error">{nameError}</div>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Área</label>
                  <select
                    id="input-area"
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
                <div className="form-group">
                  <label className="form-label">Cargo</label>
                  <input
                    id="input-cargo"
                    className={`form-input ${cargoError ? "form-input-error" : ""}`}
                    type="text"
                    placeholder="Ej. Analista"
                    value={formCargo}
                    onChange={(e) => handleCargoChange(e.target.value)}
                  />
                  {cargoError && (
                    <div className="form-error">{cargoError}</div>
                  )}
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
                id="btn-save-user"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={!isFormValid()}
                style={!isFormValid() ? { opacity: 0.5, cursor: "not-allowed" } : {}}
              >
                {editId ? "Guardar Cambios" : "Crear Empleado"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
