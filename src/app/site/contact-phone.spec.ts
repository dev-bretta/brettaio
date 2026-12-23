import examples from 'libphonenumber-js/examples.mobile.json';
import { getExampleNumber, getCountries } from 'libphonenumber-js/max';
import { PhoneEditor } from '../components/lead-form/phone-editor';
import { contactPhone } from './contact-phone';
import type { CountryCode } from 'libphonenumber-js/max';

describe('international callback numbers', () => {
  const valid: [CountryCode, string, string][] = [
    ['CA', '(519) 555-0100', '+15195550100'],
    ['AU', '0412 345 678', '+61412345678'],
    ['AU', '02 9374 4000', '+61293744000'],
    ['US', '202 555 0123', '+12025550123'],
    ['CA', '011 44 20 7946 0958', '+442079460958'],
    ['GB', '020 7946 0958', '+442079460958'],
    ['AU', '0011 1 416 555 0100', '+14165550100'],
    ['CA', '00 61 412 345 678', '+61412345678'],
    ['CA', '+61 (0)412 345 678', '+61412345678'],
    ['CA', '+39 02 3661 8300', '+390236618300'],
    ['CA', '+800 1234 5678', '+80012345678'],
    ['CA', '+1 242 327 0143', '+12423270143'],
    ['CA', '+81 90 1234 5678', '+819012345678'],
    ['CA', '+91 98765 43210', '+919876543210'],
  ];
  it.each(valid)('normalises %s %s to %s', (country, value, expected) => {
    const number = contactPhone(value, country);
    expect(number?.number).toBe(expected);
    expect(contactPhone(expected)?.number).toBe(expected);
  });
  it.each([
    '',
    '+',
    '+1',
    '+61 412',
    '1234567890',
    '+1 416 555 01000',
    '++44 20 7946 0958',
    '+44 20 7946 STOP 0958',
    '4165550100 x1234567',
    '+14165550100\r\n',
  ])('rejects %j', (raw) => expect(contactPhone(raw)).toBeNull());
  it.each([' x009', ' ext. 009', '#009', ';ext=009'])('keeps extensions separate %s', (suffix) => {
    const n = contactPhone('+14165550100' + suffix);
    expect(n?.number).toBe('+14165550100');
    expect(n?.ext).toBe('009');
    expect(contactPhone('+14165550100' + suffix, 'CA', '44')).toBeNull();
  });
});

it('round trips the library mobile examples through all selectable regions', () => {
  const editor = new PhoneEditor();
  const input = document.createElement('input');
  input.type = 'tel';
  expect(editor.countries.map((country) => country.id).sort()).toEqual(getCountries().sort());
  for (const country of getCountries()) {
    const example = getExampleNumber(country, examples)!;
    input.value = '';
    editor.change(country, input);
    for (const source of [example.formatNational(), example.formatInternational()]) {
      input.value = source;
      editor.format(input);
      expect(editor.parse(input.value)?.number, country + ' ' + source).toBe(example.number);
    }
  }
});

it('retains digits when switching countries and correcting an overlong number', () => {
  const editor = new PhoneEditor();
  const input = document.createElement('input');
  input.type = 'tel';
  input.value = '+61 412 345 678 x002';
  editor.format(input);
  editor.change('GB', input);
  expect(input.value.replace(/[^0-9+x]/g, '')).toBe('+44412345678x002');
  input.value = '+1416555010099';
  editor.format(input);
  expect(input.value.replace(/[^0-9+]/g, '')).toBe('+1416555010099');
  expect(editor.parse(input.value)).toBeNull();
});

it('maps the caret and selection by digit when formatting and deleting separators', () => {
  const editor = new PhoneEditor();
  const input = document.createElement('input');
  input.type = 'tel';
  input.value = '4165550100';
  input.setSelectionRange(4, 6, 'backward');
  editor.format(input);
  expect(input.value).toBe('(416) 555-0100');
  expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('55');
  expect(input.selectionDirection).toBe('backward');
  input.setSelectionRange(9, 9);
  editor.beforeInput(input, new InputEvent('beforeinput', { inputType: 'deleteContentForward' }));
  expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('-0');
  input.setRangeText('', input.selectionStart!, input.selectionEnd!, 'end');
  editor.format(input);
  expect(input.value.replace(/\D/g, '')).toBe('416555100');
  expect(input.value.slice(0, input.selectionStart!).replace(/\D/g, '')).toBe('416555');
});
