import parsePhoneNumber, {
  getCountryCallingCode,
  parseDigits,
  type CountryCode,
} from 'libphonenumber-js/max';

// Keep the visitor's extension out of E.164. Accept the original suffixes and tel: URIs.
export function splitPhone(value: string) {
  const suffix = value.match(/ *(?:;ext=|x|ext\.?|#) *(\d{1,6})$/i);
  return {
    main: (suffix ? value.slice(0, suffix.index) : value).replace(/^tel:/i, ''),
    suffix: suffix?.[0] ?? '',
    extension: suffix?.[1],
  };
}

// Only consume an international access prefix, never a national trunk zero.
// 011 is a domestic prefix in several countries outside the NANP.
export function dialString(value: string, country: CountryCode) {
  const compact = value.replace(/[\s().\-/]/g, '');
  if (!/^[+＋]?[0-9０-９٠-٩۰-۹]*$/.test(compact)) return null;
  const digits = parseDigits(compact);
  if (/^[+＋]/.test(compact)) return '+' + digits;
  if (digits.startsWith('0011')) return '+' + digits.slice(4);
  if (digits.startsWith('00')) return '+' + digits.slice(2);
  if (getCountryCallingCode(country) === '1' && digits.startsWith('011'))
    return '+' + digits.slice(3);
  return digits;
}

export function contactPhone(raw: unknown, country: CountryCode = 'CA', extension?: unknown) {
  if (typeof raw !== 'string' || raw.length > 100 || /[\x00-\x1f\x7f]/.test(raw)) return null;
  const parts = splitPhone(raw.trim());
  if (
    extension !== undefined &&
    (parts.extension || typeof extension !== 'string' || !/^\d{1,6}$/.test(extension))
  )
    return null;
  const dial = dialString(parts.main, country);
  if (!dial) return null;
  const number = parsePhoneNumber(dial, { defaultCountry: country, extract: false });
  if (!number?.isValid() || !/^\+[1-9]\d{1,14}$/.test(number.number)) return null;
  const ext = typeof extension === 'string' ? extension : parts.extension;
  if (ext) number.setExt(ext);
  return number;
}
