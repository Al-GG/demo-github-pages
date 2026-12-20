'use strict';

// Mapas con Leaflet + OpenStreetMap. Sin scripts en línea para cumplir la Content-Security-Policy.
(function () {
  const COLORES = { PERDIDA: '#f0435a', ENCONTRADA: '#17a374', AVISTADA: '#ffb627' };
  // Color de líneas del tema activo (claro, oscuro o alto contraste)
  const TINTA = () => getComputedStyle(document.documentElement).getPropertyValue('--linea').trim() || '#2b2140';
  const TESELAS = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATRIBUCION = '&copy; colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  function crearMapa(el, zoom) {
    const centro = [parseFloat(el.dataset.lat), parseFloat(el.dataset.lng)];
    const mapa = L.map(el).setView(centro, zoom);
    L.tileLayer(TESELAS, {
      maxZoom: 19,
      attribution: ATRIBUCION,
      // OpenStreetMap exige un Referer válido; sin él responde 403 "Access blocked"
      referrerPolicy: 'strict-origin-when-cross-origin'
    }).addTo(mapa);
    return { mapa, centro };
  }

  // Construye el popup con nodos DOM (no innerHTML) para evitar inyección de HTML
  // La foto se resuelve respecto de la URL del JSON y p.url (si viene) respecto de la página:
  // así el mapa también funciona en la copia estática publicada en una subcarpeta.
  function popup(p, urlApi) {
    const div = document.createElement('div');
    if (p.foto) {
      const img = document.createElement('img');
      img.src = new URL(p.foto, urlApi).href;
      img.alt = '';
      img.className = 'popup-foto';
      div.appendChild(img);
    }
    const a = document.createElement('a');
    a.href = p.url || '/reportes/' + encodeURIComponent(p.id);
    a.textContent = p.titulo;
    div.appendChild(a);
    const fecha = document.createElement('div');
    fecha.textContent = p.fecha;
    div.appendChild(fecha);
    return div;
  }

  function mapaInicio(el) {
    const { mapa } = crearMapa(el, 14);
    const urlApi = new URL(el.dataset.api, location.href);
    fetch(urlApi, { headers: { Accept: 'application/json' } })
      .then(r => r.json())
      .then(puntos => {
        puntos.forEach(p => {
          L.circleMarker([p.lat, p.lng], {
            radius: 10, color: TINTA(), weight: 2.5, fillColor: COLORES[p.tipo] || '#999', fillOpacity: 1
          }).bindPopup(popup(p, urlApi)).addTo(mapa);
        });
      })
      .catch(() => { /* el listado sigue disponible bajo el mapa */ });
  }

  function mapaFormulario(el) {
    const inLat = document.getElementById('latitud');
    const inLng = document.getElementById('longitud');
    const { mapa, centro } = crearMapa(el, 14);
    L.circle(centro, { radius: parseFloat(el.dataset.radio) * 1000, color: TINTA(), weight: 2, fill: false, dashArray: '8 8' }).addTo(mapa);
    let marcador = null;

    function marcar(latlng) {
      const err = document.getElementById('error-ubicacion');
      if (err) err.textContent = '';
      inLat.value = latlng.lat.toFixed(6);
      inLng.value = latlng.lng.toFixed(6);
      if (marcador) {
        marcador.setLatLng(latlng);
      } else {
        marcador = L.circle(latlng, { radius: 120, color: TINTA(), weight: 2.5, fillColor: '#ff6b2c', fillOpacity: .55 }).addTo(mapa);
      }
    }

    if (inLat.value && inLng.value) {
      const ll = L.latLng(parseFloat(inLat.value), parseFloat(inLng.value));
      marcar(ll);
      mapa.setView(ll, 16);
    }
    mapa.on('click', e => marcar(e.latlng));

    // El mapa se crea dentro de un paso oculto: al mostrarse hay que recalcular su tamaño
    window.addEventListener('huellas:paso', () => {
      mapa.invalidateSize();
      if (marcador) mapa.setView(marcador.getLatLng(), mapa.getZoom());
    });

    const boton = document.getElementById('usar-ubicacion');
    if (boton && 'geolocation' in navigator) {
      boton.addEventListener('click', () => {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const ll = L.latLng(pos.coords.latitude, pos.coords.longitude);
            marcar(ll);
            mapa.setView(ll, 16);
          },
          () => alert('No pudimos obtener tu ubicación. Marca el lugar tocando el mapa.'));
      });
    } else if (boton) {
      boton.classList.add('oculto');
    }
  }

  function mapaDetalle(el) {
    const { mapa, centro } = crearMapa(el, 15);
    L.circle(centro, { radius: 200, color: TINTA(), weight: 2.5, fillColor: '#ff6b2c', fillOpacity: .35 }).addTo(mapa);
  }

  // El nombre solo tiene sentido para mascotas perdidas (lo conoce el dueño)
  function campoNombre() {
    const campo = document.getElementById('campo-nombre');
    if (!campo) return;
    const radios = document.querySelectorAll('input[name="tipo"]');
    const actualizar = () => {
      const sel = document.querySelector('input[name="tipo"]:checked');
      campo.classList.toggle('oculto', !!sel && sel.value !== 'PERDIDA');
    };
    radios.forEach(r => r.addEventListener('change', actualizar));
    actualizar();
  }

  // Muestra un campo solo cuando se cumple una condición del formulario
  function alternar(idCampo, condicion, disparadores) {
    const campo = document.getElementById(idCampo);
    if (!campo) return;
    const actualizar = () => campo.classList.toggle('oculto', !condicion());
    disparadores.forEach(d => d && d.addEventListener('change', actualizar));
    actualizar();
  }

  function camposCondicionales() {
    const especie = document.getElementById('especie');
    alternar('campo-especie-detalle', () => especie && especie.value === 'OTRO', [especie]);
    const chip = document.getElementById('tiene-chip');
    alternar('campo-chip', () => chip && chip.checked, [chip]);
    const tipos = Array.from(document.querySelectorAll('input[name="tipo"]'));
    const tipoEs = valor => tipos.some(t => t.checked && t.value === valor);
    alternar('campo-ubicacion-actual', () => tipoEs('ENCONTRADA'), tipos);
    const ubicaciones = Array.from(document.querySelectorAll('input[name="ubicacionActual"]'));
    alternar('campo-ubicacion-detalle',
      () => ubicaciones.some(u => u.checked && u.value !== 'CONMIGO'), ubicaciones);
  }

  // Vista previa de fotos y límite total (actuales que se conservan + nuevas)
  function fotos() {
    const input = document.getElementById('input-fotos');
    if (!input) return;
    const previa = document.getElementById('vista-previa');
    const aviso = document.getElementById('aviso-fotos');
    const max = parseInt(input.dataset.max, 10);
    const quitar = document.querySelectorAll('input[name="eliminarFotos"]');
    const urls = [];

    const revisar = () => {
      const conservadas = parseInt(input.dataset.actuales || '0', 10)
        - Array.from(quitar).filter(q => q.checked).length;
      const total = conservadas + input.files.length;
      const exceso = total > max;
      aviso.textContent = exceso ? `Máximo  fotos en total: tienes . Quita alguna.` : '';
      input.setCustomValidity(exceso ? aviso.textContent : '');
    };

    input.addEventListener('change', () => {
      urls.forEach(URL.revokeObjectURL);
      urls.length = 0;
      previa.replaceChildren();
      Array.from(input.files).forEach(f => {
        const img = document.createElement('img');
        const url = URL.createObjectURL(f);
        urls.push(url);
        img.src = url;
        img.alt = '';
        previa.appendChild(img);
      });
      revisar();
    });
    quitar.forEach(q => q.addEventListener('change', () => {
      q.closest('.foto-actual').classList.toggle('quitada', q.checked);
      revisar();
    }));
  }

  // Galería del detalle: las miniaturas cambian la foto principal
  function galeria() {
    const principal = document.getElementById('foto-principal');
    if (!principal) return;
    document.querySelectorAll('.miniatura').forEach(b => {
      b.addEventListener('click', () => {
        principal.src = b.dataset.src;
        document.querySelectorAll('.miniatura').forEach(x => x.classList.remove('activa'));
        b.classList.add('activa');
      });
    });
  }

  // Formulario por pasos: muestra uno a la vez, valida antes de avanzar y salta al paso con errores
  function asistente() {
    const form = document.getElementById('asistente');
    if (!form) return;
    const pasos = Array.from(form.querySelectorAll('.paso'));
    const progreso = document.getElementById('progreso');
    const atras = document.getElementById('paso-atras');
    const siguiente = document.getElementById('paso-siguiente');
    const enviar = document.getElementById('paso-enviar');
    const total = pasos.length;
    const revisitar = form.dataset.modo === 'editar' || form.dataset.enviado === 'true';
    let actual = 1;
    let maxVisitado = revisitar ? total : 1;

    // La validación la hace este script paso a paso (el navegador no puede enfocar campos ocultos)
    form.noValidate = true;
    form.classList.add('con-pasos');
    progreso.hidden = false;

    const visibles = n => Array.from(pasos[n - 1].querySelectorAll('input, select, textarea'))
      .filter(c => c.type !== 'hidden' && !c.closest('.oculto'));

    function validar(n) {
      for (const campo of visibles(n)) {
        if (!campo.checkValidity()) {
          mostrar(n, false);
          campo.reportValidity();
          return false;
        }
      }
      if (n === 3 && !document.getElementById('latitud').value) {
        mostrar(3, false);
        const err = document.getElementById('error-ubicacion');
        err.textContent = 'Marca en el mapa dónde ocurrió (toca el mapa o usa tu ubicación).';
        document.getElementById('mapa-form').scrollIntoView({ block: 'center' });
        return false;
      }
      return true;
    }

    function mostrar(n, enfocar = true) {
      actual = n;
      maxVisitado = Math.max(maxVisitado, n);
      pasos.forEach((p, i) => p.classList.toggle('activo', i + 1 === n));
      progreso.querySelectorAll('li').forEach((li, i) => {
        li.classList.toggle('actual', i + 1 === n);
        li.classList.toggle('hecho', i + 1 < n);
        const b = li.querySelector('button');
        b.disabled = i + 1 > maxVisitado;
        if (i + 1 === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      progreso.style.setProperty('--avance', String((n - 1) / (total - 1)));
      atras.hidden = n === 1;
      siguiente.hidden = n === total;
      enviar.hidden = n !== total;
      window.dispatchEvent(new CustomEvent('huellas:paso', { detail: n }));
      if (enfocar) {
        const titulo = pasos[n - 1].querySelector('.paso-titulo');
        titulo.setAttribute('tabindex', '-1');
        titulo.focus({ preventScroll: true });
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    siguiente.addEventListener('click', () => { if (validar(actual)) mostrar(actual + 1); });
    atras.addEventListener('click', () => mostrar(actual - 1));
    progreso.querySelectorAll('button[data-ir]').forEach(b => b.addEventListener('click', () => {
      const destino = parseInt(b.dataset.ir, 10);
      // Hacia atrás siempre; hacia adelante solo validando los pasos intermedios
      for (let n = actual; n < destino; n++) if (!validar(n)) return;
      mostrar(destino);
    }));

    // Enter en un campo de texto avanza de paso en vez de enviar el formulario a medias
    form.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'submit' && actual < total) {
        e.preventDefault();
        siguiente.click();
      }
    });

    form.addEventListener('submit', e => {
      for (let n = 1; n <= total; n++) {
        if (!validar(n)) { e.preventDefault(); return; }
      }
      enviar.disabled = true;
      enviar.textContent = 'Enviando…';
    });

    // Si el servidor devolvió errores, abrir el primer paso que tenga alguno
    const conError = pasos.findIndex(p => Array.from(p.querySelectorAll('.error-campo'))
      .some(e => e.textContent.trim() !== ''));
    mostrar(conError >= 0 ? conError + 1 : 1, false);
  }

  // Compartir: menú nativo del teléfono (si existe) y copiar enlace
  function compartir() {
    const nativo = document.getElementById('compartir-nativo');
    if (nativo && navigator.share) {
      nativo.classList.remove('oculto');
      nativo.addEventListener('click', () => {
        navigator.share({ title: nativo.dataset.titulo, text: nativo.dataset.texto, url: nativo.dataset.url })
          .catch(() => { /* el usuario canceló */ });
      });
    }
    const copiar = document.getElementById('copiar-enlace');
    if (copiar) {
      const original = copiar.textContent;
      copiar.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(copiar.dataset.url);
          copiar.textContent = '✅ ¡Enlace copiado!';
        } catch (e) {
          window.prompt('Copia este enlace:', copiar.dataset.url);
        }
        setTimeout(() => { copiar.textContent = original; }, 2500);
      });
    }
  }

  // Panel de accesibilidad: tema, tamaño de texto y opciones de lectura
  function panelAccesibilidad() {
    const prefs = window.HuellasPreferencias;
    const boton = document.getElementById('a11y-boton');
    const panel = document.getElementById('a11y-panel');
    if (!prefs || !boton || !panel) return;
    const salida = document.getElementById('a11y-escala');
    const menos = document.getElementById('a11y-menos');
    const mas = document.getElementById('a11y-mas');
    let p = prefs.leer();

    const pintar = () => {
      panel.querySelectorAll('input[name="a11y-tema"]').forEach(r => { r.checked = r.value === p.tema; });
      panel.querySelectorAll('input[data-pref]').forEach(c => { c.checked = !!p[c.dataset.pref]; });
      const i = prefs.ESCALAS.indexOf(p.escala);
      salida.textContent = Math.round(p.escala * 100) + '%';
      menos.disabled = i <= 0;
      mas.disabled = i >= prefs.ESCALAS.length - 1;
    };
    const cambiar = cambio => { p = Object.assign({}, p, cambio); prefs.guardar(p); pintar(); };

    const abrir = () => {
      panel.hidden = false;
      boton.setAttribute('aria-expanded', 'true');
      pintar();
      (panel.querySelector('input:checked') || panel.querySelector('input')).focus();
    };
    const cerrar = (devolverFoco = true) => {
      panel.hidden = true;
      boton.setAttribute('aria-expanded', 'false');
      if (devolverFoco) boton.focus();
    };

    boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
    document.getElementById('a11y-cerrar').addEventListener('click', () => cerrar());
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) cerrar(); });
    document.addEventListener('click', e => {
      if (!panel.hidden && !panel.contains(e.target) && !boton.contains(e.target)) cerrar(false);
    });

    panel.querySelectorAll('input[name="a11y-tema"]').forEach(r =>
      r.addEventListener('change', () => cambiar({ tema: r.value })));
    panel.querySelectorAll('input[data-pref]').forEach(c =>
      c.addEventListener('change', () => cambiar({ [c.dataset.pref]: c.checked })));
    const mover = paso => {
      const i = prefs.ESCALAS.indexOf(p.escala) + paso;
      if (i >= 0 && i < prefs.ESCALAS.length) cambiar({ escala: prefs.ESCALAS[i] });
    };
    menos.addEventListener('click', () => mover(-1));
    mas.addEventListener('click', () => mover(1));
    document.getElementById('a11y-restablecer').addEventListener('click', () => cambiar(prefs.POR_DEFECTO));
  }

  // Confirmación para acciones con data-confirmar
  function confirmaciones() {
    document.querySelectorAll('form[data-confirmar]').forEach(f => {
      f.addEventListener('submit', e => {
        if (!confirm(f.dataset.confirmar)) e.preventDefault();
      });
    });
  }

  // Cinta de novedades estilo noticiero: avanza de derecha a izquierda y parte sola a los 2,5 s.
  // Se detiene con el botón de pausa (WCAG 2.2.2), al pasar el mouse o enfocarla (CSS) y con la opción
  // "Reducir movimiento" del panel de accesibilidad.
  function novedades() {
    const pista = document.getElementById('novedades-pista');
    if (!pista) return;
    const cinta = pista.closest('.novedades');
    const pausa = document.getElementById('novedades-pausa');
    const VELOCIDAD = 55;   // píxeles por segundo: se lee cómodo

    // Copia del contenido para que el ciclo sea continuo; oculta para lectores de pantalla y teclado
    Array.from(pista.children).forEach(li => {
      const copia = li.cloneNode(true);
      copia.setAttribute('aria-hidden', 'true');
      copia.querySelectorAll('a').forEach(a => a.setAttribute('tabindex', '-1'));
      pista.appendChild(copia);
    });
    function ajustarVelocidad() {
      const recorrido = pista.scrollWidth / 2;
      pista.style.setProperty('--duracion-cinta', Math.max(20, Math.round(recorrido / VELOCIDAD)) + 's');
    }
    ajustarVelocidad();
    window.addEventListener('resize', ajustarVelocidad);

    let pausada = false;
    function aplicar() {
      cinta.classList.toggle('en-marcha', !pausada);
      pausa.textContent = pausada ? '▶' : '⏸';
      pausa.setAttribute('aria-pressed', String(pausada));
      pausa.setAttribute('aria-label', pausada ? 'Reanudar la cinta de novedades' : 'Pausar la cinta de novedades');
    }
    pausa.classList.remove('oculto');
    pausa.addEventListener('click', () => { pausada = !pausada; aplicar(); });
    // Parte quieta 2,5 s para alcanzar a leer el primer mensaje; luego avanza (salvo que ya la hayan pausado)
    setTimeout(aplicar, 2500);
  }

  // Avisos en vivo: cada 30 s (y al volver a la pestaña) pregunta si hay mensajes o pistas nuevas.
  // Actualiza los contadores sin recargar y muestra una tarjeta emergente que se anuncia a lectores de pantalla.
  function avisosEnVivo() {
    const nodo = document.getElementById('avisos-en-vivo');
    const caja = document.getElementById('avisos-flotantes');
    if (!nodo || !caja || !window.fetch) return;
    const CLAVE = 'huellas-avisos-desde-' + nodo.dataset.usuario;
    const INTERVALO = 30000, DURACION = 12000, MAXIMO = 3;
    const base = (nodo.dataset.base || '/').replace(/\/$/, '');
    const tituloBase = document.title.replace(/^\(\d+\) /, '');
    // Se continúa desde la última consulta de esta pestaña (así no se pierde nada al cambiar de página)
    let desde = Number(sessionStorage.getItem(CLAVE)) || Number(nodo.dataset.ahora);
    let consultando = false;

    function actualizarContadores(n) {
      document.querySelectorAll('[data-contador="mensajes"]').forEach(b => {
        b.textContent = String(n);
        b.hidden = n === 0;
        if (b.hasAttribute('aria-label')) b.setAttribute('aria-label', n + ' mensajes sin leer');
      });
      document.title = (n > 0 ? '(' + n + ') ' : '') + tituloBase;
    }

    function cerrar(tarjeta) {
      if (!tarjeta.isConnected || tarjeta.classList.contains('saliendo')) return;
      tarjeta.classList.add('saliendo');
      setTimeout(() => tarjeta.remove(), 260);   // también funciona si las animaciones están desactivadas
    }

    function mostrar(aviso) {
      if (typeof aviso.url !== 'string' || !aviso.url.startsWith('/')) return;   // solo rutas internas
      const tarjeta = document.createElement('article');
      tarjeta.className = 'aviso-flotante aviso-flotante-' + (aviso.tipo === 'pista' ? 'pista' : 'mensaje');

      let figura;
      if (aviso.avatar && aviso.avatar.startsWith('/avatar/')) {
        figura = document.createElement('img');
        figura.src = base + aviso.avatar;
        figura.alt = '';
        figura.className = 'avatar';
      } else {
        figura = document.createElement('span');
        figura.className = 'aviso-flotante-icono';
        figura.setAttribute('aria-hidden', 'true');
        figura.textContent = aviso.tipo === 'pista' ? '🔎' : '✉️';
      }

      const cuerpo = document.createElement('div');
      const titulo = document.createElement('strong');
      titulo.textContent = aviso.titulo;
      const texto = document.createElement('p');
      texto.textContent = aviso.texto;
      const ver = document.createElement('a');
      ver.href = base + aviso.url;
      ver.className = 'btn btn-chico btn-primario';
      ver.textContent = aviso.tipo === 'pista' ? 'Ver la pista' : 'Leer mensaje';
      cuerpo.append(titulo, texto, ver);

      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'aviso-flotante-cerrar';
      x.setAttribute('aria-label', 'Cerrar aviso');
      x.textContent = '×';
      x.addEventListener('click', () => cerrar(tarjeta));

      tarjeta.append(figura, cuerpo, x);
      caja.appendChild(tarjeta);
      while (caja.children.length > MAXIMO) caja.firstElementChild.remove();

      // Se va sola, salvo mientras la persona la mira o la tiene enfocada
      let restante = DURACION, inicio = Date.now(), reloj = setTimeout(() => cerrar(tarjeta), restante);
      const pausar = () => { clearTimeout(reloj); restante -= Date.now() - inicio; };
      const seguir = () => { inicio = Date.now(); reloj = setTimeout(() => cerrar(tarjeta), Math.max(restante, 3000)); };
      tarjeta.addEventListener('mouseenter', pausar);
      tarjeta.addEventListener('mouseleave', seguir);
      tarjeta.addEventListener('focusin', pausar);
      tarjeta.addEventListener('focusout', e => { if (!tarjeta.contains(e.relatedTarget)) seguir(); });
    }

    async function consultar() {
      if (consultando || document.hidden) return;
      consultando = true;
      try {
        const r = await fetch(nodo.dataset.url + '?desde=' + encodeURIComponent(desde),
          { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
        // Si la sesión expiró, el servidor redirige al login (HTML): no se hace nada
        if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return;
        const datos = await r.json();
        desde = datos.ahora;
        sessionStorage.setItem(CLAVE, String(desde));
        actualizarContadores(datos.mensajesNoLeidos);
        datos.nuevos.forEach(mostrar);
      } catch (e) {
        // sin conexión: se reintenta en la próxima vuelta
      } finally {
        consultando = false;
      }
    }

    setTimeout(consultar, 1500);
    setInterval(consultar, INTERVALO);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) consultar(); });
  }

  // Menú de celular: panel agrupado que se abre con el botón "Menú"
  function menuMovil() {
    const boton = document.getElementById('menu-boton');
    const panel = document.getElementById('menu-principal');
    if (!boton || !panel) return;

    function abrir(si, devolverFoco) {
      panel.classList.toggle('abierto', si);
      boton.setAttribute('aria-expanded', String(si));
      if (si) {
        const primero = panel.querySelector('a, button');
        if (primero) primero.focus();
      } else if (devolverFoco) {
        boton.focus();
      }
    }
    boton.addEventListener('click', () => abrir(boton.getAttribute('aria-expanded') !== 'true', false));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.classList.contains('abierto')) abrir(false, true);
    });
    document.addEventListener('click', e => {
      if (panel.classList.contains('abierto') && !panel.contains(e.target) && !boton.contains(e.target)) abrir(false, false);
    });
    // Si se agranda la ventana (ej: girar el celular), el panel deja de tener sentido
    window.matchMedia('(min-width: 761px)').addEventListener('change', e => { if (e.matches) abrir(false, false); });
  }

  // Editor de avatar: vista previa en vivo; las miniaturas muestran cómo quedaría cada opción
  function editorAvatar() {
    const form = document.getElementById('avatar-editor');
    if (!form) return;
    const base = form.dataset.base;
    const vista = document.getElementById('avatar-vista');
    const valor = nombre => form.querySelector(`input[name="${nombre}"]:checked`).value.toLowerCase();
    const ruta = (a, c, x) => `${base}${a}-${c}-${x}.svg`;

    function actualizar() {
      const a = valor('animal'), c = valor('color'), x = valor('accesorio');
      vista.src = ruta(a, c, x);
      form.querySelectorAll('img[data-parte="animal"]').forEach(i => { i.src = ruta(i.dataset.valor, c, x); });
      form.querySelectorAll('img[data-parte="accesorio"]').forEach(i => { i.src = ruta(a, c, i.dataset.valor); });
    }
    form.addEventListener('change', actualizar);

    const azar = document.getElementById('avatar-azar');
    azar.classList.remove('oculto');
    azar.addEventListener('click', () => {
      ['animal', 'color', 'accesorio'].forEach(nombre => {
        const opciones = form.querySelectorAll(`input[name="${nombre}"]`);
        opciones[Math.floor(Math.random() * opciones.length)].checked = true;
      });
      actualizar();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const inicio = document.getElementById('mapa-inicio');
    const form = document.getElementById('mapa-form');
    const detalle = document.getElementById('mapa-detalle');
    if (inicio) mapaInicio(inicio);
    if (form) mapaFormulario(form);
    if (detalle) mapaDetalle(detalle);
    campoNombre();
    camposCondicionales();
    asistente();
    fotos();
    galeria();
    panelAccesibilidad();
    compartir();
    confirmaciones();
    editorAvatar();
    menuMovil();
    novedades();
    avisosEnVivo();
  });
})();
