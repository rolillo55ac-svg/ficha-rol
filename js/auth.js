var MAX_LOGIN_ATTEMPTS = 5;
var LOCKOUT_DURATION_MS = 15 * 60 * 1000;

function getAuthAttempts(){
  try{
    return JSON.parse(localStorage.getItem("krysalis_auth_attempts") || '{"count":0,"lockoutUntil":0}');
  }catch(e){ return {count:0, lockoutUntil:0}; }
}

function recordFailedLoginAttempt(){
  var att = getAuthAttempts();
  att.count = (att.count || 0) + 1;
  att.lastAttempt = Date.now();
  if(att.count >= MAX_LOGIN_ATTEMPTS){
    att.lockoutUntil = Date.now() + LOCKOUT_DURATION_MS;
  }
  localStorage.setItem("krysalis_auth_attempts", JSON.stringify(att));
  return att;
}

function clearAuthAttempts(){
  localStorage.removeItem("krysalis_auth_attempts");
}


// Cuentas por nombre de usuario: "martu" entra por dentro como martu@jugadores.krysalis.invalid (dominio que
// no puede existir). Con @ es un correo de siempre. Igual que USUARIO_DOMINIO en la función admin-usuarios.
var USUARIO_DOMINIO = "jugadores.krysalis.invalid";
function usuarioAEmail(txt){
  txt = (txt || "").trim();
  if(!txt || txt.indexOf("@") !== -1) return txt;
  return txt.toLowerCase() + "@" + USUARIO_DOMINIO;
}
// Lo que se enseña de una cuenta: el usuario si es de las nuevas, el correo si no
function nombreDeCuenta(email){
  email = email || "";
  var suf = "@" + USUARIO_DOMINIO;
  return email.slice(-suf.length).toLowerCase() === suf ? email.slice(0, -suf.length) : email;
}

// Usuario cuyo rol se leyó de profiles (evita usar el rol de otra cuenta que entró antes en este navegador)
var currentRoleUserId = null;

function isGM(){
  // En modo local/offline sin usuario logueado en Supabase, quien usa la app tiene control de máster por defecto
  if(!currentUser) return true;
  // Con sesión: solo vale el rol leído de profiles para ESTE usuario al iniciar sesión
  if(currentRoleUserId !== currentUser.id) return false;
  if(vistaComoJugador()) return false;
  if(currentIsAdmin) return true;
  var r = (currentRole || '').toLowerCase();
  return r === 'gm' || r === 'master';
}

// Admin: lo de máster y además cuentas, accesos y copias (la base lo comprueba con es_admin())
function isAdmin(){
  if(!esAdminReal()) return false;
  return !vistaComoJugador();
}

// Admin de verdad, aunque tenga puesta la vista de jugador
function esAdminReal(){
  if(!currentUser) return false;
  if(currentRoleUserId !== currentUser.id) return false;
  return currentIsAdmin === true;
}

// "Ver como jugador": solo de pantalla para el admin; no cambia su rol ni sus permisos en la base
function vistaComoJugador(){
  if(!esAdminReal()) return false;
  try { return localStorage.getItem("krysalis_vista_jugador") === "1"; } catch(e){ return false; }
}

function setVistaComoJugador(on){
  try {
    if(on) localStorage.setItem("krysalis_vista_jugador", "1");
    else localStorage.removeItem("krysalis_vista_jugador");
  } catch(e){}
}

// Borra cualquier rol o pertenencia heredada de otra sesión (state se guarda entero en localStorage)
function resetSessionRole(){
  currentRole = 'player';
  currentIsAdmin = false;
  currentRoleUserId = null;
  if(state){
    delete state.campaignRole;
    delete state.campaignMembers;
  }
  if(typeof ALCHEMY_CATALOG !== "undefined") ALCHEMY_CATALOG.forEach(function(s){ delete s.efectoEnemigo; delete s.efectoCherk; });
  try {
    localStorage.removeItem("krysalis_role");
    localStorage.removeItem("krysalis_local_role");
  } catch(e){}
}

function isCharOwner(c, user){
  if(!c || !user) return false;
  if(c.ownerEmail && c.ownerEmail.trim()){
    if(user.email && usuarioAEmail(c.ownerEmail).toLowerCase() === user.email.trim().toLowerCase()) return true;
    return false;
  }
  if(c.owner_id && c.owner_id === user.id) return true;
  if(state && Array.isArray(state.campaignMembers)){
    var isMember = state.campaignMembers.some(function(m){
      return m.user_id === user.id && (m.character_id === c.id || m.character_id === c.db_id);
    });
    if(isMember) return true;
  }
  return false;
}

function canEditChar(c){
  if(!c) return false;
  if(!currentUser) return true;
  if(isGM()) return true;
  if(c.isNPC) return false;
  return isCharOwner(c, currentUser);
}

function getUserCharacters(){
  if(isGM()) return state.characters || [];
  return (state.characters || []).filter(function(c){ return !c.isNPC; });
}

function activeChar(){
  var chars = getUserCharacters();
  var savedActiveId = (typeof state !== 'undefined' && state.activeId) ? state.activeId : localStorage.getItem(pkey("krysalis_active_id"));
  var savedActiveDbId = localStorage.getItem(pkey("krysalis_active_db_id"));
  var savedActiveName = localStorage.getItem(pkey("krysalis_active_name"));

  var found = null;
  if(savedActiveId){
    found = chars.find(function(x){ return x.id === savedActiveId || x.db_id === savedActiveId; });
  }
  if(!found && savedActiveDbId){
    found = chars.find(function(x){ return x.db_id === savedActiveDbId || x.id === savedActiveDbId; });
  }
  if(!found && savedActiveName){
    found = chars.find(function(x){ return x.name && x.name.trim().toLowerCase() === savedActiveName.trim().toLowerCase(); });
  }
  if(!found){
    found = chars[0] || (state.characters && state.characters[0]) || blankCharacter("Sin Personaje");
  }
  return ensureCharDefaults(found);
}


async function fetchUserProfile(){
  if(!supabaseClient || !currentUser) return;
  try{
    var userId = currentUser.id;
    // Solo al cambiar de cuenta: al renovar la sesión del mismo usuario se conserva el rol ya leído
    if(currentRoleUserId !== userId) resetSessionRole();

    // El rol solo se lee de profiles (lo cambia el máster en Supabase; los jugadores no pueden escribirlo)
    // '*' y no 'role, is_admin': en una base sin la 037 la columna is_admin aún no existe
    var res = await supabaseClient.from('profiles').select('*').eq('id', userId).maybeSingle();
    if(!currentUser || currentUser.id !== userId) return;
    currentRole = (res.data && res.data.role) ? res.data.role : 'player';
    currentIsAdmin = !!(res.data && res.data.is_admin === true);
    currentRoleUserId = userId;
    if(typeof actInicio === "function") actInicio();
    if(typeof loadMantenimiento === "function") loadMantenimiento();

    pullAllFromSupabase();
    pullMapFromSupabase();
    pullSharedDataFromSupabase();
    if(typeof loadGameClock === "function") loadGameClock();
    if(typeof loadRollHistory === "function") loadRollHistory();
    if(typeof loadRollRequests === "function") setTimeout(loadRollRequests, 1200);
    if(typeof loadAlchemySecrets === "function") loadAlchemySecrets();
    // Si este dispositivo tiene una Casa guardada y la nube no, se ofrece subirla (solo el máster)
    if(typeof maybeOfferHouseImport === "function") setTimeout(maybeOfferHouseImport, 1500);
    // Copia semanal en la nube cuando ya se conoce el rol y han llegado los datos
    if(typeof checkWeeklyBackup === "function") setTimeout(checkWeeklyBackup, 5000);
  }catch(e){ console.error('Supabase error:', e); }
  renderTopbar();
  renderTabbar();
  renderTab();
}

async function supabaseLogin(em, pw){
  var att = getAuthAttempts();
  var now = Date.now();
  if(att.lockoutUntil && att.lockoutUntil > now){
    var remainingMins = Math.ceil((att.lockoutUntil - now) / 60000);
    showToast("Demasiados intentos seguidos. Espera " + remainingMins + " min para volver a probar.", "warning");
    return;
  }
  mostrarAvisoGate("");
  var res = await supabaseClient.auth.signInWithPassword({email:em, password:pw});
  var noExiste = false;
  if(res.error && /Invalid login/i.test(res.error.message || "")){
    // Solo se pregunta si la cuenta existe (nunca se envía la contraseña)
    noExiste = (await cuentaExisteEn(supabaseClient, em)) === false;
  }
  if(noExiste){
    await avisarCuentaOtraPartida(em);
    return;
  }
  if(typeof registrarLogin === "function") registrarLogin(nombreDeCuenta(em), !res.error);
  if(res.error){
    var updated = recordFailedLoginAttempt();
    var remainingAttempts = MAX_LOGIN_ATTEMPTS - (updated.count || 0);
    if(remainingAttempts <= 0){
      showToast("Has fallado 5 veces seguidas. Espera 15 minutos para volver a probar.", "error");
    } else {
      var msg = res.error.message.includes("Invalid login") ? "Contraseña incorrecta" : res.error.message;
      showToast(msg + " (te quedan " + remainingAttempts + " intentos)", "error");
    }
  } else {
    clearAuthAttempts();
    try { localStorage.setItem(PARTIDA_STORAGE_KEY, PARTIDA_ACTUAL.id); } catch(e){}
    closeModals();
    showToast("¡Sesión iniciada!", "success");
  }
}
function mostrarAvisoGate(html){
  var el = document.getElementById("gateAviso");
  if(!el) return;
  el.innerHTML = html || "";
  el.hidden = !html;
}
// true / false si se sabe; null si no se puede saber (sin red o función sin instalar)
async function cuentaExisteEn(cli, em){
  try{
    var r = await cli.rpc("cuenta_existe", { p_usuario: nombreDeCuenta(em) });
    if(r.error || typeof r.data !== "boolean") return null;
    return r.data;
  }catch(e){ return null; }
}
// La cuenta no está en la partida elegida: se avisa y se ofrece ir a la otra. No cambia sola ni entra sola.
async function avisarCuentaOtraPartida(em){
  var html = "Esta cuenta no existe en <b>" + esc(PARTIDA_ACTUAL.nombre) + "</b>.";
  var conArroba = em.indexOf("@") !== -1 && nombreDeCuenta(em) === em;
  if(conArroba){
    html = "En <b>" + esc(PARTIDA_ACTUAL.nombre) + "</b> se entra con el nombre de usuario, sin @. Prueba con «<b>" + esc(em.split("@")[0]) + "</b>».";
  }
  var otras = PARTIDAS.filter(function(p){ return p.id !== PARTIDA_ACTUAL.id; });
  for(var i = 0; i < otras.length; i++){
    var p = otras[i];
    try{
      var cli = window.supabase.createClient(p.url, p.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      if(await cuentaExisteEn(cli, em) === true){
        html += " Está en <b>" + esc(p.nombre) + "</b>. " +
          '<button type="button" class="login-gate-ir" data-partida="' + esc(p.id) + '">Ir a ' + esc(p.nombre) + '</button>';
        break;
      }
    }catch(e){}
  }
  mostrarAvisoGate(html);
  var ir = document.querySelector("#gateAviso .login-gate-ir");
  if(ir) ir.onclick = function(){
    try { sessionStorage.setItem("krysalis_gate_user", document.getElementById("gateEmail").value); } catch(e){}
    cambiarPartida(ir.getAttribute("data-partida"));
  };
}
async function supabaseLogout(){
  try {
    if(typeof actLogout === "function") await actLogout();
    await supabaseClient.auth.signOut();
  } catch(e) {
    console.error('Supabase error:', e);
  }
  currentUser=null; resetSessionRole(); setVistaComoJugador(false);
  if(typeof pintarMantenimiento === "function") pintarMantenimiento();
  if(typeof lockApp === "function" && appLocked === false) lockApp();
}

// Pantalla de entrada (sin sesión no se ve nada más)
function handleLoginGateSubmit(e){
  // Sin registro público: las cuentas las crea el admin
  if(e.type === "click") return;
  e.preventDefault();
  var em = usuarioAEmail(document.getElementById("gateEmail").value);
  var pw = document.getElementById("gatePass").value || "";
  if(!em || !pw){ showToast("Escribe tu usuario y tu contraseña", "warning"); return; }
  if(!supabaseClient){ showToast("Sin conexión: no se puede entrar ahora", "error"); return; }
  supabaseLogin(em, pw);
}
