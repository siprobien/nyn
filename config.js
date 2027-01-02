const API = 'https://script.google.com/macros/s/AKfycbw7JIHjhNDPiYYXJ616h4BLVYdlPpWOohBPAFRlUxPK_TtFpP1TEzQZrZLKIyZtYV2R/exec';
// Ajustes que cambia el administrador; se guardan en el teléfono para usarlos sin internet
const AJUSTES = {dias_sesion:15, horas_sin_nip:8, meses_max_menor:47, dif_padre:15, dif_abuelo:45, dif_medio:30};
const aplicarAjustes = a => { for (const k in AJUSTES) if (a && a[k] !== undefined) AJUSTES[k] = Number(a[k]); };
const recordarAjustes = a => { aplicarAjustes(a); localStorage.setItem('ajustes', JSON.stringify(AJUSTES)); };
try { aplicarAjustes(JSON.parse(localStorage.getItem('ajustes'))); } catch(e) {}
const desbloqueado = () => Date.now() - localStorage.getItem('abierto') < AJUSTES.horas_sin_nip * 3600000;
const leerSesion = () => { try { return JSON.parse(localStorage.getItem('sesion')); } catch(e) { return null; } };
const guardarSesion = s => localStorage.setItem('sesion', JSON.stringify(s));
// Sin cabeceras: Apps Script no admite la consulta previa de CORS
async function api(datos) {
  const r = await fetch(API, {method:'POST', body: JSON.stringify(datos), signal: AbortSignal.timeout(30000)});
  return r.json();
}
