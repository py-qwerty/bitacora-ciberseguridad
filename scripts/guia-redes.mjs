import { readFile, writeFile } from 'node:fs/promises';
import { redes } from '../dist/resumenes.js';

const casos = [
  'Ana autoriza una factura a las 9:17. A las 9:20 aparecen dos cargos. Escuchar la orden sería pasivo. Reenviarla deliberadamente sería activo, aunque cada byte siguiera intacto. Antes de atribuir el incidente, compara los identificadores de las órdenes.',
  'El cortafuegos registra una conexión permitida. Pueden viajar varias solicitudes por ella. Si el cortafuegos solo reenvía los paquetes entre Ana y el banco, revisa FORWARD. Para una petición dirigida al propio cortafuegos revisa INPUT.',
  'La web pública comparte red con contabilidad. Sitúala en la zona desmilitarizada y permite únicamente los flujos necesarios hacia el interior. Un enlace estrictamente unidireccional impediría recibir por esa vía el acuse del banco.',
  'Snort registra dos coincidencias. Comprueba qué cuenta la regla y en qué intervalo. Contrasta los tiempos del sensor con los registros de la aplicación y del banco. Dos alertas pueden pertenecer a la misma operación.',
  'Hay una subida a una web externa. El proxy identifica el destino, la prevención de fugas ayuda a reconocer la factura y la correlación de registros relaciona usuario y hora. La subida estaba autorizada. Quedan dos recibos por comparar.',
  'Ambos recibos tienen firma válida. Comprueba qué campos cubre cada firma y compara los identificadores firmados. Una firma válida acredita la integridad y el origen de esos campos bajo la clave verificada. La contabilidad del banco indica cuántas veces se ejecutó el pago.',
  'Ana perdió la conexión inalámbrica después de pulsar. El intercambio de cuatro mensajes permite confirmar la posesión de material de clave e instalar claves de enlace. La protección inalámbrica termina en el punto de acceso. La respuesta del banco pudo perderse.',
  'Distingue el túnel entre sedes del canal del navegador. En una conexión web habitual, cliente y servidor negocian parámetros, el cliente valida el certificado y el nombre del banco, y ambos derivan claves para proteger los registros. El orden preciso depende de la versión. Una segunda solicitud válida puede viajar por otro canal seguro.',
  'Si Ana trabaja desde casa y conecta su portátil a la empresa, es acceso remoto. Si dos pasarelas unen las oficinas, es una conexión entre sedes. Aunque cambie la dirección de salida, el banco reconoce la cuenta cuando Ana inicia sesión.',
  'Si el servicio de pagos está en la nube, separa el frontal y la base de datos. Asigna al servicio un rol con permisos mínimos. Para reconstruir el incidente, cruza los registros de acceso con las órdenes de negocio y sus identificadores.'
];
const dibujos = {1:['tcp-saludo-y-datos','repeticion-antirrepeticion'],5:['proxy-directo-inverso'],6:['firma-digital-rsa']};
const rich = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
const chapters = [];
const index = [];
for (const [key, ficha] of Object.entries(redes)) {
  const n = Number(key);
  const tema = JSON.parse(await readFile('dist/temas/'+(10+n)+'.json','utf8'));
  const title = n+'. '+rich(tema.title);
  index.push('<a href="#tema'+n+'">'+title+'</a>');
  const items = tema.sections.filter(s=>!s.anexo).flatMap(s=>s.blocks.filter(b=>b.type==='exam').map(b=>'<li>'+rich(b.text)+'</li>'));
  const content = [
    '<h2 id="tema'+n+'">'+title+'</h2>',
    '<aside><b>El pago duplicado · '+rich(ficha.title)+'</b><p>'+casos[n-1]+'</p></aside>',
    ...ficha.keys.map(([term,text])=>'<p><b>'+rich(term)+'</b> · '+rich(text)+'</p>'),
    ...(dibujos[n]||[]).map(name=>'<img src="figuras/redes/'+name+'.svg" alt="'+name.replaceAll('-',' ')+'">'),
    '<h3>Conceptos que debes poder explicar</h3><ul>'+tema.summary.map(t=>'<li>'+rich(t)+'</li>').join('')+'</ul>',
    '<h3>Cómo distinguir las opciones del examen</h3><ol>'+items.join('')+'</ol>',
    '<h3>Comprueba lo aprendido</h3>',
    ...ficha.quiz.map(([q,a,b,i,why])=>'<div class="quiz"><b>'+rich(q)+'</b><p>A. '+rich(a)+' · B. '+rich(b)+'</p><details><summary>Ver solución</summary><p><strong>'+rich([a,b][i])+'</strong>. '+rich(why)+'</p></details></div>')
  ].join('');
  const terms = Object.entries(tema.siglas).filter(([abbr])=>content.split(/[^\p{L}\p{N}-]+/u).includes(abbr));
  chapters.push('<section>'+content+'<h3>Siglas del tema</h3>'+terms.map(([a,d])=>'<div class="term"><b>'+rich(a)+'</b> · '+rich(d)+'</div>').join('')+'<nav><a href="#inicio">↑ Índice</a> · <a href="./#/tema/'+(10+n)+'/estudio">Ampliar tema</a></nav></section>');
}
await writeFile('dist/guia-redes.html',`<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Redes · Resumen de examen</title>
<style>
body{margin:auto;max-width:780px;padding:24px;color:#183541;background:#faf9f4;font:18px/1.53 system-ui;overflow-wrap:anywhere}
h1,h2,h3,b,strong,a,summary{color:#10665e}h1,h2{line-height:1.15;letter-spacing:-.03em}
h1{font-size:clamp(34px,6vw,54px)}h2{margin-top:2em}
button{border:none;background:#105d55;color:white;font:inherit;padding:10px 18px;border-radius:6px}
button,summary{cursor:pointer}header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
article a{display:block;padding:7px 0;border-bottom:1px solid #cad7d2;text-decoration:none}
aside,.quiz{background:#e5efea;padding:16px;border-left:4px solid #157269;margin:18px 0}
aside p,.quiz p{margin:5px 0}li{margin-bottom:.6em}img{display:block;width:100%;margin:1em auto}
.term{font-size:.9em;margin-bottom:5px}nav{margin-top:20px}
@page{size:A4;margin:16mm}
@media print{body{font:10.5pt/1.38 Arial;color:#142b31;background:white;padding:0;max-width:none}
header,nav,summary,.hint{display:none}section{break-before:page}h2{margin-top:0}h2,h3{break-after:avoid}
li,aside,.term,.quiz,img,p{break-inside:avoid}img{max-height:215mm;object-fit:contain}
a{text-decoration:none}aside,.quiz{padding:9px}h1{font-size:30pt}}
</style>
<body id="inicio"><header><a href="./#/asignatura/redes">← Redes</a><button onclick="window.print()">Exportar a PDF</button></header>
<h1>Redes · Resumen de examen</h1>
<p>Diez temas y veinte preguntas resueltas. Sigue el caso ficticio de Ana para distinguir qué prueba aporta cada capa de la red. Encontrarás el desenlace al final.</p>
<p class="hint">Para guardar la guía completa con las soluciones, elige «Guardar como PDF» al imprimir.</p>
<article>${index.join('')}<a href="#final">Resolución del pago duplicado</a></article>
${chapters.join('')}
<aside id="final"><b>¿Por qué hubo dos cargos?</b>
<p>El banco procesó la primera orden. Ana perdió la conexión antes de recibir la confirmación y la aplicación envió una segunda solicitud. El banco aceptó ambas.</p>
<p>Una retransmisión de TCP (Transmission Control Protocol, protocolo de control de transmisión) recupera bytes perdidos y elimina duplicados dentro del mismo flujo. Aquí la aplicación pidió ejecutar la operación dos veces. Una repetición maliciosa exigiría evidencias de que alguien reenvió la orden deliberadamente.</p>
<p>La solución del caso es la idempotencia. La aplicación conserva el mismo identificador al reintentar y el banco registra la operación de forma atómica. Si vuelve a recibir esa misma orden, devuelve el resultado anterior sin cobrar de nuevo.</p></aside>
<nav><a href="#inicio">↑ Índice</a></nav>
<script>
let closedAnswers=[];
addEventListener('beforeprint',()=>{closedAnswers=[...document.querySelectorAll('details:not([open])')];closedAnswers.forEach(el=>el.open=true)});
addEventListener('afterprint',()=>closedAnswers.forEach(el=>el.open=false));
</script></body></html>`);
