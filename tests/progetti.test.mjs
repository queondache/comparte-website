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
    const mails = page(PAGES[lang].staffetta).querySelectorAll('main a.btn').map((a) => a.getAttribute('href')).filter((h) => h.startsWith('mailto:'));
    assert.equal(mails.length, 7);
    for (const m of mails) {
      const u = new URL(m.replace(/&amp;/g, '&'));
      assert.equal(u.protocol + u.pathname, 'mailto:info@comparte.it');
      assert.ok(u.searchParams.get('subject'));
      assert.match(u.searchParams.get('body'), /2027/);
    }
  });

  test(`${lang}: la mappa ha le 4 frazioni e ogni tratto della testata porta alla sua`, () => {
    const p = page(PAGES[lang].staffetta);
    assert.equal(p.querySelectorAll('[data-relay-map] .line').length, 4);
    const picks = p.querySelectorAll('.picker a');
    assert.equal(picks.length, 4);
    picks.forEach((a, i) => assert.equal(p.querySelector(a.getAttribute('href'))?.getAttribute('data-leg'), String(i + 1)));
  });

  test(`${lang}: la mappa dichiara la fonte e che il percorso 2027 non è confermato`, () => {
    const note = page(PAGES[lang].staffetta).querySelector('.route-note');
    assert.ok(note.querySelector('a[href="https://www.openstreetmap.org/copyright"]'));
    assert.match(note.text, /2026/);
    assert.match(note.text, /deve ancora confermare|todavía debe confirmar|have yet to confirm/);
  });

  test(`${lang}: dopo «Come si partecipa» c'è Luca Fulgaro con il link al suo sito`, () => {
    const p = page(PAGES[lang].staffetta);
    const links = p.querySelectorAll('.coach a').map((a) => a.getAttribute('href'));
    assert.deepEqual(links, ['https://www.fulgarocorpoemente.it/']);
    assert.match(p.querySelector('.coach').text, /Luca Fulgaro/);
    const order = p.querySelectorAll('main h2').map((h) => h.getAttribute('id'));
    assert.equal(order.indexOf('coach-title'), order.indexOf('how-title') + 1);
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
