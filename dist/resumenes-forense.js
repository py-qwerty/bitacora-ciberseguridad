// Prioridades de las clases y los tests del campus. Los casos son de práctica.
export const forense = {
  1: {
    source:'Clase del 29/09 · Memoriza los cuatro procesos y las tres preguntas',
    title:'¿Qué ocurrió, cómo ocurrió y quién lo hizo?',
    map:[['eye','Qué','Hecho'],['search','Cómo','Mecanismo'],['user','Quién','Atribución']],
    figures:[['Cuatro procesos','t01-procesos-clave'],['Atribución','t01-atribucion']],
    keys:[
      ['De memoria','**Recolectar → procesar → analizar → presentar**. Reúnes fuentes, extraes datos útiles, interpretas lo ocurrido y lo explicas con pruebas.'],
      ['Ejemplo','Desapareció una carpeta. El registro muestra un borrado remoto desde la cuenta de Ana. Sabes **qué y cómo**. Aún debes averiguar quién usó la cuenta.'],
      ['Incidente','Un error, una inundación o un ataque pueden comprometer el servicio o los datos. Solo el ataque presupone intención.'],
      ['Dos relojes','**RTO** mide cuánto puedes tardar en recuperar el servicio. **RPO** mide cuántos datos puedes perder en tiempo. Si falla a las 12 y recuperas la copia de las 11, pierdes una hora de cambios.'],
      ['Perito','Explica hechos con imparcialidad. Alterar una prueba a propósito implica **dolo**. Descuidarla por falta de precaución apunta a **imprudencia**.']
    ],
    quiz:[
      ['¿Qué fase convierte los datos extraídos en una explicación?','Procesar','Analizar',1,'Procesar prepara los datos. Analizar les da sentido.'],
      ['Una cuenta inició sesión. ¿Basta para identificar a su titular como autor?','No','Sí',0,'Otra persona pudo utilizar sus credenciales.']
    ]
  },
  2: {
    source:'Clase del 29/09 · Distingue las dos listas del test',
    title:'¿Qué se pierde si cortas la corriente?',
    map:[['bolt','Primero','Memoria activa'],['clock','Después','Temporales'],['database','Más estable','Disco']],
    figures:[['Volatilidad','t02-piramide-volatilidad'],['Dato y soporte','t02-evidencia-contenedor']],
    keys:[
      ['Locard','Todo contacto deja rastro. El portátil es el **contenedor**. Un registro de acceso es la **evidencia**. Un rastro aislado puede admitir varias explicaciones.'],
      ['Orden','Recoge antes lo que desaparece antes. Al apagar se pierden procesos y conexiones en memoria RAM. Los archivos guardados suelen permanecer.'],
      ['Cinco de clase','**Admisible** si puede aceptarse. **Auténtica** si es lo que dice ser. **Completa** si aporta contexto suficiente. **Confiable** si el método es fiable. **Creíble** si el juez puede entenderla y creerla.'],
      ['Tres de la norma','Si preguntan por **ISO 27037**, responde **relevancia, confianza y suficiencia**. La volatilidad determina la urgencia de recogida.'],
      ['Ejemplo','Para situar un acceso a las diez, comprueba también si alguien cambió el reloj. Ese registro adicional da contexto a la hora.']
    ],
    quiz:[
      ['El juez no entiende la explicación. ¿Qué rasgo de clase falla?','Credibilidad','Autenticidad',0,'El problema está en cómo se explica el hallazgo.'],
      ['¿Qué recogerías antes de apagar?','Foto guardada','Sesión abierta',1,'El disco conserva la foto. La sesión activa desaparece.']
    ]
  },
  3: {
    source:'Clases del 19/10 y 09/11 · En el caso práctico puntúa explicar todos los pasos',
    title:'Te dan un equipo. ¿Cómo demuestras que preservaste la prueba?',
    map:[['camera','Escena','Acota y fotografía'],['shield-lock','Original','Protege y copia'],['fingerprint','Control','Verifica y registra']],
    figures:[['Escena','t03-escena-acotada'],['Imagen y clon','t03-imagen-clonado']],
    keys:[
      ['Guion del caso','**Acota** equipos y fuentes relacionadas. **Fotografía** estado y conexiones. Inicia la **cadena de custodia** desde la recogida y anota quién recibe qué, cuándo, para qué y cada entrega.'],
      ['Decide antes','¿Apagado? Mantenlo así para adquirir en **frío**. ¿Hay datos volátiles o un volumen cifrado abierto? Justifica la captura **en caliente** y documenta los cambios. Móvil al 5 % → asegura alimentación y aísla la red.'],
      ['Protege','En frío, prueba el **bloqueador de escritura** con otro soporte antes de conectar el original. Adquiere una copia y analiza sobre ella.'],
      ['Verifica','El **hash** es una huella del contenido. En frío compara con el mismo algoritmo **origen antes = copia = origen después**. En caliente el origen cambia. Calcula la huella de la captura.'],
      ['Dos decisiones','**Física** abarca todo el disco, incluidas particiones ocultas. **Lógica** selecciona datos. **Imagen** guarda la copia en un archivo. **Clon** requiere otro disco limpio de igual o mayor capacidad.']
    ],
    quiz:[
      ['Ya verificaste la imagen frente al origen inicial. ¿Qué falta en frío?','Recalcular el origen','Renombrar la copia',0,'La tercera huella comprueba que el original sigue intacto.'],
      ['Recoges el portátil precintado. ¿Qué has hecho?','Adquirir','Recolectar',1,'Adquirir consiste en copiar la información.']
    ]
  },
  4: {
    source:'Clase del 19/10 · Identifica el índice y qué cambia al borrar',
    title:'¿Cómo encuentra el sistema los trozos de un archivo?',
    map:[['list-check','FAT','Cadena'],['file','NTFS','Ficha de archivo'],['link','Ext4','Inodo']],
    figures:[['Índice de Windows','t04-ntfs-mft'],['Inodos','t04-ext4-inodo']],
    keys:[
      ['Del disco al dato','**Partición → volumen → sistema de ficheros → archivos**. La partición divide el espacio. El sistema de ficheros traduce un nombre a ubicaciones. MBR admite cuatro particiones primarias. GPT permite más.'],
      ['FAT','El directorio indica el primer bloque. La tabla enlaza con el siguiente y así hasta el final. FAT2 respalda a FAT1.'],
      ['NTFS','La **$MFT** guarda una ficha por archivo. Si es pequeño, el contenido puede caber dentro. Al borrar se libera la ficha y **$Bitmap** marca como disponibles los bloques que ocupaba.'],
      ['Ext4','El directorio relaciona nombre e **inodo**. El inodo guarda atributos y localiza los bloques. Al quitar el último enlace y cerrar el archivo se pueden liberar sus bloques.'],
      ['Posible pregunta','**Btrfs** usa copia en escritura. Escribe la versión modificada en otro lugar y actualiza las referencias.']
    ],
    quiz:[
      ['¿Dónde buscarías un texto residente de NTFS?','En el mapa de espacio','En su propia ficha',1,'La ficha puede guardar el contenido además de sus atributos.'],
      ['¿Cuántas primarias caben en MBR sin usar una extendida?','Cuatro','Seis',0,'Para seis particiones primarias elige GPT.']
    ]
  },
  5: {
    source:'Clase del 26/10 · Razona qué parte del archivo sobrevive',
    title:'¿Se ha borrado el índice o se han sobrescrito los datos?',
    map:[['folder','Papelera','Aún localizado'],['search','Sin índice','Buscar patrones'],['alert-triangle','Sobrescrito','Quedan fragmentos si el daño es parcial']],
    figures:[['Borrado','t05-borrado-sobrescritura'],['Firma','t05-firma-extension']],
    keys:[
      ['Identificar','La **extensión** forma parte del nombre. La **firma** son bytes característicos del formato. Renombrar una foto como texto deja intactos sus bytes. El texto plano puede carecer de firma fija.'],
      ['Contrastar','También se puede manipular la cabecera. Compara la **huella hash** con una referencia conocida. Contrasta los metadatos, como la fecha, con otras fuentes.'],
      ['Recuperar','Si el índice sigue útil, empieza por él para conservar nombre y fechas. Si se perdió, el **carving** busca patrones en los datos en bruto. Puede recuperar la foto sin su nombre original.'],
      ['Límite','Los bytes sobrescritos se pierden. Una foto parcial aún puede aportar un indicio. En SSD, la limpieza interna puede eliminar datos liberados.'],
      ['Ocultación','En NTFS un **flujo alternativo** puede guardar datos adicionales sin aparecer en el tamaño habitual del archivo.']
    ],
    quiz:[
      ['¿Cambiar solo el nombre cambia la huella del contenido?','Sí','No',1,'Los bytes son los mismos.'],
      ['Sin índice y con los datos intactos, ¿qué intentarías?','Carving','Restaurar de papelera',0,'Busca estructuras reconocibles directamente en los bytes.']
    ]
  },
  6: {
    source:'Clases del 05/11 y 17/11 · Practica escribir el esquema completo en orden',
    title:'¿Puedes escribir los seis pasos y luego los cuatro?',
    map:[['stack-2','Preanálisis','6 pasos'],['search','Análisis','4 pasos'],['target','Objetivo','Responder al encargo']],
    figures:[['Esquema completo','t06-esquema'],['Cifrado','t06-cifrado-paralelo']],
    keys:[
      ['Preanálisis','**1** Recuperar archivos eliminados → **2** buscar archivos y volúmenes cifrados → **3** descomprimir y extraer archivos embebidos → **4** buscar máquinas virtuales → **5** calcular hashes → **6** verificar firmas.'],
      ['Análisis','**1** Buscar palabras clave y archivos de interés → **2** analizar el sistema operativo → **3** analizar las comunicaciones → **4** analizar los archivos relevantes. El esquema termina aquí.'],
      ['Por qué ese orden','Primero recupera desde el sistema de ficheros y luego en bruto. Extrae las imágenes de los documentos y localiza los discos virtuales antes de filtrar. Repite el esquema para cada máquina virtual desde el paso 1.'],
      ['Dos filtros','El **hash** compara contenido con archivos conocidos. La **firma** contrasta formato y extensión. Una foto bien identificada todavía puede ser clave para el caso.'],
      ['Límites','Si algo sigue cifrado, documenta qué quedó sin examinar. Si el encargo excluye leer correos, deja constancia de su existencia sin abrirlos.']
    ],
    quiz:[
      ['Encuentras un disco virtual. ¿Dónde empiezas dentro de él?','Recuperar borrados','Verificar firmas',0,'Trata cada máquina virtual como un equipo independiente y vuelve al primer paso.'],
      ['¿Qué va justo después del sistema operativo?','Archivos relevantes','Comunicaciones',1,'Los archivos relevantes cierran la segunda fase.']
    ]
  },
  7: {
    source:'Clases del 24/11 y 02/12 · Justifica qué demuestra cada rastro',
    title:'¿Conectar una memoria demuestra que se copió un archivo?',
    map:[['plug','Conexión','Dispositivo'],['fingerprint','Contenido','Huella'],['clock','Secuencia','Cronología']],
    figures:[['Memoria externa','t07-ej-usb'],['Cronología','t07-linea-temporal']],
    keys:[
      ['En caliente','Empieza por la **hora del sistema** y su zona horaria. Anota sesiones, archivos abiertos, conexiones y procesos. En Windows, **query user** muestra sesiones, **netstat** conexiones y **tasklist** procesos.'],
      ['Windows','El **Registro** conserva configuración y rastros de dispositivos. Los **eventos** cuentan qué pasó. En Seguridad, 4624 indica acceso correcto, 4625 fallo, 4634 cierre y 4616 cambio de hora.'],
      ['Caso de copia','El Registro muestra un USB conectado. El nombre coincide en ambos soportes. Compara los **hashes** para confirmar el contenido y cruza fechas y actividad para inferir dirección y autor.'],
      ['Linux','En **/etc/passwd**, una x remite a /etc/shadow. Busca registros en **/var/log** y procesos activos en **/proc**. En cron, «10 * * * *» significa cada hora en el minuto diez.'],
      ['macOS','Busca registros en /var/log, /Library/Logs y ~/Library/Logs. El último corresponde al usuario. Aquí falta el /proc de Linux.']
    ],
    quiz:[
      ['Dos huellas idénticas. ¿Sabes cuál fue el origen?','No','Sí',0,'La igualdad de contenido no indica dirección.'],
      ['¿Qué evento investigarías si las horas no cuadran?','4625','4616',1,'El 4616 registra un cambio del reloj.']
    ]
  },
  8: {
    source:'Clases del 11/12 y 15/12 · Adquisición y práctica de audio',
    title:'¿Qué puedes extraer y qué puedes leer realmente?',
    map:[['id','SIM','Identidad'],['device-floppy','Tarjeta','Archivos'],['device-mobile','Terminal','Aplicaciones']],
    figures:[['Vías de adquisición','t08-vias-escalera'],['Tarjeta SIM','t08-sim-ficheros']],
    keys:[
      ['Preserva','En un móvil encendido, mantén la alimentación, aísla las comunicaciones y registra cada cambio. Si recibes una copia ya hecha, **recalcula su hash** y compáralo con el entregado antes de analizar.'],
      ['Orden del tema','**SIM → tarjeta de memoria si existe → terminal**. El ICCID identifica la tarjeta, el IMSI identifica la suscripción y el IMEI el equipo. Las fotos se buscan en el almacenamiento.'],
      ['Extracción','Con el código, considera una copia del fabricante. En Android, **Custom Recovery** es un entorno de recuperación alternativo. Obtener un volcado cifrado deja pendiente descifrarlo.'],
      ['Dónde mirar','En Android busca datos de usuario en **userdata**. En copias de iPhone, los archivos **plist** son listas de propiedades con claves y valores. Pueden estar en formato binario.'],
      ['Práctica de audio','Los fragmentos **.frm** del caso eran listas de propiedades. Para rastrear grabaciones antiguas se consultó **Manifest.plist**. Un nombre en los metadatos orienta la investigación.']
    ],
    quiz:[
      ['¿Qué identifica el ICCID?','El teléfono','La tarjeta',1,'El equipo se identifica por el IMEI.'],
      ['¿Un volcado completo garantiza fotos legibles?','No','Sí',0,'Los datos pueden seguir cifrados.']
    ]
  },
  9: {
    source:'Temario y test del campus · Sin indicación específica de examen localizada',
    title:'¿Cómo frenas el daño sin perder las pruebas?',
    map:[['shield','Preparar','Conocer activos'],['network','Contener','Limitar el daño'],['bug','Erradicar','Quitar la causa']],
    figures:[['Seis fases','t09-ej-fases'],['Decisiones','t09-matriz-estado-accion']],
    keys:[
      ['Orden del tema','**Preparación → toma de posición → contención → erradicación → mejora → documentación**. Durante la toma de posición averigua qué pasa y qué está afectado. Registra decisiones desde el inicio.'],
      ['Ejemplo','Aislar un portátil infectado **contiene** la propagación. Eliminar el programa malicioso y cerrar su vía de entrada **erradica** la causa. Preserva evidencias antes de limpiar cuando sea viable.'],
      ['Priorizar','El **triaje** decide qué investigar primero según impacto y urgencia. La respuesta puede ser inmediata, retardada o combinada. Recuperación e investigación pueden avanzar en paralelo.'],
      ['Antes del incidente','El **inventario** localiza activos y dependencias. La **segmentación** limita la propagación. Diseñar pensando en la investigación implica prever registros y conservación desde el principio.'],
      ['Coordinación','El informe de situación resume hechos, alcance y acciones. Coordina los límites con el área legal. En la nube revisa dónde están los datos y qué controla el proveedor.']
    ],
    quiz:[
      ['Desconectas un equipo infectado de la red. ¿Qué fase es?','Erradicación','Contención',1,'El programa puede seguir dentro del equipo.'],
      ['¿Qué combina el plan de contingencia del tema?','Táctica y estrategia','Solo medidas urgentes',0,'Incluye acciones inmediatas y mejoras duraderas.']
    ]
  },
  10: {
    source:'Temario y test del campus · Sin indicación específica de examen localizada',
    title:'¿Podría otro perito comprobar tu conclusión?',
    map:[['target','Objeto','Qué me piden'],['microscope','Análisis','Cómo lo compruebo'],['file-text','Conclusión','Qué puedo afirmar']],
    figures:[['Pregunta y respuesta','t10-preguntas-conclusiones'],['Reproducibilidad','t10-analisis-reproducible']],
    keys:[
      ['Estructura del tema','La **UNE 197010** propone una guía voluntaria. Recuerda identificación, imparcialidad, juramento o promesa, índice, cuerpo, conclusiones, firma y anexos.'],
      ['Dos declaraciones','**Imparcialidad** aborda posibles conflictos, como parentesco o interés. Vivir cerca no figura entre las tachas estudiadas. **Juramento** implica objetividad y valorar lo favorable y lo desfavorable.'],
      ['Cuerpo','Define el **objeto del encargo** con preguntas concretas. Expón antecedentes, fuentes, herramientas, versiones, pasos y resultados para poder repetir el análisis.'],
      ['Conclusiones','Responde en el mismo orden y explica los límites. Ejemplo → «El registro acredita el acceso de la cuenta a las diez. Con estos datos no puedo identificar a la persona».'],
      ['Presentación','Título, código único y numeración en cada página. Se firma el informe. Usa diagramas si aclaran el caso y reserva los anexos para material útil, como un glosario.']
    ],
    quiz:[
      ['¿Dónde se precisa qué debe resolver la pericia?','Objeto del encargo','Anexos',0,'El objeto delimita las preguntas desde el inicio.'],
      ['¿Qué exige el esquema estudiado en cada página?','Firma individual','Identificación',1,'El código vincula cada hoja con el informe firmado.']
    ]
  }
};
