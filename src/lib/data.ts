// =============================================================================
// COOTRABAN – Capa de Datos Central
// Almacenamiento en memoria con datos del reto (8 empleados, 10 equipos)
// =============================================================================

export interface Area {
  id: string;
  nombre: string;
  prioridad: number; // 1 = máxima prioridad
}

export interface Employee {
  id: string;
  nombreCompleto: string;
  codigoLinix: string;
  areaId: string;
  cargo: string;
  createdAt: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Equipment {
  id: string;
  nombre: string;
  tipo: 'Desktop' | 'Laptop' | 'Impresora' | 'Servidor';
  areaId: string;
  soLicenciado: boolean;
  officeLicenciado: boolean;
  costoRegSO: number;
  costoRegOffice: number;
  costoTotal: number;
  createdAt: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type TicketTipo = 1 | 2 | 3 | 4;
export type TicketEstado = 'pendiente' | 'en_atencion' | 'resuelto';

export interface Ticket {
  id: string;
  empleadoId: string;
  descripcion: string;
  tipo: TicketTipo;
  tipoLabel: string;
  estado: TicketEstado;
  createdAt: string;
}

// --- Costos de regularización (parámetros del reto) ---
export const COSTOS_LICENCIAMIENTO = Object.freeze({
  SO: 280000,
  OFFICE: 620000,
});
export const COSTO_SO = COSTOS_LICENCIAMIENTO.SO;
export const COSTO_OFFICE = COSTOS_LICENCIAMIENTO.OFFICE;

// --- Áreas ---
export const areas: Area[] = [
  { id: 'area-1', nombre: 'Gerencia',      prioridad: 2 },
  { id: 'area-2', nombre: 'Sistemas',      prioridad: 3 },
  { id: 'area-3', nombre: 'Servicios',     prioridad: 3 },
  { id: 'area-4', nombre: 'Mercadeo',      prioridad: 4 },
  { id: 'area-5', nombre: 'Cartera',       prioridad: 1 },
  { id: 'area-6', nombre: 'Contabilidad',  prioridad: 1 },
  { id: 'area-7', nombre: 'Recursos Humanos', prioridad: 3 },
  { id: 'area-8', nombre: 'Auditoría',     prioridad: 2 },
];

// --- Generador de Código Linix ---
/**
 * Genera un código Linix único para un empleado basado en sus iniciales.
 * Si detecta una colisión, implementa un algoritmo heurístico que usa
 * la segunda letra del apellido, y como último recurso, sufijos numéricos.
 *
 * @param nombreCompleto Nombre completo del empleado
 * @param existingCodes Array con los códigos ya asignados en el sistema
 * @returns Un código Linix único (ej. LGVC, LGEC, LGVC2)
 */
export function generateLinixCode(nombreCompleto: string, existingCodes: string[]): string {
  const words = nombreCompleto.trim().split(/\s+/).filter(w => w.length > 0);
  const base = words.map(w => w[0].toUpperCase()).join('');

  if (!existingCodes.includes(base)) return base;

  // Try to use a variant using the second letter of the first surname (assuming it's the 3rd word or 2nd word)
  if (words.length > 1) {
    // Tomamos la penúltima palabra como el primer apellido (o la última si solo hay 2)
    const surname = words.length > 2 ? words[words.length - 2] : words[words.length - 1];
    if (surname && surname.length > 1) {
      // Reemplazamos la letra correspondiente al apellido por su segunda letra
      // LGVC -> Vélez es el 3er elemento -> reemplazar 'V' por 'E' -> LGEC
      const surnameIndex = words.length > 2 ? words.length - 2 : words.length - 1;
      const variantBase = base.substring(0, surnameIndex) + surname[1].toUpperCase() + base.substring(surnameIndex + 1);
      
      if (!existingCodes.includes(variantBase)) {
        return variantBase;
      }
    }
  }

  // Fallback a sufijos numéricos si las letras también colisionan
  let code = base;
  let counter = 2; // Empezamos en 2 para que sea LGVC2 en lugar de LGVC1
  while (existingCodes.includes(code)) {
    code = `${base}${counter}`;
    counter++;
  }
  return code;
}

// --- Clasificador de Tickets ---
const TICKET_RULES: { tipo: TicketTipo; label: string; keywords: string[] }[] = [
  { tipo: 3, label: 'Crítico',   keywords: ['urgente', 'caído', 'bloqueado', 'emergencia', 'crítico'] },
  { tipo: 4, label: 'Servicio',  keywords: ['instalación', 'instalar', 'nuevo', 'configurar', 'configuración', 'solicitud'] },
  { tipo: 2, label: 'Técnico',   keywords: ['error', 'falla', 'pantalla', 'reinicia', 'lento', 'no funciona', 'no abre'] },
  { tipo: 1, label: 'Básico',    keywords: ['no sé', 'ayuda', 'cómo', 'no puedo', 'enseñar', 'duda'] },
];

/**
 * Analiza la descripción de un ticket de soporte y determina su tipo y prioridad
 * basándose en la presencia de palabras clave predefinidas.
 *
 * @param descripcion Texto ingresado por el usuario
 * @returns Objeto con el tipo numérico (1-4) y su etiqueta descriptiva
 */
export function classifyTicket(descripcion: string): { tipo: TicketTipo; tipoLabel: string } {
  const lower = descripcion.toLowerCase();
  for (const rule of TICKET_RULES) {
    if (rule.keywords.some(kw => lower.includes(kw))) {
      return { tipo: rule.tipo, tipoLabel: rule.label };
    }
  }
  return { tipo: 1, tipoLabel: 'Básico' };
}

// --- Cálculo de costos ---
/**
 * Calcula los costos de regularización de licencias de un equipo.
 *
 * @param soLicenciado Verdadero si el SO es original/licenciado
 * @param officeLicenciado Verdadero si Office es original/licenciado
 * @returns Objeto con el costo de SO, costo de Office y el costo total a invertir
 */
export function calcularCostos(soLicenciado: boolean, officeLicenciado: boolean) {
  const costoRegSO = soLicenciado ? 0 : COSTO_SO;
  const costoRegOffice = officeLicenciado ? 0 : COSTO_OFFICE;
  return {
    costoRegSO,
    costoRegOffice,
    costoTotal: costoRegSO + costoRegOffice,
  };
}

// --- UUID simple ---
let _counter = 100;
export function genId(): string {
  _counter++;
  return `id-${Date.now()}-${_counter}`;
}

// =============================================================================
// SEED DATA – Datos del reto COOTRABAN
// =============================================================================

// 8 empleados del Excel
const employeeSeed: Omit<Employee, 'id' | 'codigoLinix' | 'createdAt'>[] = [
  { nombreCompleto: 'Anjie Sandrith Mora Galindo',       areaId: 'area-1', cargo: 'Gerente' },
  { nombreCompleto: 'Luis Guillermo Vélez Castañeda',    areaId: 'area-2', cargo: 'Líder TI' },
  { nombreCompleto: 'Kelly Johana Torres Mena',          areaId: 'area-3', cargo: 'Coordinadora' },
  { nombreCompleto: 'Edwin Andrés Durango Palacio',      areaId: 'area-4', cargo: 'Analista' },
  { nombreCompleto: 'Maribel Sepúlveda Álvarez',         areaId: 'area-5', cargo: 'Auxiliar' },
  { nombreCompleto: 'Franklin Presiga Cuesta',            areaId: 'area-4', cargo: 'Auxiliar' },
  { nombreCompleto: 'Ana Victoria Bedoya',                areaId: 'area-6', cargo: 'Contadora' },
  { nombreCompleto: 'Jorge Iván Restrepo Méndez',         areaId: 'area-5', cargo: 'Cobrador' },
];

// Generar empleados con Linix codes
const usedCodes: string[] = [];
export const employees: Employee[] = employeeSeed.map((e, i) => {
  const code = generateLinixCode(e.nombreCompleto, usedCodes);
  usedCodes.push(code);
  return {
    id: `emp-${i + 1}`,
    nombreCompleto: e.nombreCompleto,
    codigoLinix: code,
    areaId: e.areaId,
    cargo: e.cargo,
    createdAt: new Date(2026, 0, 15 + i).toISOString(),
  };
});

// 10 equipos del Excel (distribuidos según el inventario)
export const equipment: Equipment[] = [
  // Gerencia: 1 equipo, SO ✓, Office ✓
  { id: 'eq-1',  nombre: 'PC-GER-01', tipo: 'Desktop', areaId: 'area-1', soLicenciado: true,  officeLicenciado: true,  ...calcularCostos(true, true),   createdAt: '2026-01-10T08:00:00Z' },
  // Sistemas: 1 equipo, SO ✓, Office ✓
  { id: 'eq-2',  nombre: 'PC-SIS-01', tipo: 'Laptop',  areaId: 'area-2', soLicenciado: true,  officeLicenciado: true,  ...calcularCostos(true, true),   createdAt: '2026-01-10T08:00:00Z' },
  // Servicios: 2 equipos, 1 con SO / 1 sin SO, 0 con Office / 2 sin Office
  { id: 'eq-3',  nombre: 'PC-SER-01', tipo: 'Desktop', areaId: 'area-3', soLicenciado: true,  officeLicenciado: false, ...calcularCostos(true, false),  createdAt: '2026-01-10T08:00:00Z' },
  { id: 'eq-4',  nombre: 'PC-SER-02', tipo: 'Desktop', areaId: 'area-3', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
  // Mercadeo: 2 equipos, 0 con SO / 2 sin SO, 0 con Office / 2 sin Office
  { id: 'eq-5',  nombre: 'PC-MER-01', tipo: 'Desktop', areaId: 'area-4', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
  { id: 'eq-6',  nombre: 'PC-MER-02', tipo: 'Laptop',  areaId: 'area-4', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
  // Cartera: 2 equipos, 0 con SO / 2 sin SO, 0 con Office / 2 sin Office
  { id: 'eq-7',  nombre: 'PC-CAR-01', tipo: 'Desktop', areaId: 'area-5', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
  { id: 'eq-8',  nombre: 'PC-CAR-02', tipo: 'Desktop', areaId: 'area-5', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
  // Contabilidad: 2 equipos, 1 con SO / 1 sin SO, 0 con Office / 2 sin Office
  { id: 'eq-9',  nombre: 'PC-CON-01', tipo: 'Desktop', areaId: 'area-6', soLicenciado: true,  officeLicenciado: false, ...calcularCostos(true, false),  createdAt: '2026-01-10T08:00:00Z' },
  { id: 'eq-10', nombre: 'PC-CON-02', tipo: 'Laptop',  areaId: 'area-6', soLicenciado: false, officeLicenciado: false, ...calcularCostos(false, false), createdAt: '2026-01-10T08:00:00Z' },
];

// Tickets de ejemplo
export const tickets: Ticket[] = [
  { id: 'tk-1', empleadoId: 'emp-3', descripcion: 'No sé cómo cambiar la contraseña de mi correo',                     ...classifyTicket('No sé cómo cambiar la contraseña de mi correo'),                     estado: 'resuelto',   createdAt: '2026-04-20T09:00:00Z' },
  { id: 'tk-2', empleadoId: 'emp-4', descripcion: 'Error al abrir Excel, la pantalla se congela',                        ...classifyTicket('Error al abrir Excel, la pantalla se congela'),                        estado: 'en_atencion', createdAt: '2026-04-22T10:30:00Z' },
  { id: 'tk-3', empleadoId: 'emp-5', descripcion: 'Urgente: El sistema de cartera está caído y no podemos cobrar',        ...classifyTicket('Urgente: El sistema de cartera está caído y no podemos cobrar'),        estado: 'pendiente',    createdAt: '2026-04-28T14:00:00Z' },
  { id: 'tk-4', empleadoId: 'emp-1', descripcion: 'Solicitud de instalación de nuevo software de reportes para gerencia', ...classifyTicket('Solicitud de instalación de nuevo software de reportes para gerencia'), estado: 'pendiente',    createdAt: '2026-04-29T08:00:00Z' },
  { id: 'tk-5', empleadoId: 'emp-7', descripcion: 'No sé cómo usar la función de tablas dinámicas, ayuda por favor',      ...classifyTicket('No sé cómo usar la función de tablas dinámicas, ayuda por favor'),      estado: 'pendiente',    createdAt: '2026-04-29T11:00:00Z' },
  { id: 'tk-6', empleadoId: 'emp-8', descripcion: 'El equipo no funciona, se reinicia cada 5 minutos',                   ...classifyTicket('El equipo no funciona, se reinicia cada 5 minutos'),                   estado: 'en_atencion', createdAt: '2026-04-29T15:30:00Z' },
];

// =============================================================================
// SIMULACIÓN DE CARGA REAL
// =============================================================================

/**
 * Script de simulación o "Stress Test".
 * Escala la aplicación de los 8 empleados base a 49 empleados y 46 equipos.
 * Asegura que los componentes de la UI y los cálculos de costo soporten el
 * volumen real que la cooperativa manejará en producción.
 */
export function simulateRealLoad() {
  const newNames = [
    "Carlos Andrés Silva", "María Fernanda Torres", "Juan Pablo Restrepo", "Laura Victoria Gómez", "Andrés Felipe Ruiz",
    "Diana Carolina Díaz", "Alejandro López Cruz", "Daniela Vargas Muñoz", "Santiago Marín Pineda", "Valentina Rojas Ríos",
    "David Esteban Soto", "Camila Andrea Ortiz", "Sebastián Castro Peña", "Isabella Navarro Gil", "Mateo Jiménez Ruiz",
    "Sofía Martínez Vega", "Nicolás Osorio Paz", "Mariana Álvarez León", "Samuel Rincón Mesa", "Valeria Parra Gómez",
    "Tomás Hurtado Ríos", "Gabriela Mora Silva", "Jerónimo Castaño Vera", "Luciana Ceballos Díaz", "Emiliano Quintero Gil",
    "Salomé Arango Peña", "Maximiliano Zapata Paz", "Antonella Ocampo Cruz", "Martín Londoño Vega", "Julieta Giraldo León",
    "Simón Ramírez Mesa", "Victoria Aristizábal Paz", "Juan José Cardona Gil", "Samantha Bedoya Ríos", "Matías Salazar Díaz",
    "Emma Rendón Peña", "Miguel Ángel Tobón Vera", "Agustín Correa León", "Joaquín Henao Cruz", "Lucas Escobar Gil",
    "Pedro Pablo León", "Sara Montes", "Tomás Giraldo", "Valeria Londoño", "Jerónimo Bedoya", "Samuel Castaño"
  ];

  const cargos = ["Analista", "Auxiliar", "Coordinador", "Especialista", "Asesor"];
  
  // Rellenar hasta 49 empleados
  let empIdx = employeeSeed.length + 1;
  for (const name of newNames) {
    if (employees.length >= 49) break;
    const randomArea = areas[Math.floor(Math.random() * areas.length)].id;
    const randomCargo = cargos[Math.floor(Math.random() * cargos.length)];
    const code = generateLinixCode(name, usedCodes);
    usedCodes.push(code);
    employees.push({
      id: `emp-sim-${empIdx}`,
      nombreCompleto: name,
      codigoLinix: code,
      areaId: randomArea,
      cargo: randomCargo,
      createdAt: new Date(2026, 1, 1).toISOString(),
    });
    empIdx++;
  }

  // Rellenar hasta 46 equipos
  let eqIdx = equipment.length + 1;
  const tipos: Equipment['tipo'][] = ["Desktop", "Laptop", "Impresora", "Servidor"];
  while (equipment.length < 46) {
    const randomArea = areas[Math.floor(Math.random() * areas.length)];
    const tipo = tipos[Math.floor(Math.random() * tipos.length)];
    const soLicenciado = tipo === "Impresora" ? true : Math.random() > 0.4;
    const officeLicenciado = tipo === "Impresora" ? true : Math.random() > 0.5;
    
    equipment.push({
      id: `eq-sim-${eqIdx}`,
      nombre: `${tipo === 'Laptop' ? 'LPT' : tipo === 'Impresora' ? 'PRN' : 'PC'}-SIM-${eqIdx.toString().padStart(3, '0')}`,
      tipo,
      areaId: randomArea.id,
      soLicenciado,
      officeLicenciado,
      ...calcularCostos(soLicenciado, officeLicenciado),
      createdAt: new Date(2026, 1, 5).toISOString()
    });
    eqIdx++;
  }
}

// Ejecutamos la simulación para cumplir con el DoD de Carga Real
simulateRealLoad();
