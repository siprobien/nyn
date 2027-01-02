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
  icono(); pintar(); actualizarHoy();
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
    localStorage.removeItem('abierto');
    location.replace('index.html');
  }, 500);
};
// Consulta en la hoja
const estadoDe = e => e === 'ACTIVO' ? 'ENVIADO' : e;
async function consultar(filtros) {
  const r = await api({accion:'misAcuses', token: sesion.token, filtros});
  if (!r.ok) throw new Error(r.error);
  return r.acuses.map(a => {
    const gente = r.personas.filter(p => p.id_captura === a.id_captura).map(p => ({
      tipo: p.tipo, parentesco: p.parentesco, qr: p.qr_texto, curp: p.curp, paterno: p.apellido_paterno, materno: p.apellido_materno,
      nombres: p.nombres, sexo: p.sexo, nacimiento: p.fecha_nacimiento, entidad: p.entidad_nacimiento, clave: p.clave_final}));
    const tutor = gente.find(p => p.tipo === 'RESPONSABLE') || {};
    return {id_captura: a.id_captura, folio: a.folio, municipio: a.municipio, envio: estadoDe(a.estado), fecha_captura: a.fecha_captura,
      inicio: a.inicio_formulario, escaneo: a.escaneo_folio, parentesco: tutor.parentesco, tutor, ninos: gente.filter(p => p.tipo === 'MENOR')};
  });
}
async function actualizarHoy() {
  if (!navigator.onLine || !vigente()) return;
  const hoy = dia(new Date());
  try { hoyServidor = await consultar({desde: hoy, hasta: hoy}); } catch(err) { return; }
  // El teléfono aprende si un administrador anuló o dejó en revisión un folio
  hoyServidor.forEach(h => { const l = registros.find(r => r.id_captura === h.id_captura); if (l) l.envio = h.envio; });
  persistir(); pintar();
}
$('fMunicipio').innerHTML = '<option value="">Todos</option>' + [...$('municipio').options].slice(1).map(o => `<option>${o.text}</option>`).join('');
function valoresIniciales() {
  $('fDesde').value = $('fHasta').value = dia(new Date());
  $('hDesde').value = '00:00'; $('hHasta').value = '23:59'; $('fMunicipio').value = '';
}
valoresIniciales();
$('btnFiltro').onclick = () => $('dlgFiltro').showModal();
$('fCerrar').onclick = () => $('dlgFiltro').close();
$('fLimpiar').onclick = () => {
  valoresIniciales(); consulta = filtro = null; $('filtroActivo').textContent = '';
  $('dlgFiltro').close(); pintar(); actualizarHoy();
};
$('fAplicar').onclick = async () => {
  $('dlgFiltro').close();
  if (!navigator.onLine || !vigente()) return aviso('PARA CONSULTAR NECESITAS INTERNET Y SESIÓN ACTIVA');
  const f = {desde: $('fDesde').value, hasta: $('fHasta').value, horaDesde: $('hDesde').value || '00:00', horaHasta: $('hHasta').value || '23:59', municipio: $('fMunicipio').value};
  aviso('CONSULTANDO…');
  try {
    consulta = await consultar(f); filtro = f;
    const corta = d => d.split('-').reverse().join('/');
    $('filtroActivo').textContent = `FILTRO: ${corta(f.desde)} al ${corta(f.hasta)}, ${f.horaDesde} a ${f.horaHasta}, ${f.municipio || 'todos los municipios'}`;
    pintar(); aviso('');
  } catch(err) { aviso('NO SE PUDO CONSULTAR: ' + err.message); }
};
$('btnResumen').onclick = () => {
  const lista = visibles(), validos = lista.filter(r => r.envio !== 'ANULADO');
  const cuenta = e => lista.filter(r => r.envio === e).length;
  const porMunicipio = {};
  validos.forEach(r => { const m = r.municipio.toUpperCase(); porMunicipio[m] = (porMunicipio[m] || 0) + 1; });
  $('textoResumen').textContent = [consulta ? $('filtroActivo').textContent : 'HOY Y PENDIENTES', '',
    `FOLIOS: ${validos.length}`, `MENORES: ${validos.reduce((n, r) => n + ninos(r).length, 0)}`, '',
    `Enviados: ${cuenta('ENVIADO')}`, `Pendientes: ${cuenta('PENDIENTE')}`, `En revisión: ${cuenta('EN REVISIÓN')}`, `Anulados (no cuentan): ${cuenta('ANULADO')}`, '',
    ...Object.entries(porMunicipio).map(([m, n]) => `${m}: ${n}`)].join('\n');
  $('dlgResumen').showModal();
};
$('rCerrar').onclick = () => $('dlgResumen').close();
const propio = [...$('municipio').options].find(o => o.text.toUpperCase() === String(sesion.usuario.municipio).trim().toUpperCase());
if (!$('municipio').value && propio) $('municipio').value = propio.value;
// Del teléfono se quitan las pruebas y lo ya enviado de días anteriores
registros = registros.filter(r => r.envio === 'PENDIENTE' || (r.id_usuario && dia(r.fecha_captura) === dia(new Date())));
// Los registros de prueba anteriores no tienen usuario: nunca se envían
registros.forEach(r => { if (!r.id_usuario) r.envio = 'NO SE ENVÍA'; });
persistir();
$('sesion').style.cssText = 'filter:none;opacity:1';
icono(); pintar();
addEventListener('online', () => enviar().then(actualizarHoy));
enviar();
actualizarHoy();

$('usuario').textContent = sesion.usuario.nombre;
$('admin').hidden = sesion.usuario.rol !== 'ADMIN';
if (navigator.onLine && vigente()) api({accion:'leerAjustes', token: sesion.token}).then(r => r.ok && recordarAjustes(r.ajustes)).catch(() => {});
// Las horas se cuentan desde la última vez que se usó la página
const marcarUso = () => { if (localStorage.getItem('abierto')) localStorage.setItem('abierto', Date.now()); };
marcarUso();
document.addEventListener('click', marcarUso);
