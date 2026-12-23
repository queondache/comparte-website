// Pagine El Bloqueo e staffetta della Maratona di Roma
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { page, html, visibleText, LANGS, PAGES, DIST } from './lib/dist.mjs';

const site = JSON.parse(readFileSync(new URL('../src/data/site.json', import.meta.url), 'utf8'));
const load = (l) => JSON.parse(readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8'));

for (const lang of LANGS) {
  test(`${lang}: El Bloqueo porta a elbloqueo.it nella lingua giusta, in testa e in fondo`, () => {
    const cta = page(PAGES[lang].bloqueo).querySelectorAll('main a.btn').filter((a) => a.getAttribute('href') === `https://elbloqueo.it/${lang}/`);
    assert.equal(cta.length, 2);
  });

  test(`${lang}: El Bloqueo ha tre fatti, ognuno con la fonte linkata`, () => {
    const facts = page(PAGES[lang].bloqueo).querySelectorAll('.facts li');
    assert.equal(facts.length, 3);
    facts.forEach((f) => assert.match(f.querySelector('.fact-source a').getAttribute('href'), /^https:\/\//));
  });

  test(`${lang}: la staffetta ha 4 frazioni che sommano 42,195 km`, () => {
    const kms = page(PAGES[lang].staffetta).querySelectorAll('.leg-km span').map((n) => Number(n.text.replace(',', '.')));
    assert.equal(kms.length, 4);
    assert.equal(kms.reduce((a, b) => a + b, 0).toFixed(3), '42.195');
  });

  test(`${lang}: ogni invito della staffetta apre un'email a info@comparte.it già compilata`, () => {
    const mails = page(PAGES[lang].staffetta).querySelectorAll('main a.btn').map((a) => a.getAttribute('href')).filter((h) => !h.startsWith('#'));
    assert.equal(mails.length, 7);
    for (const m of mails) {
      const u = new URL(m.replace(/&amp;/g, '&'));
      assert.equal(u.protocol + u.pathname, 'mailto:info@comparte.it');
      assert.ok(u.searchParams.get('subject'));
      assert.match(u.searchParams.get('body'), /2027/);
    }
  });

  test(`${lang}: la staffetta non pubblica prezzi`, () => {
    assert.doesNotMatch(visibleText(html(PAGES[lang].staffetta)), /€|\beuros?\b|\bEUR\b/i);
  });

  test(`${lang}: home e menu mostrano la staffetta solo con relay.open`, () => {
    const p = page(PAGES[lang].home);
    assert.equal(!!p.querySelector(`#staffetta a[href="${PAGES[lang].staffetta}"]`), site.relay.open, 'blocco in home');
    assert.equal(!!p.querySelector(`header nav a[href="${PAGES[lang].staffetta}"]`), site.relay.open, 'voce di menu');
    assert.ok(p.querySelector(`header nav a[href="${PAGES[lang].bloqueo}"]`));
  });

  test(`${lang}: testi nuovi senza lineette lunghe né punti esclamativi`, () => {
    const d = load(lang);
    assert.doesNotMatch(JSON.stringify([d.homeStaffetta, d.bloqueoPage, d.staffettaPage]), /[—–!¡]/);
  });
}

test('immagini social dedicate presenti', () => {
  for (const f of ['og/bloqueo.jpg', 'og/staffetta.jpg']) assert.ok(existsSync(new URL(f, DIST)), f);
});
