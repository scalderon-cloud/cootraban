import { supabase } from './supabase';
import { areas, employees, equipment, tickets } from './data';

export async function seedSupabase() {
  console.log("Iniciando migración de datos a Supabase...");

  try {
    // 1. Insertar Áreas
    console.log("Insertando áreas...");
    const { error: errAreas } = await supabase.from('areas').upsert(areas);
    if (errAreas) throw new Error(`Error en áreas: ${errAreas.message}`);

    // 2. Insertar Empleados
    console.log("Insertando empleados...");
    const empleadosData = employees.map(e => ({
      id: e.id,
      nombre_completo: e.nombreCompleto,
      codigo_linix: e.codigoLinix,
      area_id: e.areaId,
      cargo: e.cargo,
      created_at: e.createdAt,
      updated_at: e.updatedAt || e.createdAt,
      updated_by: e.updatedBy || 'Admin'
    }));
    const { error: errEmp } = await supabase.from('empleados').upsert(empleadosData);
    if (errEmp) throw new Error(`Error en empleados: ${errEmp.message}`);

    // 3. Insertar Equipos
    console.log("Insertando equipos...");
    const equiposData = equipment.map(eq => ({
      id: eq.id,
      nombre: eq.nombre,
      tipo: eq.tipo,
      area_id: eq.areaId,
      so_licenciado: eq.soLicenciado,
      office_licenciado: eq.officeLicenciado,
      created_at: eq.createdAt,
      updated_at: eq.updatedAt || eq.createdAt,
      updated_by: eq.updatedBy || 'Admin'
    }));
    const { error: errEq } = await supabase.from('equipos').upsert(equiposData);
    if (errEq) throw new Error(`Error en equipos: ${errEq.message}`);

    // 4. Insertar Tickets
    console.log("Insertando tickets...");
    const ticketsData = tickets.map(t => ({
      id: t.id,
      empleado_id: t.empleadoId,
      descripcion: t.descripcion,
      tipo: t.tipo,
      tipo_label: t.tipoLabel,
      estado: t.estado,
      created_at: t.createdAt
    }));
    const { error: errTick } = await supabase.from('tickets').upsert(ticketsData);
    if (errTick) throw new Error(`Error en tickets: ${errTick.message}`);

    console.log("¡Migración completada exitosamente!");
    return { success: true };
  } catch (error: any) {
    console.error("Fallo la migración:", error);
    return { success: false, error: error.message };
  }
}
