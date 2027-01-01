// Sesión y envío de pendientes
const sesion = leerSesion();
const vigente = () => Boolean(sesion.token) && sesion.expira > Date.now();
let enviando = false;

function icono() {
  const b = $('sesion');
  b.textContent = vigente() ? '🔓' : sesion.token ? '⏳' : '🔒';
  b.setAttribute('aria-label', vigente() ? 'Sesión activa' : 'Sin sesión activa');
}
async function enviar(previo = '') {
  const pendientes = registros.filter(r => r.envio === 'PENDIENTE' && r.id_usuario === sesion.usuario.id);
  if (enviando || !pendientes.length) return;
  if (!vigente()) return aviso(`${previo} INICIA SESIÓN PARA ENVIAR (toca el candado)`.trim());
  if (!navigator.onLine) return;
  enviando = true;
  let bien = 0, revision = 0, error = '';
  for (const r of pendientes) {
    aviso(`${previo} ENVIANDO ${r.folio}…`.trim());
    try {
      const res = await api({accion:'guardarAcuse', token: sesion.token, acuse: r});
      if (res.ok) {
        r.envio = res.estado === 'EN REVISIÓN' ? 'EN REVISIÓN' : 'ENVIADO';
        r.envio === 'ENVIADO' ? bien++ : revision++;
        persistir();
      } else if (res.codigo === 'SESION') {
        sesion.expira = 0; guardarSesion(sesion); error = 'INICIA SESIÓN DE NUEVO'; break;
      } else error = `FOLIO ${r.folio}: ${res.error}`;
    } catch(e) { error = 'NO SE PUDO CONECTAR, SE REINTENTARÁ'; break; }
  }
  enviando = false;
  icono(); pintar();
  aviso([previo, bien && `${bien} ENVIADO(S)`, revision && `${revision} EN REVISIÓN`, error].filter(Boolean).join(' · '));
}
$('sesion').onclick = async () => {
  if (!vigente()) { location.href = 'index.html?login'; return; }
  const dias = Math.ceil((sesion.expira - Date.now()) / 86400000);
  const pendientes = registros.filter(r => r.envio === 'PENDIENTE').length;
  const alerta = (!navigator.onLine || pendientes) ? `\n\nATENCIÓN: ${navigator.onLine ? '' : 'no hay conexión. '}${pendientes} pendientes.` : '';
  if (!await preguntar(`${sesion.usuario.nombre}\nSesión activa, vence en ${dias} días.${alerta}\n\n¿Cerrar sesión?`)) return;
  if (navigator.onLine) api({accion:'salir', token: sesion.token}).catch(() => {});
  setTimeout(() => {
    guardarSesion({...sesion, token:'', expira:0});
    sessionStorage.removeItem('abierto');
    location.replace('index.html');
  }, 500);
};
// Los registros de prueba anteriores no tienen usuario: nunca se envían
registros.forEach(r => { if (!r.id_usuario) r.envio = 'NO SE ENVÍA'; });
persistir();
$('sesion').style.cssText = 'filter:none;opacity:1';
icono(); pintar();
addEventListener('online', () => enviar());
enviar();
