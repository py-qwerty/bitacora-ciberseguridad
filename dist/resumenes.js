// Cada ficha se vincula al número dentro de su asignatura. Los dibujos y las siglas
// pertenecen al tema digital, las preguntas rápidas no escriben en el historial.
import { forense } from './resumenes-forense.js?v=2';

export const redes = {
  1: {
    title:'¿Qué propiedad se ha perdido?',
    map:[['eye','Lo espían','Confidencialidad'],['fingerprint','Lo alteran','Integridad'],['clock','No llega','Disponibilidad']],
    figures:[['Ataques y defensas','t01-x800-pilares'],['Encapsulado','t01c-encapsulado-pdu']],
    keys:[
      ['Riesgo','Una **vulnerabilidad** es un fallo. Una **amenaza** podría aprovecharlo. El **ataque** es la acción concreta.'],
      ['Pasivo o activo','Escuchar y analizar horarios es **pasivo**. Suplantar, repetir, modificar o interrumpir es **activo**, incluso si los datos se repiten intactos.'],
      ['Identidad','**Autenticar** comprueba quién eres. Después, el **control de acceso** decide qué puedes hacer. El **no repudio** aporta pruebas del envío o de la recepción.'],
      ['Servicio y mecanismo','El servicio es el objetivo. La **firma digital** puede acreditar origen e integridad. El **cifrado** oculta contenido y el **relleno** disimula patrones de tráfico.'],
      ['Capas','Datos → segmento TCP o datagrama UDP → paquete IP → trama Ethernet. El **puerto** identifica el servicio, la **IP** permite enrutar y la **MAC** identifica la interfaz en el enlace.']
    ],
    quiz:[
      ['Se captura una orden de pago y se reenvía intacta. ¿Qué ataque es?','Pasivo','Activo',1,'La repetición introduce tráfico y puede duplicar el pago.'],
      ['Los mensajes ya van cifrados. ¿Qué disimula cuándo hay actividad?','Relleno','Firma',0,'Añadir tráfico de cobertura dificulta reconocer patrones.']
    ]
  },
  2: {
    title:'¿Dónde se filtra el paquete?',
    map:[['door-enter','INPUT','Va al cortafuegos'],['arrows-exchange','FORWARD','Lo atraviesa'],['door-exit','OUTPUT','Nace en él']],
    figures:[['Recorrido','t02-cadenas-iptables'],['Estados','t02c-estados-conexion']],
    keys:[
      ['Profundidad','El filtro básico lee **cabeceras**. El filtro con estado recuerda **conexiones**. La pasarela de aplicación interpreta **contenido** y consume más recursos. Un NGFW integra varias defensas.'],
      ['Política','**Restrictiva** deniega por defecto. **Permisiva** acepta por defecto. La política se aplica al llegar al final de la cadena base sin decisión.'],
      ['Orden','En iptables, la primera decisión terminal manda. **ACCEPT** permite, **DROP** descarta en silencio y **REJECT** devuelve un aviso. Registrar por sí solo no detiene la evaluación.'],
      ['Tablas','**filter** decide el paso. **nat** traduce direcciones. PREROUTING actúa antes de elegir ruta y POSTROUTING después.'],
      ['Estado','**NEW** inicia una conexión. **ESTABLISHED** pertenece a una con tráfico en ambos sentidos. **RELATED** abre otra vinculada, como el canal de datos de FTP.']
    ],
    quiz:[
      ['Un paquete cruza el cortafuegos rumbo a otro servidor. ¿Qué cadena lo filtra?','INPUT','FORWARD',1,'El destino final es otro equipo. INPUT corresponde al propio cortafuegos.'],
      ['¿Qué percibe el emisor si la regla aplica DROP?','Silencio','Rechazo explícito',0,'REJECT sí comunica el rechazo.']
    ]
  },
  3: {
    title:'¿Dónde colocar cada servicio?',
    map:[['world','Internet','Zona externa'],['server','DMZ','Servicios expuestos'],['database','Intranet','Datos internos']],
    figures:[['Flujos permitidos','t03-zonas-flujos'],['7 arquitecturas','t03-app1-app7']],
    keys:[
      ['Separación','Publica la web en la **DMZ** y limita su acceso a la base de datos interna. Un **bastión** es un equipo especialmente reforzado por su exposición.'],
      ['Gestión','La zona de gestión es **transversal**. Permite administrar varias zonas con accesos restringidos. Filtra también la salida para detectar fugas.'],
      ['APP 1 a 4','La **1** usa cortafuegos, la **2** proxy, la **3** añade el proxy en el interior y la **4** lo coloca en la DMZ. En la 4, el proxy divide la comunicación en dos tramos.'],
      ['APP 5 a 7','La **5** sitúa el proxy en una DMZ entre dos cortafuegos. La **6** lo intercala en serie. La **7** usa pasarela segura o diodo. El ENS no impone un único diseño.'],
      ['Dirección','El **diodo** obliga físicamente a transmitir en un sentido. Una pasarela segura puede controlar intercambios en ambos sentidos entre redes con políticas distintas.']
    ],
    quiz:[
      ['¿Qué zona permite administrar equipos de todas las demás?','Gestión','DMZ',0,'La gestión cruza las zonas. La DMZ aísla los servicios expuestos.'],
      ['¿Un diodo permite que vuelva una confirmación por el mismo enlace?','Sí','No',1,'La confirmación tendría que recorrer el enlace en sentido inverso.']
    ]
  },
  4: {
    title:'¿Quién observa y quién interviene?',
    map:[['radar','IDS','Detecta y avisa'],['shield-x','IPS','Puede bloquear'],['ghost','Honeypot','Atrae y registra']],
    figures:[['Escucha o bloqueo','t04-ids-ips-despliegue'],['Detección','t04-firmas-anomalias']],
    keys:[
      ['Ubicación','Un **HIDS** observa procesos, archivos y registros de un equipo. Un **NIDS** examina tráfico de red. En línea, un IPS puede cortar el paso.'],
      ['Método','Las **firmas** reconocen patrones conocidos. Las **anomalías** detectan desviaciones incluso nuevas, con riesgo de falsas alarmas.'],
      ['Errores','**Falso positivo** equivale a alertar ante algo legítimo. **Falso negativo** significa pasar por alto una intrusión real.'],
      ['Trampas','Baja interacción simula servicios. Alta interacción usa sistemas reales y exige aislamiento. Una **honeynet** reúne señuelos. Una **padded cell** recibe al intruso desviado tras detectarlo.'],
      ['Snort','Decodifica → preprocesa → compara reglas → registra o avisa. **offset** cuenta desde el inicio del búfer y **distance** desde el final de la coincidencia anterior.']
    ],
    quiz:[
      ['El detector marca una copia de seguridad legítima como intrusión. ¿Qué es?','Falso negativo','Falso positivo',1,'La alerta existe, pero el ataque no.'],
      ['¿Quién recibe al intruso que un detector redirige para observarlo?','Padded cell','Filtro de paquetes',0,'La celda lo aísla en un entorno controlado.']
    ]
  },
  5: {
    title:'¿Qué herramienta necesitas?',
    map:[['file-text','DLP','Evita fugas'],['arrows-exchange','Proxy','Intermedia'],['logs','SIEM','Une eventos']],
    figures:[['Herramientas','t05-mapa-herramientas'],['Correlación','t05-siem-correlacion']],
    keys:[
      ['Datos','DLP protege datos **en reposo**, **en uso** y **en tránsito**. Para inspeccionar contenido cifrado necesita verlo en claro en un extremo o en un punto autorizado.'],
      ['Detección','**DCM** busca patrones como un formato de cuenta. **EDM** compara valores exactos registrados. **IDM** busca similitud con la huella de un documento.'],
      ['Proxy','El **directo** representa al cliente que sale. El **inverso** recibe peticiones para los servidores y puede repartir carga. Un proxy transparente no requiere configurarlo en el cliente.'],
      ['Squid','**http_port** fija la escucha. Una **ACL** define una condición y **http_access** permite o deniega en orden. La primera coincidencia decide. **SARG** genera informes de sus registros.'],
      ['Correlación','El SIEM recoge y normaliza registros. Relacionar una descarga con una posterior salida del mismo fichero permite detectar un incidente que cada registro aislado no explica.']
    ],
    quiz:[
      ['¿Qué técnica reconoce una versión parcialmente modificada de un contrato?','IDM','EDM',0,'La huella documental permite comparar por similitud.'],
      ['¿Qué proxy reparte las visitas entre varios servidores web?','Directo','Inverso',1,'Los servidores quedan detrás del intermediario que recibe las visitas.']
    ]
  },
  6: {
    title:'¿De quién es la clave?',
    map:[['lock','Cifrar para Bea','Pública de Bea'],['writing-sign','Firma Ana','Privada de Ana'],['shield-check','Verificar a Ana','Pública de Ana']],
    figures:[['Rondas de AES','t06-aes-rondas'],['Huella digital','t06-hash-huella']],
    keys:[
      ['Cifrado híbrido','La **simétrica** usa una clave compartida y cifra grandes volúmenes. La **asimétrica** usa un par pública y privada. Se combinan para establecer una clave de sesión y cifrar los datos con ella.'],
      ['AES','Siempre procesa bloques de **128 bits**. Claves de **128 / 192 / 256 bits** corresponden a **10 / 12 / 14 rondas**. La última omite MixColumns. El modo ECB deja ver patrones repetidos.'],
      ['Hash','Produce una huella de longitud fija. Un solo cambio altera el resultado. Una firma vincula la huella al firmante. En los ejemplos históricos, **MD5** da 128 bits en 64 pasos por bloque y **SHA-1** da 160 bits.'],
      ['RSA','El cifrado de libro es **mᵉ mod n**. Con m = 3, e = 5 y n = 35, el resto de dividir 243 entre 35 es **33**. La dificultad de factorizar el módulo es clave para su seguridad.'],
      ['Diffie-Hellman','Ambos calculan el mismo secreto sin enviarlo. Por sí solo **no autentica** a los participantes. Un certificado vincula identidad y clave pública mediante una autoridad de confianza.']
    ],
    quiz:[
      ['Una clave AES tiene 256 bits. ¿Cuánto mide cada bloque?','256 bits','128 bits',1,'Cambian la longitud de clave y las rondas, pero el bloque sigue midiendo 128 bits.'],
      ['Ana firma un contrato. ¿Qué clave usa Bea para verificarlo?','Pública de Ana','Privada de Bea',0,'La clave de verificación corresponde a quien firmó.']
    ]
  },
  7: {
    title:'¿Qué cambia en cada generación wifi?',
    map:[['key-off','WEP','RC4 y vector corto'],['wifi','WPA','TKIP y RC4'],['lock','WPA2','AES con CCMP'],['shield-check','WPA3','SAE en Personal']],
    figures:[['Acceso empresarial','t07-8021x'],['Cifrado e integridad','t07-ccmp']],
    keys:[
      ['WEP y WPA','En WEP, el vector de **24 bits** se repite y la comprobación CRC-32 es débil. WPA conserva RC4, mezcla claves por paquete con TKIP y añade Michael para integridad.'],
      ['WPA2','**CCMP** usa AES para confidencialidad e integridad. El intercambio de cuatro mensajes deriva e instala claves de sesión. WPS es un mecanismo aparte de incorporación.'],
      ['Quién entra','**Personal** emplea contraseña compartida. **Enterprise** usa 802.1X. El cliente solicita acceso, el punto de acceso lo controla y un servidor RADIUS suele verificar la identidad. El cliente debe validar el certificado del servidor.'],
      ['WPA3','En Personal, **SAE** acuerda claves y dificulta probar contraseñas fuera de línea. Las **PMF** protegen tramas de gestión como la desautenticación. Distingue Personal de 128 bits del perfil Enterprise de 192 bits.'],
      ['Sin contraseña','**OWE** cifra el enlace en una red abierta, pero no autentica el punto de acceso. **Easy Connect** facilita incorporar dispositivos mediante un código QR.']
    ],
    quiz:[
      ['¿Qué protege frente a tramas falsas de desautenticación?','PMF','SAE',0,'SAE interviene en la autenticación por contraseña. PMF protege tramas de gestión.'],
      ['¿Quién valida normalmente las credenciales de empresa?','El repetidor','Servidor RADIUS',1,'El punto de acceso controla el paso y delega la comprobación.']
    ]
  },
  8: {
    title:'¿Qué parte del paquete queda protegida?',
    map:[['fingerprint','AH','Autentica'],['lock','ESP','Puede cifrar'],['key','IKE','Negocia claves']],
    figures:[['Cobertura','t08-ah-esp-cobertura'],['Transporte y túnel','t08-modos']],
    keys:[
      ['IPsec','Opera en la capa de red. Cada **SA** es unidireccional. Para ida y vuelta hacen falta dos. Los números de secuencia permiten detectar repeticiones.'],
      ['AH frente a ESP','**AH** autentica la carga y campos inmutables de la cabecera IP sin ocultarlos. NAT cambia direcciones y rompe esa verificación. **ESP** puede cifrar y autenticar la carga, dejando visible la cabecera exterior.'],
      ['Modos','En **transporte** se conserva la cabecera IP original. En **túnel** se encapsula el paquete original entero bajo otra cabecera. Solo habrá confidencialidad si se usa cifrado.'],
      ['Negociación','En **IKEv1**, la fase 1 establece el canal seguro. La fase 2 negocia las asociaciones IPsec dentro de ese canal cifrado. En **IKEv2**, IKE_AUTH autentica a las partes y normalmente crea la primera asociación hija.'],
      ['SSL y TLS','En el ejemplo histórico de SSL con RSA, el **cliente** genera el secreto premaestro. Change Cipher Spec activa los parámetros negociados. Hoy se estudia TLS sobre TCP y **DTLS** para datagramas sobre UDP.']
    ],
    quiz:[
      ['Un túnel usa solo AH. ¿Queda oculta la dirección IP interna?','Sí','No',1,'Encapsular añade una cabecera. AH aporta autenticación, sin cifrar el interior.'],
      ['En IKEv1, ¿cuándo se negocian las asociaciones para los datos IPsec?','Fase 2','Fase 1',0,'La primera fase prepara el canal que protege la segunda.']
    ]
  },
  9: {
    title:'¿Qué conecta el túnel?',
    map:[['building','Dos redes','Sitio a sitio'],['device-laptop','Usuario y red','Acceso remoto'],['link','Dos equipos','Extremo a extremo']],
    figures:[['Capas de la VPN','t09-vpn-capas'],['Circuito Tor','t09-tor']],
    keys:[
      ['Alcance','Una **VPN** protege el tramo entre los extremos del túnel. En túnel **dividido** solo viajan por él los destinos seleccionados. El resto sale directamente.'],
      ['Protocolos','**L2TP** combina ideas de PPTP y L2F y suele apoyarse en IPsec para cifrar. IPsec opera en red, TLS protege conexiones y SSH puede tunelizar servicios concretos en aplicación.'],
      ['Tor','El cliente consulta información de directorio y acuerda una clave simétrica con cada repetidor. **Entrada → intermedio → salida**. Cada nodo retira una capa. La salida hacia una web necesita HTTPS para mantener cifrado el contenido hasta el destino.'],
      ['Identidad','Ocultar la IP de origen no borra lo que revelas. Al entrar en tu cuenta, el servicio puede reconocerte aunque uses Tor.'],
      ['Otras redes','**I2P** usa una tabla distribuida para localizar información y túneles separados de ida y vuelta. **Freenet** busca contenido por clave entre nodos que almacenan datos distribuidos.']
    ],
    quiz:[
      ['¿Qué arquitectura une tres oficinas mediante sus pasarelas?','Sitio a sitio','Acceso remoto',0,'Las pasarelas conectan redes completas.'],
      ['¿Qué retira cada repetidor de Tor?','Todas las capas','Solo su capa',1,'Cada repetidor conoce la clave acordada para su propio tramo.']
    ]
  },
  10: {
    title:'¿Cómo se decide un permiso en la nube?',
    map:[['user-check','Identidad','¿Quién pide acceso?'],['settings','Action','¿Qué operación?'],['database','Resource','¿Sobre qué?'],['scale','Effect','¿Permitir o denegar?']],
    figures:[['Permisos','t10-iam-flujo'],['Subredes','t10-red-virtual']],
    keys:[
      ['IAM en AWS','**Autenticar** comprueba la identidad. **Autorizar** evalúa permisos. En ausencia de permiso se deniega. Un **Deny explícito** prevalece sobre un Allow aplicable.'],
      ['Directivas','Se escriben en **JSON**. Effect puede ser Allow o Deny. Action indica la operación y Resource identifica el recurso, normalmente con su **ARN**. El comodín * amplía el alcance.'],
      ['Identidades','Un **grupo** reúne usuarios. Un **rol** se asume temporalmente, incluso desde otra cuenta si existe confianza y permiso. Para firmar peticiones a la API se usan identificador de clave y secreto. Las credenciales temporales añaden un token.'],
      ['Red virtual','El rango IP se divide en **subredes**. Las rutas indican por dónde ir y las reglas de seguridad qué tráfico pasa. Una web pública puede acceder a una base privada sin exponerla a Internet.'],
      ['SECaaS','Se contrata una **función de seguridad** desde la nube, por ejemplo el filtrado de correo. El proveedor puede escalar y actualizar ese servicio.']
    ],
    quiz:[
      ['Coinciden un Allow y un Deny explícito para la misma acción. ¿Qué gana?','Allow','Deny',1,'El rechazo explícito prevalece aunque otra política conceda acceso.'],
      ['¿Qué identifica el recurso al que se aplica la acción?','ARN','Effect',0,'El ARN nombra el recurso. Effect expresa la decisión.']
    ]
  }
};

const fichas = { redes, forense };
export function tieneResumen(topic) {
  return !!fichas[topic?.course]?.[topic?.number];
}

export function resumenHTML(t, id, {rich, esc, ICONS}) {
  const course = t.course;
  const r = fichas[course][t.number];
  const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key]}</svg>`;
  const blocks = t.sections.flatMap(section => section.blocks);
  const pictures = r.figures.map(([label, file], i) => {
    const fig = blocks.find(b => b.src === 'figuras/'+course+'/'+file+'.svg');
    return `<figure ${i?'hidden':''}><div class="fig-body" tabindex="0" role="region" aria-label="${esc(label)}"><img src="${esc(fig.src)}" data-inline-svg alt="${esc(fig.alt)}"></div><figcaption>${rich(fig.title)}</figcaption></figure>`;
  }).join('');
  return `<article class="repaso">
    <a class="back-link" href="#/asignatura/${course}">← Temas de ${course==="forense"?"Forense":"Redes"}</a>
    <p class="rp-label">Resumen gráfico · Tema ${t.number}</p>
    <h1>${rich(t.title)}</h1>
    ${r.source ? `<p>${esc(r.source)}</p>` : ""}
    <section class="rp-banner">
      <h2>${esc(r.title)}</h2>
      <div class="rp-map">${r.map.map(([key,name,hint])=>`<div>${icon(key)}<div><b>${rich(name)}</b><span>${rich(hint)}</span></div></div>`).join('')}</div>
    </section>
    <div class="rp-grid">
      <section class="rp-atlas">
        <div class="rp-choices">${r.figures.map(([label],i)=>`<button type="button" data-map="${i}" aria-pressed="${!i}">${esc(label)}</button>`).join('')}</div>
        ${pictures}
        <button type="button" class="rp-zoom" aria-pressed="false">Ampliar esquema</button>
      </section>
      <section class="rp-keys"><h2>${r.source ? "Claves de examen" : "Claves para el test"}</h2>
        <dl>${r.keys.map(([term,text])=>`<div><dt>${rich(term)}</dt><dd>${rich(text)}</dd></div>`).join('')}</dl>
      </section>
    </div>
    <details class="rp-gloss"><summary>Siglas de este resumen</summary><dl></dl></details>
    <section class="rp-check"><h2>Comprueba lo que recuerdas</h2>
      <div>${r.quiz.map(([q,a,b,correct,why],i)=>`<section class="rp-case" data-answer="${correct}">
        <h3>${i+1}. ${rich(q)}</h3>
        <div class="rp-choices">${[a,b].map((s,j)=>`<button type="button" data-pick="${j}" aria-pressed="false">${esc(s)}</button>`).join('')}</div>
        <div aria-live="polite"><p hidden><strong></strong> ${rich(why)}</p></div>
      </section>`).join('')}</div>
    </section>
    <div class="rp-links"><a class="btn secondary" href="#/tema/${id}/estudio">Leer tema completo</a><a class="btn" href="#/tema/${id}">Ir a los tests →</a></div>
  </article>`;
}

export function conectarResumen(root) {
  const glossary = root.querySelector('.rp-gloss dl');
  const terms = new Map([...root.querySelectorAll('abbr.sg')].map(el=>[el.dataset.sg,el.dataset.tip]));
  for (const [name,text] of [...terms].sort(([a],[b])=>a.localeCompare(b,'es'))) {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=name;
    dd.textContent=text;
    glossary.append(dt,dd);
  }
  glossary.parentElement.hidden = terms.size === 0;
  const atlas = root.querySelector('.rp-atlas');
  const zoom = atlas.querySelector('.rp-zoom');
  root.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn === zoom) {
      const large = atlas.classList.toggle('rp-large');
      zoom.setAttribute('aria-pressed',String(large));
      zoom.textContent = large ? 'Reducir esquema' : 'Ampliar esquema';
      atlas.scrollIntoView({block:'start'});
      return;
    }
    btn.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    if (btn.hasAttribute('data-map')) {
      atlas.querySelectorAll('figure').forEach((el,i)=>el.hidden=i!==Number(btn.dataset.map));
      return;
    }
    const card = btn.closest('.rp-case');
    const ok = btn.dataset.pick === card.dataset.answer;
    const feedback = card.querySelector('p');
    card.dataset.ok = String(ok);
    const answer = card.querySelectorAll('button')[Number(card.dataset.answer)].textContent;
    feedback.querySelector('strong').textContent = ok ? '¡Correcto!' : 'La respuesta es «'+answer+'».';
    feedback.hidden = false;
  });
}
