'use strict';

// Preferencias de accesibilidad. Se carga en <head> SIN defer para aplicarlas antes de pintar
// la página (evita el "parpadeo" de tema claro a oscuro). Se guardan solo en este navegador.
(function () {
  // Marca que hay JavaScript: el CSS solo pliega el menú en celular si el botón va a funcionar
  document.documentElement.classList.add('js');
  const CLAVE = 'huellas-preferencias';
  const ESCALAS = [0.9, 1, 1.15, 1.3, 1.5];
  const POR_DEFECTO = {
    tema: 'auto', escala: 1, contraste: false, fuenteLegible: false,
    espaciado: false, subrayar: false, sinMovimiento: false
  };
  const oscuroSistema = window.matchMedia('(prefers-color-scheme: dark)');

  function leer() {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE)) || {};
      const p = Object.assign({}, POR_DEFECTO, guardadas);
      if (!ESCALAS.includes(p.escala)) p.escala = 1;
      if (!['auto', 'claro', 'oscuro'].includes(p.tema)) p.tema = 'auto';
      return p;
    } catch (e) {
      return Object.assign({}, POR_DEFECTO);
    }
  }

  function aplicar(p) {
    const html = document.documentElement;
    html.dataset.tema = p.tema === 'auto' ? (oscuroSistema.matches ? 'oscuro' : 'claro') : p.tema;
    html.style.setProperty('--escala', String(p.escala));
    html.classList.toggle('contraste', !!p.contraste);
    html.classList.toggle('fuente-legible', !!p.fuenteLegible);
    html.classList.toggle('espaciado', !!p.espaciado);
    html.classList.toggle('subrayar', !!p.subrayar);
    html.classList.toggle('sin-movimiento', !!p.sinMovimiento);
  }

  function guardar(p) {
    try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch (e) { /* modo privado: solo esta visita */ }
    aplicar(p);
  }

  window.HuellasPreferencias = { leer, guardar, aplicar, ESCALAS, POR_DEFECTO };
  aplicar(leer());
  // Si está en "automático", sigue los cambios del sistema en vivo
  oscuroSistema.addEventListener('change', () => aplicar(leer()));
})();
