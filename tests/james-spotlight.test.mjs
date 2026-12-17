import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);
const slug = 'student-spotlight-james-thompson-dec-2026.html';
const page = readFileSync(new URL(slug, root), 'utf8');
const index = readFileSync(new URL('student-spotlight.html', root), 'utf8');

test('James is the December latest Spotlight and has one archive card', () => {
  const feature = index.match(/<section class="featured-section">([\s\S]*?)<\/section>/)[1];
  assert.ok(feature.includes(`href="${slug}"`));
  assert.ok(feature.includes('December 2026'));
  assert.equal((index.match(new RegExp(`href="${slug}" class="spotlight-card"`, 'g')) || []).length, 1);
  for (const historic of ['ellen-simmons-oct', 'aurora-jenkins-aug', 'henry-hall-mar', 'dee-smith-feb', 'thomas-iddon-apr', 'jake-roberts-apr', 'lucas-foster-jul', 'prisha-patel-jun']) {
    assert.ok(index.includes(`student-spotlight-${historic}-2026.html`));
  }
});
test('questionnaire facts appear without stale Ellen content or invented medal results', () => {
  for (const text of ['James Thompson', 'December 2026', '1st Dan', 'seven years', 'James is 11', 'Yul-Gok', 'Twisting kick', '2nd Dan', '720 kick', 'Indomitable Spirit', 'Viva la Vida', 'Table tennis', 'Barbecue ribs', 'Thomas']) assert.ok(page.includes(text), text);
  assert.ok(!page.includes('Ellen'));
  assert.ok(!page.includes('world champion'));
  assert.ok(!page.includes('gold medals'));
  assert.ok(page.includes(`<link rel="canonical" href="https://www.traintaekwondo.co.uk/${slug}">`));
});
test('all ten supplied photos have working local references and view controls', () => {
  assert.equal((page.match(/onclick="openLb\(\d+\)"/g) || []).length, 10);
  for (const match of page.matchAll(/<img[^>]+src="([^"]+)"/g)) assert.ok(existsSync(new URL(match[1], root)), match[1]);
  assert.ok(page.includes('role="dialog" aria-modal="true"'));
});
function setupViewer() {
  let active;
  const handlers = {};
  const buttons = Array.from({ length: 3 }, () => ({ focus() { active = this; } }));
  const classes = new Set();
  const lb = { classList: { add: v => classes.add(v), remove: v => classes.delete(v), contains: v => classes.has(v) }, attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, querySelector: () => buttons[0], querySelectorAll: () => buttons };
  const elements = { lb, lbImg: {}, lbCount: {} };
  const document = { get activeElement() { return active; }, body: { style: {} }, getElementById: id => elements[id], addEventListener: (name, handler) => { handlers[name] = handler; } };
  const trigger = { focus() { active = this; } };
  active = trigger;
  const context = vm.createContext({ document });
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  vm.runInContext(scripts.at(-1)[1], context);
  return { context, document, elements, buttons, handlers, trigger };
}
test('photo viewer opens all photos, wraps navigation and restores focus on close', () => {
  const v = setupViewer();
  v.context.openLb(0);
  assert.equal(v.elements.lb.attributes['aria-hidden'], 'false');
  assert.equal(v.document.body.style.overflow, 'hidden');
  assert.ok(v.elements.lbImg.src.endsWith('james-white-belt.webp'));
  assert.equal(v.document.activeElement, v.buttons[0]);
  v.context.moveLb(-1);
  assert.ok(v.elements.lbImg.src.endsWith('james-sparring-kick.webp'));
  assert.ok(v.elements.lbCount.textContent.startsWith('10 / 10'));
  v.context.moveLb(1);
  assert.ok(v.elements.lbCount.textContent.startsWith('1 / 10'));
  v.context.closeLb();
  assert.equal(v.elements.lb.attributes['aria-hidden'], 'true');
  assert.equal(v.document.body.style.overflow, '');
  assert.equal(v.document.activeElement, v.trigger);
});
test('keyboard arrows, Escape and Tab focus trap work in the photo viewer', () => {
  const v = setupViewer();
  v.context.openLb(0);
  v.handlers.keydown({ key: 'ArrowRight' });
  assert.ok(v.elements.lbCount.textContent.startsWith('2 / 10'));
  v.handlers.keydown({ key: 'ArrowLeft' });
  assert.ok(v.elements.lbCount.textContent.startsWith('1 / 10'));
  let prevented = false;
  v.handlers.keydown({ key: 'Tab', shiftKey: true, preventDefault() { prevented = true; } });
  assert.equal(prevented, true); assert.equal(v.document.activeElement, v.buttons[2]);
  v.handlers.keydown({ key: 'Tab', shiftKey: false, preventDefault() {} });
  assert.equal(v.document.activeElement, v.buttons[0]);
  v.handlers.keydown({ key: 'Escape' });
  assert.equal(v.document.activeElement, v.trigger);
});
