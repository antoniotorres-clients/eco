// The demo for visitors without the login, opened from the login screen (gate.js): the same dashboard, with a guided
// visit. The yellow dot of the logo walks the page and stops where each card of the visit talks about, as in the
// demos of Field Viewer and Bici Viewer (kobo-viewer, demo.js). Its markup is built here, so it exists only in the demo.
// During the visit the clock stands still at a moment that shows every story of the day; it runs again at the end.

import { tx } from './i18n.js';
import './demo-en.js'; // its English texts, added before the stops below are read

const $ = (s) => document.querySelector(s);
const CONTACT = ['hello', 'antoniotorres.eu'].join('@'); // joined here, so that simple address collectors miss it
const GAP = 24; // between the lit area and the card, where the dot rests
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// `at` is what the stop lights, or the element inside it with `card` (the card around it); none: the dot waits above
// the strip.
export const STOPS = [
  { title: tx`Uma feira com lotação máxima`,
    text: tx`A Feira de Primavera ocupa o Pavilhão 2 e não pode ter mais de 2 000 pessoas lá dentro. A organização quer saber, a cada momento, quantas estão no recinto, sem ninguém a contar à porta. As três portas já têm contadores Eco-Counter, e este painel lê-os através da API Eco-Visio. A feira e os números são inventados.` },
  { at: '.herofig', title: tx`Quantas estão lá dentro`,
    text: tx`Entradas menos saídas desde a abertura, comparadas com a lotação. As duas marcas no medidor são os limiares de alerta, 70% e 90%.` },
  { at: '.clockbar', title: tx`O relógio e o atraso`,
    text: tx`O relógio corre a ×60, um minuto por segundo, para mostrar o dia inteiro em poucos minutos. Os contadores não enviam ao segundo: juntam as passagens e enviam de tempos a tempos. No fim da visita, muda o envio para "a cada hora" e vê o painel ficar para trás. É o atraso que decide se isto serve.` },
  { at: 'nav.areas', title: tx`Seis secções`,
    text: tx`Agora, Ao longo do dia, Portas, Como chegam, Passagens e Como funciona. O menu fica sempre à mão.` },
  { at: '#occChart', card: true, title: tx`O dia e a faixa amarela`,
    text: tx`A lotação de 15 em 15 minutos desde a abertura. A faixa amarela é o tempo à espera dos próximos dados. O botão Tabela mostra os mesmos números em linhas.` },
  { at: '#alerts', card: true, title: tx`Alertas`,
    text: tx`Lotação a 70% e a 90%, porta parada e estacionamento de bicicletas quase cheio. O servidor calcula-os a cada minuto, e ninguém precisa de estar a olhar para o gráfico.` },
  { at: '#portas .g', title: tx`Uma porta parada salta à vista`,
    text: tx`A Porta Sul não envia dados desde as 16:09. A planta e a tabela mostram a hora do último dado de cada contador. Quando a porta volta, chega tudo o que ficou para trás.` },
  { at: '#modos .g', title: tx`A pé ou de bicicleta`,
    text: tx`Os contadores separam peões de bicicletas sem trabalho adicional. O estacionamento estima as bicicletas que ainda estão no recinto.` },
  { at: '#passagens .g', title: tx`Passagem a passagem`,
    text: tx`Os contadores mais completos dão a hora ao segundo, o sentido e a velocidade das bicicletas. Ao lado vê-se quando chegou cada envio.` },
  { at: '#funciona', title: tx`O que dá e o que não dá`, last: true,
    text: tx`O que já se faz com pouco esforço, as condições e o próximo passo: um teste de um dia com contadores reais. Agora é contigo: mexe em tudo, aqui não estragas nada.` },
];

const visit = { step: 0, at: null, flight: null, clock: null };

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function button(cls, text, run) {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', run);
  return b;
}

function contact(text) {
  const line = el('p', 'democontact', `${text} `);
  const link = el('a', null, CONTACT);
  link.href = `mailto:${CONTACT}?subject=${encodeURIComponent('Eco Viewer')}`;
  line.append(link);
  return line;
}

const target = (stop) => (stop.card ? $(stop.at).closest('.card') : $(stop.at));
const inMenu = (node) => !!node.closest('.menu');

// The card is a strip at the bottom, like a subtitle, and the rest of the window shows the page. A stop in the dark
// bar or the section bar scrolls until the bar sticks to the top; any other stop lands just under the bar.
function place(scroll) {
  const stop = STOPS[visit.step];
  const strip = $('#visitCard').getBoundingClientRect();
  const lit = $('#visit .lit');
  if (!stop.at) {
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
    const rest = { x: strip.left + 34, y: strip.top - GAP };
    Object.assign(lit.style, { left: `${rest.x}px`, top: `${rest.y}px`, width: '0px', height: '0px' });
    return rest;
  }
  const node = target(stop);
  const menu = $('.menu');
  if (scroll) {
    const stuck = $('.hero').getBoundingClientRect().bottom + scrollY; // where the bar starts to stick
    const top = inMenu(node) ? stuck : node.getBoundingClientRect().top + scrollY - menu.offsetHeight - 14;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }
  const r = node.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const cover = inMenu(node) || m.top > 0 ? 0 : m.bottom; // the sticky bar hides what passes under it
  const top = Math.min(Math.max(r.top, cover), strip.top - GAP - 20);
  const bottom = Math.max(top + 20, Math.min(r.bottom, strip.top - GAP));
  const left = Math.max(0, r.left);
  Object.assign(lit.style, { left: `${left}px`, top: `${top}px`, width: `${Math.min(r.right, innerWidth) - left}px`, height: `${bottom - top}px` });
  return { x: Math.max(strip.left, left) + 34, y: bottom };
}

// The dot follows a curve and leaves a line behind, as in Field Viewer and Bici Viewer (kobo-viewer, tour.js).
function drawFlight(dot, line, from, to) {
  const bend = Math.min(140, Math.hypot(to.x - from.x, to.y - from.y) / 3);
  const third = (to.x - from.x) / 3;
  line.setAttribute('d', `M${from.x},${from.y}C${from.x + third},${from.y + bend} ${to.x - third},${to.y + bend} ${to.x},${to.y}`);
  const length = line.getTotalLength();
  const frames = Array.from({ length: 31 }, (_, i) => {
    const p = line.getPointAtLength((length * i) / 30);
    return { transform: `translate(${p.x}px, ${p.y}px)` };
  });
  const timing = { duration: 950, easing: 'cubic-bezier(.5, 0, .2, 1)' };
  const flight = dot.animate(frames, timing);
  line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing);
  line.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1700 });
  dot.querySelectorAll('path').forEach((ring, i) => ring.animate(
    [{ transform: 'scale(.2)', opacity: 0 }, { opacity: 0.9, offset: 0.3 }, { transform: 'scale(1)', opacity: 0 }],
    { duration: 1300, delay: 800 + i * 160, easing: 'ease-out' },
  ));
  return flight;
}

function moveTo(to, fly) {
  const from = visit.at ?? to;
  visit.at = to;
  visit.flight?.cancel();
  $('#visit .dot').style.transform = `translate(${to.x}px, ${to.y}px)`;
  if (fly && !still()) visit.flight = drawFlight($('#visit .dot'), $('#visit .trail path'), from, to);
}

function show(step) {
  visit.step = step;
  const { title, text, last } = STOPS[step];
  $('#visitTitle').textContent = title;
  $('#visitText').textContent = text;
  $('#visitCount').textContent = tx`${step + 1} de ${STOPS.length}`;
  $('#visit .democontact').hidden = !last;
  $('#visitBack').hidden = !step;
  $('#visitSkip').hidden = !!last;
  $('#visitNext').textContent = last ? tx`Explorar` : tx`Seguinte`;
  moveTo(place(true), true);
  $('#visitNext').focus({ preventScroll: true });
}

function build() {
  const dialog = el('dialog', 'tour visit');
  dialog.id = 'visit';
  dialog.setAttribute('aria-labelledby', 'visitTitle');
  // The rings that spread from the dot where it lands, and the line it leaves behind.
  const svg = (inner, cls) => {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    if (cls) box.setAttribute('class', cls);
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = inner;
    return box;
  };
  const dot = el('div', 'dot');
  dot.setAttribute('aria-hidden', 'true');
  const rings = svg('<path d="M22,1C21,14 10,20 -3,19C-16,18 -22,9 -20,-3C-18,-15 -8,-21 4,-20C15,-19 23,-11 22,1Z"/><path d="M39,-3C40,17 22,33 2,34C-19,35 -37,21 -37,1C-37,-19 -21,-36 1,-35C22,-34 38,-22 39,-3Z"/><path d="M55,4C53,32 28,51 -1,52C-31,53 -54,31 -55,2C-56,-28 -31,-52 -1,-54C30,-56 57,-27 55,4Z"/>');
  rings.setAttribute('viewBox', '-60 -60 120 120');
  dot.append(rings, el('i'));
  const trail = svg('<path pathLength="1"/>', 'trail');
  const strip = el('div', 'tourcard');
  strip.id = 'visitCard';
  const named = (node, id) => Object.assign(node, { id });
  const words = el('div');
  words.setAttribute('aria-live', 'polite');
  words.append(named(el('h2'), 'visitTitle'), named(el('p'), 'visitText'), contact(tx`Gostavas de experimentar?`));
  const foot = el('div', 'tourfoot');
  foot.append(named(el('span'), 'visitCount'), named(button('textbtn', tx`Saltar`, () => dialog.close()), 'visitSkip'),
    named(button('textbtn', tx`Anterior`, () => show(visit.step - 1)), 'visitBack'),
    named(button('btn primary', tx`Seguinte`, () => (STOPS[visit.step].last ? dialog.close() : show(visit.step + 1))), 'visitNext'));
  strip.append(words, foot);
  dialog.append(el('div', 'lit'), trail, dot, strip);
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && visit.step < STOPS.length - 1) show(visit.step + 1);
    if (e.key === 'ArrowLeft' && visit.step) show(visit.step - 1);
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('touring');
    visit.clock.run();
  });
  const follow = () => { if (dialog.open) moveTo(place(false), false); };
  addEventListener('resize', follow);
  addEventListener('scroll', follow, { passive: true });
  document.body.append(dialog);
}

export function startVisit() {
  if ($('dialog[open]')) return;
  if (!$('#visit')) build();
  visit.clock.stop();
  window.scrollTo({ top: 0, behavior: 'instant' });
  const home = $('.brand i').getBoundingClientRect();
  visit.at = { x: home.left + home.width / 2, y: home.top + home.height / 2 };
  document.body.classList.add('touring');
  $('#visit').showModal();
  show(0);
}

// The demo's own bar and footer line, then the visit once the splash is gone. `clock.stop()` sets the moment the
// visit talks about and holds it; `clock.run()` lets the day go on.
export async function prepareDemo(gone, clock) {
  visit.clock = clock;
  document.body.classList.add('demoing'); // not "demo": that is the header's badge
  const inside = el('div', 'wrap');
  inside.append(el('span', null, tx`Demonstração com dados fictícios`), button('textbtn', tx`Rever a visita`, startVisit),
    button('textbtn', tx`Sair`, () => location.reload()));
  const bar = el('aside', 'demobar');
  bar.setAttribute('aria-label', tx`Demonstração`);
  bar.append(inside);
  document.body.prepend(bar);
  $('footer .wrap').append(contact(tx`Queres usar isto no teu evento?`));
  clock.stop();
  await gone;
  startVisit();
}
