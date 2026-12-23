import { signal } from '@angular/core';
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  type CountryCode,
} from 'libphonenumber-js/max';
import { contactPhone, dialString, splitPhone } from '../../site/contact-phone';

const names = new Intl.DisplayNames(['en'], { type: 'region' });
const priority: CountryCode[] = ['CA', 'AU', 'US'];
const countries = [
  ...priority,
  ...getCountries()
    .filter((c) => !priority.includes(c))
    .sort((a, b) => names.of(a)!.localeCompare(names.of(b)!, 'en')),
].map((id) => ({
  id,
  name: names.of(id)!,
  code: getCountryCallingCode(id),
  flag: String.fromCodePoint(...Array.from(id, (letter) => 127397 + letter.charCodeAt(0))),
}));

// The input remains the source of truth, including when filled by the browser.
export class PhoneEditor {
  readonly countries = countries;
  readonly selected = signal(countries[0]);
  readonly international = signal(false);
  readonly globalCode = signal('');
  parse(value: string) {
    return contactPhone(value, this.selected().id);
  }

  change(id: string, input: HTMLInputElement) {
    const next = countries.find((c) => c.id === id);
    if (!next) return;
    const { main, suffix } = splitPhone(input.value);
    const dial = dialString(main, this.selected().id);
    if (dial?.startsWith('+')) {
      const formatter = new AsYouType();
      formatter.input(dial);
      const code = formatter.getCallingCode();
      // Replace only the explicit country code. Preserve the subscriber digits.
      if (code) input.value = '+' + next.code + dial.slice(1 + code.length) + suffix;
    }
    this.selected.set(next);
    this.format(input, false);
  }

  format(input: HTMLInputElement, detect = true) {
    const value = input.value;
    if (value.length > 100) return;
    const { main, suffix } = splitPhone(value);
    const country = this.selected().id;
    const dial = dialString(main, country);
    if (dial === null) return;
    this.globalCode.set('');
    this.international.set(dial.startsWith('+'));
    // Don't collapse the Australian 0011 prefix while the user is still typing it.
    if (/^0(?:0|01|011)?$/.test(main)) {
      this.international.set(false);
      return;
    }
    const formatter = new AsYouType(country);
    const formatted = formatter.input(dial);
    const parsed = this.parse(value);
    const code = formatter.getCallingCode();
    this.globalCode.set(parsed?.isNonGeographic() ? parsed.countryCallingCode : '');
    if (detect) {
      const inferred =
        parsed?.country ?? (dial.startsWith('+') ? formatter.getCountry() : undefined);
      const match =
        countries.find((c) => c.id === inferred) ??
        (code && this.selected().code !== code
          ? countries.find((c) => c.code === code)
          : undefined);
      if (match) this.selected.set(match);
    }
    // Refuse a lossy rewrite even when the library recognises a shorter number.
    if (formatted.replace(/[^+0-9]/g, '') !== dial || formatted + suffix === value) return;
    // Map both ends of a selection by dialled symbols, independent of spaces,
    // brackets and dashes introduced by the formatter.
    const caret = (offset: number) => {
      if (offset >= value.length - suffix.length)
        return formatted.length + offset - (value.length - suffix.length);
      const before = value.slice(0, offset);
      let remaining = (before.match(/[+＋0-9０-９٠-٩۰-۹]/g) ?? []).length;
      if (dial.startsWith('+') && !/[+＋]/.test(main)) {
        remaining -= main.replace(/\D/g, '').length - dial.length;
      }
      let index = 0;
      while (index < formatted.length && remaining > 0)
        if (/[+0-9]/.test(formatted[index++])) remaining--;
      return index;
    };
    const start = caret(input.selectionStart ?? value.length);
    const end = caret(input.selectionEnd ?? value.length);
    const direction = input.selectionDirection ?? 'none';
    input.value = formatted + suffix;
    input.setSelectionRange(start, end, direction);
  }

  // Expand a single separator deletion to the adjacent digit. The browser performs
  // the edit, preserving normal undo, selection replacement and input events.
  beforeInput(input: HTMLInputElement, event: InputEvent) {
    const pos = input.selectionStart;
    if (pos === null || pos !== input.selectionEnd || event.isComposing) return;
    const value = input.value;
    if (pos > splitPhone(value).main.length) return;
    if (event.inputType === 'deleteContentBackward') {
      const match = value.slice(0, pos).match(/\d[() -]+$/);
      if (match) input.setSelectionRange(pos - match[0].length, pos);
    } else if (event.inputType === 'deleteContentForward') {
      const match = value.slice(pos).match(/^[() -]+\d/);
      if (match) input.setSelectionRange(pos, pos + match[0].length);
    }
  }
}
