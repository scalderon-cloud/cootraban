// =============================================================================
// COOTRABAN – Validaciones de Formulario Centralizadas
// Asegura integridad de datos antes de persistir en la capa de datos.
// =============================================================================

interface ValidationResult {
  valid: boolean;
  error: string;
}

const OK: ValidationResult = { valid: true, error: "" };

/**
 * Valida el nombre completo de un empleado.
 * Reglas:
 *  - No debe contener dígitos (0-9)
 *  - Debe tener al menos 2 palabras (nombre + apellido)
 *  - Mínimo 5 caracteres en total
 *  - No debe contener caracteres especiales distintos a letras, acentos y espacios
 */
export function validateNombreCompleto(name: string): ValidationResult {
  const trimmed = name.trim();

  if (trimmed.length < 5) {
    return { valid: false, error: "El nombre debe tener al menos 5 caracteres." };
  }

  if (/\d/.test(trimmed)) {
    return { valid: false, error: "El nombre no debe contener números." };
  }

  // Permitimos letras (incluyendo acentuadas), espacios y guiones
  if (/[^a-záéíóúñüA-ZÁÉÍÓÚÑÜ\s\-]/i.test(trimmed)) {
    return { valid: false, error: "El nombre contiene caracteres no permitidos." };
  }

  const words = trimmed.split(/\s+/).filter((w) => w.length > 0);
  if (words.length < 2) {
    return { valid: false, error: "Ingrese al menos nombre y apellido." };
  }

  return OK;
}

/**
 * Valida el cargo de un empleado.
 * Reglas:
 *  - Mínimo 3 caracteres
 *  - No debe contener dígitos
 */
export function validateCargo(cargo: string): ValidationResult {
  const trimmed = cargo.trim();

  if (trimmed.length < 3) {
    return { valid: false, error: "El cargo debe tener al menos 3 caracteres." };
  }

  if (/\d/.test(trimmed)) {
    return { valid: false, error: "El cargo no debe contener números." };
  }

  return OK;
}

/**
 * Valida el nombre/identificador de un equipo de cómputo.
 * Reglas:
 *  - Mínimo 3 caracteres
 *  - Solo permite letras, dígitos y guiones (formato tipo PC-GER-01)
 */
export function validateNombreEquipo(nombre: string): ValidationResult {
  const trimmed = nombre.trim();

  if (trimmed.length < 3) {
    return { valid: false, error: "El nombre del equipo debe tener al menos 3 caracteres." };
  }

  if (!/^[a-zA-Z0-9\-]+$/.test(trimmed)) {
    return { valid: false, error: "Solo se permiten letras, números y guiones (ej. PC-GER-01)." };
  }

  return OK;
}
