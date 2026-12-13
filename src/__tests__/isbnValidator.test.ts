import { describe, it, expect } from 'vitest';
import {
  isValidIsbn10,
  isValidIsbn13,
  normalizeIsbn,
  validateOptionalIsbn,
} from '../utils/isbnValidator';

describe('isbnValidator — validación de ISBN-10 e ISBN-13', () => {
  it('permite ISBN vacío o solo espacios (el backend genera SYNTH-*)', () => {
    expect(validateOptionalIsbn('')).toEqual({
      valid: true,
      normalized: undefined,
    });
    expect(validateOptionalIsbn('   ')).toEqual({
      valid: true,
      normalized: undefined,
    });
  });

  it('valida y normaliza ISBN-13 válidos con y sin guiones (prefijos 978 y 979)', () => {
    expect(validateOptionalIsbn('978-987-8433-12-7')).toEqual({
      valid: true,
      normalized: '9789878433127',
      format: 'ISBN-13',
    });
    expect(validateOptionalIsbn('9780306406157')).toEqual({
      valid: true,
      normalized: '9780306406157',
      format: 'ISBN-13',
    });
    expect(validateOptionalIsbn('979-10-90636-07-1')).toEqual({
      valid: true,
      normalized: '9791090636071',
      format: 'ISBN-13',
    });
    expect(isValidIsbn13('9780306406157')).toBe(true);
  });

  it('valida y normaliza ISBN-10 válidos incluyendo dígito verificador X', () => {
    expect(validateOptionalIsbn('0-306-40615-2')).toEqual({
      valid: true,
      normalized: '0306406152',
      format: 'ISBN-10',
    });
    expect(validateOptionalIsbn('0-8044-2957-x')).toEqual({
      valid: true,
      normalized: '080442957X',
      format: 'ISBN-10',
    });
    expect(isValidIsbn10('080442957X')).toBe(true);
    expect(normalizeIsbn('0 8044-2957-x')).toBe('080442957X');
  });

  it('rechaza texto arbitrario, longitudes inválidas, prefijos incorrectos y dígitos verificadores erróneos', () => {
    const junk = validateOptionalIsbn('cualquier cosa');
    expect(junk.valid).toBe(false);
    expect(junk.error).toMatch(/ISBN-10 o ISBN-13 válido/i);

    const shortNum = validateOptionalIsbn('12345');
    expect(shortNum.valid).toBe(false);
    expect(shortNum.error).toMatch(/10 o 13 dígitos/i);

    const badPrefix = validateOptionalIsbn('1234567890128');
    expect(badPrefix.valid).toBe(false);
    expect(badPrefix.error).toMatch(/978 o 979/i);

    const badChecksum13 = validateOptionalIsbn('9780306406158');
    expect(badChecksum13.valid).toBe(false);
    expect(badChecksum13.error).toMatch(/dígito verificador/i);

    const badChecksum10 = validateOptionalIsbn('0-306-40615-3');
    expect(badChecksum10.valid).toBe(false);
    expect(badChecksum10.error).toMatch(/dígito verificador/i);

    const midX = validateOptionalIsbn('0X06406152');
    expect(midX.valid).toBe(false);
    expect(midX.error).toMatch(/último carácter/i);
  });
});
