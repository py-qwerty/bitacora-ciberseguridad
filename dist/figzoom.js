// Ampliar figuras: clic (o Intro) en el dibujo de un bloque `figure` → lo abre a pantalla completa.
// Sirve sobre todo cuando la columna de preguntas estrecha el texto y el SVG queda pequeño.
const dlg = document.createElement('dialog');
dlg.className = 'fig-zoom';
dlg.setAttribute('aria-label', 'Figura ampliada');
dlg.innerHTML = '<div class="fig-zoom-bar"><b></b><button type="button" class="btn secondary">Cerrar ✕</button></div><div class="fig-body"></div>';
const title = dlg.querySelector('b'), body = dlg.querySelector('.fig-body');
dlg.querySelector('button').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg || e.target === body) dlg.close(); });
dlg.addEventListener('close', () => { body.replaceChildren(); });
document.body.append(dlg);

const target = e => e.target.closest?.('.tb-figure:not(.tb-photo) .fig-body');
function open(fb) {
  const art = fb.querySelector('svg, img');
  if (!art) return;
  title.textContent = fb.closest('figure').querySelector('figcaption b')?.textContent || '';
  body.replaceChildren(art.cloneNode(true));
  dlg.showModal();
}
document.addEventListener('click', e => {
  const fb = target(e);
  if (fb && !e.target.closest('a,button')) open(fb);
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.tb-figure:not(.tb-photo) .fig-body')) { e.preventDefault(); open(e.target); }
});
// hace enfocables con teclado los dibujos que van apareciendo
new MutationObserver(() => {
  document.querySelectorAll('.tb-figure:not(.tb-photo) .fig-body:not([tabindex])').forEach(fb => {
    fb.tabIndex = 0; fb.setAttribute('role', 'button'); fb.title = 'Ampliar la figura';
  });
}).observe(document.body, { childList: true, subtree: true });
