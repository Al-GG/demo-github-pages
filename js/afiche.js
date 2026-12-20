'use strict';
document.addEventListener('DOMContentLoaded', () => {
  const boton = document.getElementById('imprimir');
  if (boton) boton.addEventListener('click', () => window.print());
});
