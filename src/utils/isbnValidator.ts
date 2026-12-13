export interface IsbnValidationResult {
  valid: boolean;
  normalized?: string;
  format?: 'ISBN-10' | 'ISBN-13';
  error?: string;
}

/**
 * Normaliza un ISBN eliminando espacios y guiones y convirtiendo 'x' a 'X'.
 */
export function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

export function isValidIsbn10(cleaned: string): boolean {
  if (!/^\d{9}[\dX]$/.test(cleaned)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = cleaned[i];
    const value = ch === 'X' ? 10 : Number(ch);
    sum += (10 - i) * value;
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(cleaned: string): boolean {
  if (!/^(978|979)\d{10}$/.test(cleaned)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 13; i++) {
    const digit = Number(cleaned[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return sum % 10 === 0;
}

/**
 * Valida un campo ISBN opcional (vacío = válido, porque el backend genera SYNTH-*).
 * Acepta ISBN-10 e ISBN-13 con o sin guiones/espacios y verifica el dígito de control.
 */
export function validateOptionalIsbn(raw: string): IsbnValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: undefined };
  }

  // Solo se permiten dígitos, guiones, espacios y una X/x (para ISBN-10)
  if (!/^[\d\s\-xX]+$/.test(trimmed)) {
    return {
      valid: false,
      error:
        'Ingresá un ISBN-10 o ISBN-13 válido (solo dígitos y guiones), o dejalo vacío.',
    };
  }

  const cleaned = normalizeIsbn(trimmed);

  if (cleaned.length === 10) {
    if (!/^\d{9}[\dX]$/.test(cleaned)) {
      return {
        valid: false,
        error: 'En ISBN-10 la letra X solo puede ir en el último carácter.',
      };
    }
    if (!isValidIsbn10(cleaned)) {
      return {
        valid: false,
        error:
          'El dígito verificador del ISBN-10 no es válido. Revisá los números ingresados.',
      };
    }
    return { valid: true, normalized: cleaned, format: 'ISBN-10' };
  }

  if (cleaned.length === 13) {
    if (!/^\d{13}$/.test(cleaned)) {
      return {
        valid: false,
        error: 'Un ISBN-13 solo puede contener 13 dígitos numéricos.',
      };
    }
    if (!/^(978|979)/.test(cleaned)) {
      return {
        valid: false,
        error: 'Un ISBN-13 válido debe comenzar con 978 o 979.',
      };
    }
    if (!isValidIsbn13(cleaned)) {
      return {
        valid: false,
        error:
          'El dígito verificador del ISBN-13 no es válido. Revisá los números ingresados.',
      };
    }
    return { valid: true, normalized: cleaned, format: 'ISBN-13' };
  }

  return {
    valid: false,
    error:
      'El ISBN debe tener 10 o 13 dígitos (guiones opcionales), o quedar vacío.',
  };
}
