const API = 'https://script.google.com/macros/s/AKfycbw7JIHjhNDPiYYXJ616h4BLVYdlPpWOohBPAFRlUxPK_TtFpP1TEzQZrZLKIyZtYV2R/exec';
const leerSesion = () => { try { return JSON.parse(localStorage.getItem('sesion')); } catch(e) { return null; } };
const guardarSesion = s => localStorage.setItem('sesion', JSON.stringify(s));
// Sin cabeceras: Apps Script no admite la consulta previa de CORS
async function api(datos) {
  const r = await fetch(API, {method:'POST', body: JSON.stringify(datos), signal: AbortSignal.timeout(30000)});
  return r.json();
}
