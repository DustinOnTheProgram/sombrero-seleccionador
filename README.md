# KidStore | Quito

Catálogo presencial en español. Sin pedidos ni pagos. La rama local codex/original-sombrero conserva el original en dc01cae. Se reutilizaron Express, dotenv y la ruta POST /api/location. Se retiraron el cuestionario y el envío de coordenadas por correo y consola. Las variables de correo existentes pueden permanecer sin uso.

## Inicio local

Usa Node 24 y ejecuta desde la raíz en PowerShell.

~~~powershell
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd start
~~~

Abre http://localhost:3000/ y http://localhost:3000/admin/. Sin DATABASE_URL se usa PGlite persistente en .local-db para desarrollo con un solo proceso. Con DATABASE_URL se usa pg y se inicializan las tablas automáticamente. Usa una base exclusiva de KidStore. No compartas la base de producción con desarrollo.

El panel usa autenticación HTTP Basic de usuario único admin. Sin ADMIN_HASH el panel devuelve 503. Genera el valor con una contraseña aleatoria larga en PowerShell 7. Usa caracteres ASCII para evitar conversiones de la consola.

~~~powershell
Read-Host 'Clave de administración' -MaskInput | node hash.js
~~~

Copia solo el resultado salt.hash en ADMIN_HASH dentro de .env y reinicia. No publiques ese archivo. Usa HTTPS fuera de localhost. Abre el panel en sesión privada y cierra todas sus ventanas para descartar credenciales. Para rotarlas cambia el hash y reinicia.

## Uso y datos

- El catálogo inicial contiene nueve productos ilustrativos y tres banners. Sustituye las fotos generadas, precios, edades, descripciones y existencias. Configura dirección, horario, WhatsApp internacional sin + y enlaces sociales completos. Desactiva el aviso de demostración solo al terminar. En modo de demostración los campos vacíos muestran García Moreno y Chile, horario de 10 a. m. a 7 p. m. y WhatsApp ficticio +593 012 345 678 sin botón de consulta en los productos. Los datos del panel tienen prioridad. Al entrar se solicita consentimiento antes de activar el permiso del navegador.
- Las novedades son los seis últimos artículos creados. La edad filtra por mínimo recomendado. La oferta debe ser inferior al precio normal. Reasigna productos antes de eliminar categorías. Las modificaciones aparecen al recargar el catálogo. Un conflicto de versión requiere volver a cargar antes de editar.
- Hasta cinco fotos por producto y una por banner. Una nueva selección sustituye el conjunto. Se aceptan JPEG, PNG y WebP de hasta 4 MiB y 16 megapíxeles por archivo. Sharp vuelve a codificar sin metadatos. PostgreSQL guarda las imágenes y elimina las que no se usan tras al menos 24 horas.
- La ubicación opcional requiere aceptación y permiso. Una lectura por solicitud visible, dos decimales antes de transmitir, precisión redondeada con mínimo de 800 m. El navegador reutiliza un UUID por día UTC para deduplicar y recuerda el envío confirmado para no volver a solicitar ubicación mientras se conserven los datos del sitio. Borrar almacenamiento o cambiar navegador permite otra visita. El servidor registra la declaración de consentimiento v1 y la hora. No puede verificar que las coordenadas declaradas sean auténticas.
- En Estadísticas geográficas localiza el código de visita y elimina el registro si se solicita. La consulta excluye visitas con 30 días cumplidos. La limpieza corre al iniciar y cada hora mientras el servicio está activo. Configura copias y retención acordes con la política. Antes de publicar completa la identificación del responsable y el canal de privacidad en public/privacidad.html.

## Organización y pruebas

public contiene la interfaz, admin el panel privado y backend separa configuración, modelo PostgreSQL, validación, controladores, rutas y middleware. El catálogo pequeño usa un documento JSONB con versión y actualización condicional. Para varias réplicas usa un almacén de límites compartido y revisa la configuración del proxy.

~~~powershell
npm.cmd test
$env:UI_TEST='1'
npm.cmd test
Remove-Item Env:UI_TEST
npm.cmd audit
~~~

Las pruebas usan PostgreSQL embebido en memoria. La opción UI_TEST requiere Microsoft Edge instalado. Usa coordenadas simuladas y bloquea las teselas externas.

## Render

Publica los cambios en tu repositorio y crea un Blueprint desde render.yaml. Revisa costes del plan PostgreSQL antes de aceptar. El Blueprint usa el plan gratuito de prueba de PostgreSQL que caduca a los 30 días. Exporta o migra antes de la caducidad. Render genera ADMIN_PASSWORD en Environment y el servidor calcula su hash al iniciar. ADMIN_HASH tiene prioridad si se configura. La conexión interna DATABASE_URL proviene de la base gestionada. Como alternativa configura un servicio Node con npm ci --omit=dev y npm start, NODE_ENV=production, ADMIN_HASH y la cadena segura de Neon con TLS. Para dominio propio define SITE_URL con el origen HTTPS. Sin dominio personalizado se usa RENDER_EXTERNAL_URL.

Comprueba /api/catalog, /admin/, /sitemap.xml, /robots.txt, los enlaces comerciales y las teselas del mapa. Verifica que las ediciones sobreviven a un reinicio. Habilita copias de seguridad. No uses el disco efímero para datos. El plan y las variables deben verificarse en la cuenta de destino.

