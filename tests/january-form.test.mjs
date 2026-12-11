import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateContactFields } from '../january-form.mjs';

test('whitespace-only required fields produce field-specific errors', () => {
  const result = validateContactFields({ parent_name: '   ', student_name: '\t', phone: ' \n ' });
  assert.deepEqual(Object.keys(result.errors), ['parent_name', 'student_name', 'phone']);
  assert.ok(result.errors.parent_name.includes('your name'));
  assert.ok(result.errors.student_name.includes("student's name"));
  assert.ok(result.errors.phone.includes('phone number'));
});
test('required contact values are trimmed, without rejecting meaningful names', () => {
  const result = validateContactFields({ parent_name: '  Alex Smith  ', student_name: '  Jo  ', phone: '  +44 7833 665905  ' });
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.cleaned, { parent_name: 'Alex Smith', student_name: 'Jo', phone: '+44 7833 665905' });
});
test('if the module fails to load, initial HTML cannot submit personal data through a GET form', async () => {
  const html = await readFile(new URL('../january-intake.html', import.meta.url), 'utf8');
  const form = html.match(/<form id="intake-form"[^>]*>/)[0];
  const button = html.match(/<button[^>]*id="submit-button"[^>]*>/)[0];
  assert.ok(form.includes('method="post"'));
  assert.ok(form.includes('action="https://tkddash-iamcuj9t.manus.space/api/cm-contact"'));
  assert.ok(/\sdisabled(?:\s|>)/.test(button));
  assert.ok(html.includes('If the form does not load, please call'));
});
test('submission is enabled only after the handler is installed', async () => {
  const script = await readFile(new URL('../january-intake.mjs', import.meta.url), 'utf8');
  assert.ok(script.indexOf("form.addEventListener('submit'") < script.lastIndexOf('submitButton.disabled = false;'));
  assert.ok(script.includes("if (!form.reportValidity() || !selectedItem) return;"));
});
