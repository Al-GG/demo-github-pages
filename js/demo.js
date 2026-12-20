// Comportamiento de la demo estática (solo se incluye en la exportación para GitHub Pages).
(function () {
  'use strict';
  const yo = document.currentScript;
  const vista = yo.dataset.vista;                         // visitante | ana | mod
  const raiz = new URL('..', yo.src);                     // js/demo.js -> raíz del sitio
  const carpeta = new URL(vista === 'visitante' ? '.' : vista + '/', raiz);
  const NOMBRES = { visitante: 'Visitante', ana: 'Ana (usuaria)', mod: 'Moderación' };

  const estilo = document.createElement('style');
  estilo.textContent = `
    .demo-banda{position:relative;z-index:60;background:#2b2140;color:#fff7ec;font:600 .9rem/1.4 system-ui,sans-serif;
      padding:.45rem 1rem;display:flex;flex-wrap:wrap;gap:.4rem 1rem;align-items:center;justify-content:center;text-align:center}
    .demo-banda a{color:#ffd29a;text-decoration:underline;text-underline-offset:2px}
    .demo-banda a[aria-current]{color:#fff;font-weight:800;text-decoration-thickness:2px}
    .demo-banda nav{display:flex;gap:.7rem;flex-wrap:wrap;justify-content:center}
    @media (max-width:760px){
      .demo-banda{font-size:.78rem;padding:.3rem .6rem;gap:.5rem;flex-wrap:nowrap;white-space:nowrap;overflow-x:auto}
      .demo-banda .demo-largo{display:none}
      .demo-banda nav{flex-wrap:nowrap;gap:.55rem}
    }
    .demo-aviso{position:fixed;left:50%;bottom:1.2rem;transform:translateX(-50%);z-index:9999;max-width:min(92vw,30rem);
      background:#2b2140;color:#fff7ec;padding:.8rem 1.1rem;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.3);
      font:500 .95rem/1.45 system-ui,sans-serif}
    .demo-cuentas{border:2px dashed #ff6b2c;border-radius:14px;padding:1rem 1.2rem;margin:0 0 1.2rem}
    .demo-cuentas p{margin:.2rem 0 .6rem}
    .demo-cuentas a{margin-right:.6rem}`;
  document.head.appendChild(estilo);

  let temporizador;
  function avisar(texto) {
    let caja = document.querySelector('.demo-aviso');
    if (!caja) {
      caja = document.createElement('div');
      caja.className = 'demo-aviso';
      caja.setAttribute('role', 'status');
      document.body.appendChild(caja);
    }
    caja.textContent = texto;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => caja.remove(), 5000);
  }

  /** Misma regla que el exportador: sin vacíos, sin pagina=1, orden alfabético. */
  function sufijo(params) {
    const pares = [...params.entries()]
      .filter(([k, v]) => v !== '' && !(k === 'pagina' && v === '1'))
      .sort(([a], [b]) => a.localeCompare(b));
    return pares.length ? '_' + pares.map(([k, v]) => k + '-' + v).join('_').replace(/[^A-Za-z0-9_-]/g, '') : '';
  }

  document.addEventListener('submit', e => {
    const f = e.target;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (f.matches('form.filtros')) {
      const datos = new FormData(f);
      const texto = (datos.get('q') || '').trim();
      const params = new URLSearchParams();
      ['tipo', 'especie', 'sexo'].forEach(k => params.set(k, datos.get(k) || ''));
      if (texto) sessionStorage.setItem('demo-aviso', 'En la demo estática se filtra por tipo, especie y sexo; la búsqueda por texto necesita el servidor.');
      location.href = new URL('index' + sufijo(params) + '.html#buscar', carpeta).href;
      return;
    }
    if (f.matches('.menu-salir') || /logout/.test(f.getAttribute('action') || '')) {
      location.href = new URL('index.html', raiz).href;
      return;
    }
    const correo = f.querySelector('input[name="email"]');
    if (correo && f.querySelector('input[name="password"]') && !f.querySelector('input[name="nombre"]')) {
      const destino = /^mod@/i.test(correo.value) ? 'mod/' : 'ana/';
      location.href = new URL(destino + 'index.html', raiz).href;
      return;
    }
    avisar('🧪 Esto es una demo estática: aquí la acción se enviaría al servidor, pero nada se guarda.');
  }, true);

  document.addEventListener('DOMContentLoaded', () => {
    const banda = document.createElement('div');
    banda.className = 'demo-banda';
    const texto = document.createElement('span');
    const largo = document.createElement('span');
    largo.className = 'demo-largo';
    largo.textContent = ' con datos ficticios · nada se guarda';
    texto.append('🧪 Demo', largo, ' · ver como:');
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Vistas de la demo');
    Object.entries(NOMBRES).forEach(([clave, nombre]) => {
      const a = document.createElement('a');
      a.href = new URL((clave === 'visitante' ? '' : clave + '/') + 'index.html', raiz).href;
      a.textContent = nombre;
      if (clave === vista) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    banda.append(texto, nav);
    document.body.prepend(banda);

    // Enlaces para compartir: cambiar la dirección local del servidor por la real de la demo.
    const LOCAL = /https?:\/\/localhost:8080(\/[^\s"'<]*)?/g;
    const publica = ruta => {
      const id = (ruta || '').match(/^\/(?:r|reportes)\/(\d+)/);
      return new URL(id ? 'reportes/' + id[1] + '.html' : 'index.html', raiz).href;
    };
    document.querySelectorAll('[data-url]').forEach(el => {
      el.dataset.url = el.dataset.url.replace(LOCAL, (_, ruta) => publica(ruta));
    });
    document.querySelectorAll('a[href*="localhost%3A8080"]').forEach(a => {
      a.href = a.href.replace(/http%3A%2F%2Flocalhost%3A8080((?:%2F[A-Za-z0-9_-]*)*)/g,
        (_, ruta) => encodeURIComponent(publica(decodeURIComponent(ruta))));
    });
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
      if (n.nodeValue.includes('localhost:8080')) {
        n.nodeValue = n.nodeValue.replace(/(?:https?:\/\/)?localhost:8080(\/\S*)?/g,
          (_, ruta) => publica(ruta).replace(/^https?:\/\//, ''));
      }
    }

    // En el login, accesos directos a las cuentas demo.
    const login = document.querySelector('input[name="password"]')?.form;
    if (login && !login.querySelector('input[name="nombre"]')) {
      const caja = document.createElement('div');
      caja.className = 'demo-cuentas';
      const p = document.createElement('p');
      p.textContent = 'En la demo no hay contraseñas: elige una cuenta de ejemplo.';
      const ana = document.createElement('a');
      ana.href = new URL('ana/index.html', raiz).href;
      ana.className = 'boton';
      ana.textContent = 'Entrar como Ana';
      const mod = document.createElement('a');
      mod.href = new URL('mod/index.html', raiz).href;
      mod.className = 'boton secundario';
      mod.textContent = 'Entrar como moderación';
      caja.append(p, ana, mod);
      login.before(caja);
    }

    const pendiente = sessionStorage.getItem('demo-aviso');
    if (pendiente) { sessionStorage.removeItem('demo-aviso'); avisar(pendiente); }
  });
})();
