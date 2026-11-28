function setBind(target, path, rawValue, inputType){
  var parts = path.split(".");
  var value = inputType==="number" ? num(rawValue,0) : rawValue;
  if(parts.length===1){ target[parts[0]] = value; return; }
  if(parts[0]==="attrs"){ target.attrs = target.attrs || {}; target.attrs[parts[1]] = value; return; }
  if(parts[0]==="combat"){ target.combat = target.combat || {}; target.combat[parts[1]] = value; return; }
  if(parts[0]==="money"){ target.money = target.money || { oro: 0, plata: 0 }; target.money[parts[1]] = value; return; }
  if(parts[0]==="skillBonus"){ target.skillBonus = target.skillBonus || {}; target.skillBonus[parts[1]] = value; return; }
  if(parts[0]==="skillHybrid"){ target.skillHybrid = target.skillHybrid || {}; target.skillHybrid[parts[1]] = value; return; }
  if(parts[0]==="customSkills"){
    var cs = target.customSkills.find(function(x){return x.id===parts[1];});
    if(cs) cs[parts[2]] = value;
    return;
  }
  if(parts[0]==="weaponsCatalog"){
    var wItem = (target.weaponsCatalog||[]).find(function(x){return x.id===parts[1];});
    if(wItem) wItem[parts[2]] = value;
    return;
  }
  if(parts[0]==="buffCatalog"){
    var bItem = (target.buffCatalog||[]).find(function(x){return x.id===parts[1];});
    if(bItem) bItem[parts[2]] = value;
    return;
  }
  if(parts[0]==="questMap"){
    if(!target.questMap) target.questMap = { name: "Mapa de la Misión", image: null, notes: "" };
    target.questMap[parts[1]] = value;
    return;
  }
  if(parts[0]==="trainings" && parts[2]==="milestones"){
    var trObj = (target.trainings||[]).find(function(x){return x.id===parts[1];});
    if(trObj && trObj.milestones){
      var mItem = trObj.milestones.find(function(x){return x.id===parts[3];});
      if(mItem) mItem[parts[4]] = value;
    }
    return;
  }
  var listFields = ["weapons","armors","inventory","spells","stones","passivesNeg","passivesPos","goddessCurses","goddessBlessings","goddessTable","customBuffs","summons","bestiary","poisons","activeBuffs","quests","questClues","trainings"];
  if(listFields.indexOf(parts[0])!==-1){
    var arr = target[parts[0]];
    var item = arr && arr.find(function(x){return x.id===parts[1];});
    if(item){
      if(parts[0]==="trainings" && (parts[2]==="targetGoal" || parts[2]==="narrativePercentage")){
        item[parts[2]] = num(rawValue, parts[2]==="targetGoal"?20:0);
      } else {
        item[parts[2]] = value;
      }
      if(parts[0]==="summons" && (parts[2]==="tiradas" || parts[2]==="rasgos")){
        var t = parts[2]==="tiradas" ? value : (item.tiradas || "");
        var r = parts[2]==="rasgos" ? value : (item.rasgos || "");
        item.habilidades = (t ? t.trim() : "") + (r ? (t ? ". " : "") + r.trim() : "");
      }
    }
    return;
  }
  if(parts[0]==="lore"){
    var loreArr = target.lore[parts[1]];
    var lItem = loreArr && loreArr.find(function(x){return x.id===parts[2];});
    if(lItem) lItem[parts[3]] = value;
    return;
  }
  target[path] = value;
}

function handleChange(e){
  if(e.target && e.target.id === "questSearchInput"){
    state.questSearch = e.target.value;
    var qBox = document.getElementById("questListBox");
    if(qBox) qBox.innerHTML = renderQuestList(state.quests || [], isGM() || !currentUser);
    var qClr = document.querySelector(".quest-search-clear");
    if(qClr) qClr.hidden = !state.questSearch;
    return;
  }
  if(e.target && e.target.id === "invSearchInput"){
    invSearch = e.target.value;
    renderTab();
    var iInp = document.getElementById("invSearchInput");
    if(iInp){
      iInp.focus();
      iInp.selectionStart = iInp.selectionEnd = iInp.value.length;
    }
    return;
  }
  if(e.target && e.target.id === "alchemySearchInput"){
    alchemySearch = e.target.value;
    renderTab();
    var sInp = document.getElementById("alchemySearchInput");
    if(sInp){
      sInp.focus();
      sInp.selectionStart = sInp.selectionEnd = sInp.value.length;
    }
    return;
  }
  if(e.target && e.target.tagName === "TEXTAREA" && typeof autoResizeTextarea === "function"){
    autoResizeTextarea(e.target);
  }
  var actEl = e.target.closest("[data-action]");
  if(actEl){
    handleClick(e);
    return;
  }
  var el = e.target.closest("[data-bind]"); if(!el) return;
  var isGlobal = el.getAttribute("data-scope")==="global";
  if(isGlobal && currentUser && !isGM()){
    showToast("Solo el Máster puede editar datos del compendio o del mundo.", "warning");
    return;
  }
  var target = isGlobal ? state : activeChar();
  if(!isGlobal && !canEditChar(target)){
    showToast("No tienes permiso para editar este personaje.", "warning");
    return;
  }
  var bind = el.getAttribute("data-bind");
  if(!isGlobal && target && bind === "ownerEmail"){
    if(!isGM()){
      showToast("Solo el Máster puede cambiar el propietario de un personaje.", "warning");
      return;
    }
    var val = usuarioAEmail(el.value || "").toLowerCase();
    target.ownerEmail = val;
    target.owner_id = null;
    target._lastLocalEdit = Date.now();
    markCharDirty(target.id, "ownerEmail");
    saveState(false);
    pushCharacterById(target.id);
    return;
  }
  if(!isGlobal && target && (bind === "money.oro" || bind === "money.plata" || bind === "money.gremio")){
    var curVal = moneyInt(el.value);
    var part = bind.split(".")[1];
    target.money = target.money || { oro: 0, plata: 0 };
    if(e.type === "input"){
      target.money[part] = curVal;
      return;
    }
    if(e.type === "change"){
      var lastVal = el.getAttribute("data-last-val");
      var oldVal = (lastVal !== null && lastVal !== undefined) ? moneyInt(lastVal) : moneyInt(target.money[part]);
      var delta = curVal - oldVal;
      if(moneyRpcMissing){ el.value = oldVal; target.money[part] = oldVal; showToast("El dinero no se puede cambiar hasta que se actualice la partida", "error"); return; }
      el.value = curVal;
      el.setAttribute("data-last-val", curVal);
      target.money[part] = curVal;
      if(delta !== 0){
        if(part === "oro") changeMoneyRPC(target, delta, 0);
        else if(part === "gremio") changeMoneyRPC(target, 0, 0, delta);
        else changeMoneyRPC(target, 0, delta);
      }
      return;
    }
  }

  var bindParts = bind ? bind.split(".") : [];
  var atomicLists = ["inventory","weapons","armors","stones","poisons","customBuffs","spells","summons","passivesNeg","passivesPos","goddessTable"];
  if(!isGlobal && target && bindParts.length >= 3 && atomicLists.indexOf(bindParts[0]) !== -1){
    setBind(target, bind, el.value, el.type);
    if(e.type === "input"){
      return;
    }
    if(e.type === "change"){
      target._lastLocalEdit = Date.now();
      markCharDirty(target.id, bindParts[0]);
      saveState(false);
      var it = (target[bindParts[0]] || []).find(function(x){ return x.id === bindParts[1]; });
      if(it){
        var patch = {};
        patch[bindParts[0]] = target[bindParts[0]];
        if(typeof pushCharacterPatch === 'function'){
          pushCharacterPatch(target.id, patch);
        }
        if(bindParts[0] === "inventory" && bindParts[2] === "category"){
          renderTab();
        }
        if(bindParts[0] === "summons" && bindParts[2] === "tiradas"){
          renderTab();
        }
      }
      return;
    }
  }

  setBind(target, bind, el.value, el.type);
  if(!isGlobal && target && target.id){
    target._lastLocalEdit = Date.now();
    markCharDirty(target.id, bind);
    if(!isGM() && currentUser && !target.owner_id && !target.isNPC && isCharOwner(target, currentUser)){
      target.owner_id = currentUser.id;
      if(currentUser.email) target.ownerEmail = currentUser.email;
    }
  }
  if(bind && bind.startsWith("combat.") && target && target.id){
    broadcastCharStatUpdate(target.id, target.combat);
    renderTopbar();
  }
  if(e.type === "change" && bind && bind.startsWith("trainings.") && (bind.includes(".targetGoal") || bind.includes(".targetStat"))){
    renderTab();
    return;
  }
  if(e.type === "change" && bind && (bind.startsWith("skillHybrid.") || /^customSkills.[^.]+.attr$/.test(bind))){
    saveState(false);
    renderTab();
    return;
  }
  if(isGlobal){
    isGlobalDirty = true;
    saveState(true);
    var sharedRoot = bind ? bind.split(".")[0] : null;
    var sharedPatch = {};
    if(sharedRoot && target[sharedRoot] !== undefined){
      sharedPatch[sharedRoot] = target[sharedRoot];
    }
    pushSharedData(sharedPatch);
  } else {
    saveState(false);
  }
}


// Formulario para crear una habilidad personalizada. Devuelve {nombre, attr} o null si se cancela.
function pedirHabilidad(){
  return new Promise(function(resolve){
    var ov = document.createElement("div");
    ov.className = "modal-overlay";
    ov.style.zIndex = "10002";
    ov.innerHTML = '<div class="modal confirm-quitar" role="dialog" aria-modal="true">'+
      '<h2><span>Nueva habilidad</span></h2>'+
      '<input type="text" class="k-input" maxlength="40" style="min-height:44px;width:100%;margin-bottom:10px;" aria-label="Nombre de la habilidad" placeholder="Nombre">'+
      '<select class="k-input" style="min-height:44px;width:100%;margin-bottom:12px;" aria-label="Atributo base">'+
        ATTRS.map(function(o){return '<option value="'+o+'">'+ATTR_LABELS[o]+'</option>';}).join('')+
      '</select>'+
      '<div class="confirm-quitar-btns">'+
        '<button type="button" class="btn-solid-gold confirm-quitar-btn" data-r="0">Cancelar</button>'+
        '<button type="button" class="btn-compact confirm-quitar-btn" data-r="1">Crear</button>'+
      '</div></div>';
    var inp = ov.querySelector("input"), sel = ov.querySelector("select");
    function fin(v){ if(ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); }
    function ok(){
      var n = (inp.value || "").trim();
      if(!n){ inp.focus(); return; }
      fin({ nombre: n, attr: sel.value });
    }
    ov.addEventListener("click", function(e){
      if(e.target === ov){ fin(null); return; }
      var b = e.target.closest ? e.target.closest("[data-r]") : null;
      if(b){ if(b.getAttribute("data-r") === "1") ok(); else fin(null); }
    });
    inp.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); ok(); } });
    document.body.appendChild(ov);
    inp.focus();
  });
}

// Ventana del máster para escribir un máximo de vida o maná. Devuelve el número, o null si se cancela.
function pedirMaximoVital(o){
  return new Promise(function(resolve){
    var ov = document.createElement("div");
    ov.className = "modal-overlay";
    ov.style.zIndex = "10002";
    ov.innerHTML = '<div class="modal confirm-quitar" role="dialog" aria-modal="true">'+
      '<h2><span>'+esc(o.titulo)+'</span></h2>'+
      '<p class="confirm-quitar-txt">'+esc(o.texto)+'</p>'+
      '<input type="number" inputmode="numeric" class="k-input" style="min-height:44px;width:100%;margin-bottom:12px;" aria-label="Nuevo máximo" min="'+o.minimo+'" max="9999" step="1" value="'+o.valor+'">'+
      '<div class="confirm-quitar-btns">'+
        '<button type="button" class="btn-solid-gold confirm-quitar-btn" data-r="0">Cancelar</button>'+
        '<button type="button" class="btn-compact confirm-quitar-btn" data-r="1">Seguir</button>'+
      '</div></div>';
    var inp = ov.querySelector("input");
    function fin(v){ if(ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); }
    ov.addEventListener("click", function(e){
      if(e.target === ov){ fin(null); return; }
      var b = e.target.closest ? e.target.closest("[data-r]") : null;
      if(!b) return;
      if(b.getAttribute("data-r") !== "1"){ fin(null); return; }
      var v = parseInt(inp.value, 10);
      if(isNaN(v) || v < o.minimo || v > 9999){
        if(typeof showToast === "function") showToast("Escribe un número entre " + o.minimo + " y 9999.", "warning");
        return;
      }
      fin(v);
    });
    document.body.appendChild(ov);
    inp.focus(); inp.select();
  });
}

function clampCurrentVitalsToEffectiveMax(c){
  if(!c || !c.combat) return false;
  var changed = false;
  var effHp = (typeof getEffectiveMaxHp === 'function') ? getEffectiveMaxHp(c) : (num(c.combat.pvMax, 0) || 999);
  if(effHp > 0 && num(c.combat.pvActual, 0) > effHp){
    var hpDelta = effHp - num(c.combat.pvActual, 0);
    c.combat.pvActual = effHp;
    if(typeof applyDamageRPC === 'function') applyDamageRPC(c, hpDelta);
    changed = true;
  }
  var effMana = (typeof getEffectiveMaxMana === 'function') ? getEffectiveMaxMana(c) : (num(c.combat.manaMax, 0) || 999);
  if(effMana > 0 && num(c.combat.manaActual, 0) > effMana){
    var manaDelta = effMana - num(c.combat.manaActual, 0);
    c.combat.manaActual = effMana;
    if(typeof changeManaRPC === 'function') changeManaRPC(c, manaDelta);
    changed = true;
  }
  return changed;
}

// Destilado terminado: +1 dosis y la sustancia queda Extraída
// Gastar dosis no pide confirmar, pero se puede deshacer (los −1 seguidos se suman en uno)
function alchemyUndoDose(c, pItem, n, prog){
  avisoDeshacerSuma("alq:" + c.id + ":" + pItem.id, -n, function(t){ return Math.abs(t) + " dosis" + " menos de «" + pItem.name + "»"; }, function(t){
    pItem.dosis = num(pItem.dosis, 0) - t;
    if(prog) pItem[prog.axis] = prog.val;
    markCharDirty(c.id, "poisons");
    saveState(false);
    var cambios = { dosis: pItem.dosis };
    if(prog) cambios[prog.axis] = prog.val;
    manageListItemRPC(c, 'poisons', 'update_item', cambios, pItem.id);
    renderTab();
  });
}

function alchemyCollectDistill(c, pItem){
  var dState = alchemyDistillState(pItem);
  if(!dState || !dState.ready) return;
  delete pItem.distillUntil;
  delete pItem.distillFrom;
  pItem.dosis = num(pItem.dosis, 0) + 1;
  ["progEnemigo", "progCherk"].forEach(function(ax){
    if(getAlchemyStageIndex(pItem[ax]) < 2) pItem[ax] = "extraido";
  });
  markCharDirty(c.id, "poisons");
  saveState(false);
  manageListItemRPC(c, 'poisons', 'update_item', pItem, pItem.id);
  renderTab();
  showToast("+1 dosis de '" + pItem.name + "'. Viales listos: " + pItem.dosis, "success", {icono:"alambique"});
}

// Tocar fuera de las barras cierra la tira de botones de vida/escudo/maná
document.addEventListener("click", function(e){
  if(gaugeTrayOpen && !(e.target.closest && e.target.closest(".gauges"))) gaugeTrayClose(true);
}, true);

var MEDIDORES = {
  hp: { campo: "pvActual", nombre: "vida" },
  shield: { campo: "escudoActual", nombre: "escudo" },
  mana: { campo: "manaActual", nombre: "maná" }
};

// Vida, escudo y maná: bajar más de 5 de golpe o llegar a 0 pide confirmar; lo bajado se puede deshacer unos segundos
function pasoMedidor(c, tipo, delta, sinPreguntar){
  var md = MEDIDORES[tipo];
  if(!c || !md || !delta) return;
  var antes = num(c.combat[md.campo], 0);
  var despues;
  if(tipo === "hp") despues = clamp(antes + delta, -999, (typeof getEffectiveMaxHp === 'function' ? getEffectiveMaxHp(c) : (num(c.combat.pvMax,0) || 999)));
  else if(tipo === "mana") despues = clamp(antes + delta, 0, (typeof getEffectiveMaxMana === 'function' ? getEffectiveMaxMana(c) : (num(c.combat.manaMax,0) || 999)));
  else despues = Math.max(0, antes + delta);
  if(!sinPreguntar && bajadaPideConfirmar(antes, despues)){
    confirmarAccion({ titulo: "¿Bajar " + md.nombre + " de " + antes + " a " + despues + "?", texto: despues <= 0 ? (c.name || "El personaje") + " se queda a " + despues + "." : "", boton: "Bajar", peligro: true }).then(function(ok){
      if(ok) pasoMedidor(c, tipo, delta, true);
    });
    return;
  }
  // Actualización visual optimista sin marcar dirty ni forzar guardado completo
  c.combat[md.campo] = despues;
  renderTopbar();
  broadcastCharStatUpdate(c.id, c.combat);
  if(tipo === "hp"){
    if(delta < 0) applyDamageRPC(c, delta);
    else applyHealRPC(c, delta);
  } else if(tipo === "mana") changeManaRPC(c, delta);
  else changeShieldRPC(c, delta);
  avisoDeshacerSuma("med:" + c.id + ":" + tipo, despues - antes, function(t){ return md.nombre.charAt(0).toUpperCase() + md.nombre.slice(1) + " " + t; }, function(t){
    var cur = (state.characters || []).find(function(x){ return x.id === c.id; }) || c;
    pasoMedidor(cur, tipo, -t, true);
  });
}

// Dinero: igual que los medidores, y todo pasa por mover_dinero
function pasoDinero(c, mPart, mDelta, sinPreguntar){
  c.money = c.money || { oro: 0, plata: 0 };
  if(moneyRpcMissing){ showToast("El dinero no se puede cambiar hasta que se actualice la partida", "error"); return; }
  var mOld = moneyInt(c.money[mPart]);
  var mNew = Math.max(0, mOld + mDelta);
  if(mNew === mOld){ showToast("No puede bajar de 0.", "info"); return; }
  var mNombre = mPart === "gremio" ? "moneda de gremio" : mPart;
  if(!sinPreguntar && bajadaPideConfirmar(mOld, mNew)){
    confirmarAccion({ titulo: "¿Quitar " + (mOld - mNew) + " de " + mNombre + "?", texto: "Pasa de " + mOld + " a " + mNew + ".", boton: "Quitar", peligro: true }).then(function(ok){
      if(ok) pasoDinero(c, mPart, mDelta, true);
    });
    return;
  }
  c.money[mPart] = mNew;
  var mInput = document.querySelector('input[data-bind="money.' + mPart + '"]');
  if(mInput){ mInput.value = mNew; mInput.setAttribute("data-last-val", mNew); }
  var mMinus = document.querySelector('.money-btn.minus[data-part="' + mPart + '"]');
  if(mMinus) mMinus.disabled = mNew <= 0;
  try { if(navigator.vibrate) navigator.vibrate(10); } catch(eVib){}
  if(typeof playCoinSound === "function") playCoinSound();
  var mot = sinPreguntar === "deshacer" ? "deshacer" : undefined;
  if(mPart === "oro") changeMoneyRPC(c, mNew - mOld, 0, 0, mot);
  else if(mPart === "gremio") changeMoneyRPC(c, 0, 0, mNew - mOld, mot);
  else changeMoneyRPC(c, 0, mNew - mOld, 0, mot);
  avisoDeshacerSuma("din:" + c.id + ":" + mPart, mNew - mOld, function(t){ return (t > 0 ? "+" : "−") + Math.abs(t) + " de " + mNombre; }, function(t){
    var cur = (state.characters || []).find(function(x){ return x.id === c.id; }) || c;
    pasoDinero(cur, mPart, -t, "deshacer");
  });
}

// Baja un nivel (ya confirmado por el máster)
function revokeLevelConfirmed(c){
  var curNv = num(c.nivel, 1);
  if(curNv <= 1) return;
  var prevNv = curNv - 1;
  c.nivel = String(prevNv);
  c._leveledByGM = true;

  var ptsToSub = 4;
  if(curNv > 20) ptsToSub = 8;
  else if(curNv > 10) ptsToSub = 6;
  c.skillPoints = Math.max(0, num(c.skillPoints, 0) - ptsToSub);

  var fisicoVal = num(c.attrs ? c.attrs.fisico : 0, 0);
  var hpGain = Math.ceil(fisicoVal / 2);
  if(hpGain < 1) hpGain = 1;
  if(!c.combat) c.combat = {};
  c.combat.pvMax = Math.max(1, num(c.combat.pvMax, 10) - hpGain);
  if(num(c.combat.pvActual, 10) > c.combat.pvMax){
    c.combat.pvActual = c.combat.pvMax;
  }

  if(curNv % 4 === 0){
    c.combat.manaMax = Math.max(0, num(c.combat.manaMax, 10) - 5);
    if(num(c.combat.manaActual, 10) > c.combat.manaMax){
      c.combat.manaActual = c.combat.manaMax;
    }
  }

  var revPatch = { nivel: c.nivel, skillPoints: c.skillPoints, combat: c.combat };
  c._lastLocalEdit = Date.now();
  markCharDirty(c.id, revPatch);
  saveState(); renderTopbar(); renderTab();
  if(typeof pushCharacterPatch === 'function'){
    pushCharacterPatch(c.id, revPatch);
  }
  showToast("Nivel reducido a " + prevNv + " (-" + ptsToSub + " pts habilidad)", "info");
}

function handleClick(e){
  getAudioCtx();
  var btn = e.target.closest("[data-action]"); if(!btn) return;
  if(btn.tagName === "SELECT" && e.type !== "change") return;
  var action = btn.getAttribute("data-action");
  var c = activeChar();

  if(action==="close-modal" || action==="close-char-sound-modal"){ closeModals(); return; }

  if(action==="set-world-subtab"){ currentWorldSubtab = btn.getAttribute("data-val"); renderTab(); return; }
  if(action==="set-bestiary-continent"){ bestiaryContinentFilter = btn.getAttribute("data-continent"); renderTab(); return; }
  if(action==="set-lore-continent"){ loreContinentFilter = btn.getAttribute("data-val"); renderTab(); return; }
  if(action==="set-lore-type"){ loreTypeFilter = btn.getAttribute("data-val"); renderTab(); return; }
  if(action==="set-lore-terrain"){ loreTerrainFilter = btn.getAttribute("data-val"); renderTab(); return; }
  if(action==="set-lore-subtab"){ currentLoreSubtab = btn.getAttribute("data-val"); renderTab(); return; }
  if(action==="set-magic-subtab"){ currentMagicSubtab = btn.getAttribute("data-val") || "hechizos"; renderTab(); return; }
  if(action==="set-skills-view"){
    var sVal = btn.getAttribute("data-val") || "attr";
    if(!state) state = {};
    state.skillsView = sVal;
    try { localStorage.setItem("krysalis_skills_view", sVal); } catch(err){}
    renderTab();
    return;
  }
  if(action==="set-inv-view"){
    var iVal = btn.getAttribute("data-val") || "grid";
    if(!state) state = {};
    state.invView = iVal;
    try { localStorage.setItem("krysalis_inv_view", iVal); } catch(err){}
    if(iVal === "grid" && typeof playBackpackOpenSound === "function") playBackpackOpenSound();
    renderTab();
    return;
  }
  if(action==="set-inv-group"){
    var gVal = btn.getAttribute("data-val") || "all";
    if(!state) state = {};
    state.invGroupFilter = gVal;
    renderTab();
    return;
  }
  if(action==="resolve-conflict-server"){
    if(activeConflictData && activeConflictData.remoteData){
      var rem = activeConflictData.remoteData;
      var cId = (activeConflictData.localChar && activeConflictData.localChar.id) || (rem.id);
      var idx = state.characters.findIndex(function(x){ return x.id === cId || (rem.db_id && x.db_id === rem.db_id); });
      if(idx !== -1){
        var updated = ensureCharDefaults(rem);
        updated._serverUpdatedAt = activeConflictData.remoteTs || Date.now();
        updated._isDirty = false;
        dirtyCharIds.delete(cId);
        if(updated.db_id) dirtyCharIds.delete(updated.db_id);
        state.characters[idx] = updated;
      }
      closeModals();
      saveState(true);
      renderTopbar();
      renderTab();
      showToast("Cargada la versión del servidor. Tus cambios previos están respaldados localmente.", "success");
      activeConflictData = null;
    }
    return;
  }
  if(action==="resolve-conflict-local"){
    if(activeConflictData && activeConflictData.localChar){
      var loc = activeConflictData.localChar;
      closeModals();
      pushCharacterById(loc.id, true);
      showToast("Sobrescribiendo datos del servidor con tu versión local...", "warning");
      activeConflictData = null;
    }
    return;
  }

  if(action==="toggle-vista-jugador"){
    if(typeof esAdminReal !== "function" || !esAdminReal()) return;
    flushPendingSync();
    var vistaOn = !vistaComoJugador();
    setVistaComoJugador(vistaOn);
    renderTopbar(); renderTabbar(); renderTab();
    showToast(vistaOn ? "Vista de jugador: ves la web como un jugador. Toca la etiqueta para volver." : "Vuelves a la vista de admin", "info", {icono: vistaOn ? "jugador" : "admin"});
    return;
  }

  if(action==="switch-tab"){
    if(document.activeElement && document.activeElement.matches("input, textarea, select")){
      try { document.activeElement.blur(); } catch(e){}
    }
    flushPendingSync();
    var nextTab = btn.getAttribute("data-tab");
    state.activeTab = nextTab;
    saveState(true);
    if(typeof playTopbarTabSound === "function"){
      playTopbarTabSound(nextTab);
    } else if(nextTab === "inventario" && typeof playBackpackOpenSound === "function"){
      playBackpackOpenSound();
    } else if(typeof playBg3Parchment === "function"){
      playBg3Parchment();
    }
    renderTabbar();
    renderTab();
    return;
  }
  if(action==="gauge-toggle"){
    if(!canEditChar(c)) return;
    var gKey = btn.getAttribute("data-gauge");
    if(gaugeTrayOpen === gKey){ gaugeTrayClose(true); return; }
    gaugeTrayOpen = gKey;
    gaugeTrayArm();
    renderTopbar();
    return;
  }
  if(action==="hp-mod" || action==="shield-mod" || action==="mana-mod"){
    if(!canEditChar(c)) return;
    if(gaugeTrayOpen) gaugeTrayArm();
    pasoMedidor(c, action.split("-")[0], parseInt(btn.getAttribute("data-delta"),10) || 0);
    return;
  }

  if(action==="gm-add-skill-point"){
    if(!isGM()) return;
    c.skillPoints = num(c.skillPoints, 0) + 1;
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { skillPoints: c.skillPoints });
    saveState(); renderTab();
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { skillPoints: c.skillPoints });
    }
    showToast("+1 punto de habilidad concedido por el GM", "gm");
    return;
  }
  if(action==="gm-sub-skill-point"){
    if(!isGM()) return;
    if(num(c.skillPoints, 0) > 0){
      c.skillPoints = num(c.skillPoints, 0) - 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { skillPoints: c.skillPoints });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { skillPoints: c.skillPoints });
      }
      showToast("-1 punto de habilidad ajustado por el GM", "gm");
    }
    return;
  }
  if(action==="gm-skill-add"){
    if(!isGM()) return;
    var sid = btn.getAttribute("data-id");
    if(!c.skillBonus) c.skillBonus = {};
    c.skillBonus[sid] = num(c.skillBonus[sid], 0) + 1;
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { skillBonus: c.skillBonus });
    saveState(); renderTab();
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { skillBonus: c.skillBonus });
    }
    var sdef = SKILL_DEFS.find(function(x){ return x.id === sid; });
    showToast("GM otorgó nivel " + c.skillBonus[sid] + " a " + (sdef ? sdef.name : sid), "gm");
    return;
  }
  if(action==="gm-skill-sub"){
    if(!isGM()) return;
    var sid2 = btn.getAttribute("data-id");
    if(!c.skillBonus) c.skillBonus = {};
    if(num(c.skillBonus[sid2], 0) > 0){
      c.skillBonus[sid2] = num(c.skillBonus[sid2], 0) - 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { skillBonus: c.skillBonus });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { skillBonus: c.skillBonus });
      }
    }
    return;
  }
  if(action==="gm-custom-skill-add"){
    if(!isGM()) return;
    var csId = btn.getAttribute("data-id");
    var csk = (c.customSkills||[]).find(function(x){return x.id===csId;});
    if(csk){
      csk.bonus = num(csk.bonus, 0) + 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { customSkills: c.customSkills });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { customSkills: c.customSkills });
      }
      showToast("GM otorgó nivel " + csk.bonus + " a " + csk.name, "gm");
    }
    return;
  }
  if(action==="gm-custom-skill-sub"){
    if(!isGM()) return;
    var csId2 = btn.getAttribute("data-id");
    var csk2 = (c.customSkills||[]).find(function(x){return x.id===csId2;});
    if(csk2 && num(csk2.bonus, 0) > 0){
      csk2.bonus = num(csk2.bonus, 0) - 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { customSkills: c.customSkills });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { customSkills: c.customSkills });
      }
    }
    return;
  }

  if(action==="grant-level"){
    if(!isGM()) return;
    var curNv = num(c.nivel, 1);
    var nextNv = curNv + 1;
    c.nivel = String(nextNv);
    c._leveledByGM = true;
    
    var ptsToAdd = 4;
    if(nextNv > 20) ptsToAdd = 8;
    else if(nextNv > 10) ptsToAdd = 6;
    c.skillPoints = num(c.skillPoints, 0) + ptsToAdd;

    var fisicoVal = num(c.attrs ? c.attrs.fisico : 0, 0);
    var hpGain = Math.ceil(fisicoVal / 2);
    if(hpGain < 1) hpGain = 1;
    if(!c.combat) c.combat = {};
    c.combat.pvMax = num(c.combat.pvMax, 10) + hpGain;
    c.combat.pvActual = num(c.combat.pvMax, 10);

    if(nextNv % 4 === 0){
      c.combat.manaMax = num(c.combat.manaMax, 10) + 5;
    }
    
    if(c.isNPC){
      c.skillPointsUnlocked = true;
    }

    var lvlPatch = { nivel: c.nivel, skillPoints: c.skillPoints, combat: c.combat, skillPointsUnlocked: c.skillPointsUnlocked };
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, lvlPatch);
    saveState(); renderTopbar(); renderTab();
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, lvlPatch);
    }
    showToast("¡Nivel " + nextNv + " alcanzado! +" + ptsToAdd + " puntos de habilidad", "success");
    if(!c.isNPC && typeof broadcastLevelUp === 'function'){
      var lvlInfo = { charId: c.id, charDbId: c.db_id || null, charName: c.name, titulo: c.titulo || "", nivel: nextNv, puntos: ptsToAdd, puntosTotal: c.skillPoints, vida: hpGain, vidaMax: c.combat.pvMax, mana: (nextNv % 4 === 0) ? 5 : 0, manaMax: c.combat.manaMax };
      broadcastLevelUp(lvlInfo);
      // El admin que sube a su propio personaje también ve el momento
      if(levelUpIsMine(c)){ levelUpMarkSeen(c, nextNv); levelUpShow(lvlInfo); }
    }
    return;
  }

  if(action==="revoke-level"){
    if(!isGM()) return;
    var curNv = num(c.nivel, 1);
    if(curNv <= 1){
      showToast("El personaje ya está en nivel 1 (mínimo).", "warning");
      return;
    }
    // Bajar nivel quita vida máxima y puntos: siempre con confirmación
    var revChar = c;
    confirmarCuenta("¿Bajar a " + (c.name || "este personaje") + " a nivel " + (curNv - 1) + "?", "Perderá vida máxima y puntos de habilidad. Solo para corregir un error.", "Bajar nivel").then(function(ok){
      if(ok) revokeLevelConfirmed(revChar);
    });
    return;
  }

  if(action==="grant-training-reward"){
    if(!isGM()) return;
    var trId = btn.getAttribute("data-id");
    var trObj = (c.trainings || []).find(function(t){ return t.id === trId; });
    if(!trObj){ showToast("Entrenamiento no encontrado.", "error"); return; }
    if(typeof isLegacyAttrTraining === "function" && isLegacyAttrTraining(trObj)){ showToast("Los atributos no se entrenan: este entrenamiento es antiguo y no cuenta.", "warning"); return; }
    var targetSkillId = "";
    if(trObj.linkedId){
      targetSkillId = trObj.linkedId.startsWith("skill:") ? trObj.linkedId.replace("skill:", "") : trObj.linkedId;
    }
    if(!targetSkillId){
      var matchSk = SKILL_DEFS.find(function(s){ return s.name.toLowerCase() === (trObj.name||'').trim().toLowerCase(); });
      if(matchSk) targetSkillId = matchSk.id;
    }
    if(targetSkillId){
      if(!c.skillBonus) c.skillBonus = {};
      c.skillBonus[targetSkillId] = num(c.skillBonus[targetSkillId], 0) + 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { skillBonus: c.skillBonus });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { skillBonus: c.skillBonus });
      }
      var sdef = SKILL_DEFS.find(function(x){ return x.id === targetSkillId; });
      showToast("¡Recompensa otorgada! +1 a " + (sdef ? sdef.name : targetSkillId), "success", {icono:"trofeo"});
    } else {
      c.skillPoints = num(c.skillPoints, 0) + 1;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { skillPoints: c.skillPoints });
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { skillPoints: c.skillPoints });
      }
      showToast("Recompensa otorgada: +1 punto de habilidad", "success", {icono:"trofeo"});
    }
    return;
  }

  if(action==="toggle-skill-lock"){
    if(!isGM()) return;
    c.skillPointsUnlocked = !c.skillPointsUnlocked;
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { skillPointsUnlocked: c.skillPointsUnlocked });
    saveState(); renderTab();
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { skillPointsUnlocked: c.skillPointsUnlocked });
    }
    showToast(c.skillPointsUnlocked ? "Asignación de habilidades desbloqueada" : "Asignación de habilidades bloqueada", "info");
    return;
  }
  if(action==="skill-add"){
    if(!c.skillPointsUnlocked && !c.isNPC && !isGM()) return;
    var sId = btn.getAttribute("data-id");
    var curBonus = num(c.skillBonus ? c.skillBonus[sId] : 0, 0);
    if(curBonus === 0 && !c.isNPC && !isGM()) { showToast("No se puede subir una habilidad en nivel 0.", "error"); return; }
    if(curBonus >= 8) { showToast("La habilidad ha alcanzado el nivel máximo (8).", "warning"); return; }
    if(!c.isNPC && !isGM() && num(c.skillPoints, 0) < 1) { showToast("No tienes puntos disponibles.", "error"); return; }
    if(c.isNPC && num(c.skillPoints, 0) < 1) { showToast("El NPC no tiene puntos. Sube su nivel primero.", "error"); return; }

    if(!c.skillBonus) c.skillBonus = {};
    if(!c.skillProgress) c.skillProgress = {};
    var prog = num(c.skillProgress[sId], 0);
    var targetLevel = curBonus + 1;
    var costNeeded = targetLevel;

    if(num(c.skillPoints, 0) > 0) c.skillPoints--;
    prog++;

    if(prog >= costNeeded){
      prog = 0;
      c.skillBonus[sId] = targetLevel;
      showToast("¡Habilidad subida a nivel " + targetLevel + "!", "success");
    }
    c.skillProgress[sId] = prog;
    var skPatch = { skillBonus: c.skillBonus, skillProgress: c.skillProgress, skillPoints: c.skillPoints };
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, skPatch);
    saveState(); renderTab();
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, skPatch);
    }
    return;
  }
  if(action==="skill-sub"){
    if(!c.skillPointsUnlocked && !c.isNPC && !isGM()) return;
    var sId2 = btn.getAttribute("data-id");
    if(!c.skillProgress) c.skillProgress = {};
    var prog2 = num(c.skillProgress[sId2], 0);

    if(prog2 > 0){
      prog2--;
      c.skillProgress[sId2] = prog2;
      c.skillPoints++;
      var subPatch = { skillProgress: c.skillProgress, skillPoints: c.skillPoints };
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, subPatch);
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, subPatch);
      }
    } else {
      if(c.isNPC || isGM()){
        var curBonus2 = num(c.skillBonus ? c.skillBonus[sId2] : 0, 0);
        if(curBonus2 > 0){
          if(!c.skillBonus) c.skillBonus = {};
          c.skillBonus[sId2] = curBonus2 - 1;
          c.skillProgress[sId2] = 0;
          c.skillPoints++;
          var subLvlPatch = { skillBonus: c.skillBonus, skillProgress: c.skillProgress, skillPoints: c.skillPoints };
          c._lastLocalEdit = Date.now();
          markCharDirty(c.id, subLvlPatch);
          saveState(); renderTab();
          if(typeof pushCharacterPatch === 'function'){
            pushCharacterPatch(c.id, subLvlPatch);
          }
        } else {
          showToast("La habilidad ya está en nivel 0.", "warning");
        }
      } else {
        showToast("No se puede restar un nivel ya consolidado.", "warning");
      }
    }
    return;
  }
  if(action==="skill-add-custom"){
    if(!c.skillPointsUnlocked && !c.isNPC && !isGM()) return;
    var csId = btn.getAttribute("data-id");
    var csk = (c.customSkills||[]).find(function(x){return x.id===csId;});
    if(csk){
      var curBonus = num(csk.bonus, 0);
      if(curBonus === 0 && !c.isNPC && !isGM()) { showToast("No se puede subir una habilidad en nivel 0.", "error"); return; }
      if(curBonus >= 8) { showToast("Máximo nivel 8.", "warning"); return; }
      if(!c.isNPC && !isGM() && num(c.skillPoints, 0) < 1) { showToast("Puntos insuficientes.", "error"); return; }
      if(c.isNPC && num(c.skillPoints, 0) < 1) { showToast("El NPC no tiene puntos. Sube su nivel primero.", "error"); return; }

      if(!c.skillProgress) c.skillProgress = {};
      var prog = num(c.skillProgress[csId], 0);
      var targetLevel = curBonus + 1;
      var costNeeded = targetLevel;

      if(num(c.skillPoints, 0) > 0) c.skillPoints--;
      prog++;
      if(prog >= costNeeded){
        prog = 0;
        csk.bonus = targetLevel;
        showToast("¡Habilidad subida a nivel " + targetLevel + "!", "success");
      }
      c.skillProgress[csId] = prog;
      var cskPatch = { customSkills: c.customSkills, skillProgress: c.skillProgress, skillPoints: c.skillPoints };
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, cskPatch);
      saveState(); renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, cskPatch);
      }
    }
    return;
  }
  if(action==="skill-sub-custom"){
    if(!c.skillPointsUnlocked && !c.isNPC && !isGM()) return;
    var csId2 = btn.getAttribute("data-id");
    var csk2 = (c.customSkills||[]).find(function(x){return x.id===csId2;});
    if(csk2){
      if(!c.skillProgress) c.skillProgress = {};
      var prog2 = num(c.skillProgress[csId2], 0);
      if(prog2 > 0){
        prog2--;
        c.skillProgress[csId2] = prog2;
        c.skillPoints++;
        var subCskPatch = { customSkills: c.customSkills, skillProgress: c.skillProgress, skillPoints: c.skillPoints };
        c._lastLocalEdit = Date.now();
        markCharDirty(c.id, subCskPatch);
        saveState(); renderTab();
        if(typeof pushCharacterPatch === 'function'){
          pushCharacterPatch(c.id, subCskPatch);
        }
      } else {
        if(c.isNPC || isGM()){
          var curBonus2 = num(csk2.bonus, 0);
          if(curBonus2 > 0){
            csk2.bonus = curBonus2 - 1;
            c.skillProgress[csId2] = 0;
            c.skillPoints++;
            var subCskLvlPatch = { customSkills: c.customSkills, skillProgress: c.skillProgress, skillPoints: c.skillPoints };
            c._lastLocalEdit = Date.now();
            markCharDirty(c.id, subCskLvlPatch);
            saveState(); renderTab();
            if(typeof pushCharacterPatch === 'function'){
              pushCharacterPatch(c.id, subCskLvlPatch);
            }
          } else {
            showToast("La habilidad ya está en nivel 0.", "warning");
          }
        } else {
          showToast("No se puede restar un nivel ya consolidado.", "warning");
        }
      }
    }
    return;
  }
  if(action==="confirm-skills"){
    c.skillPoints = 0;
    saveState(); renderTab();
    showToast("Puntos de habilidad confirmados", "success");
    return;
  }

  if(action==="assign-buff-from-catalog"){
    if(!c || !canEditChar(c)) return;
    var bid = btn.getAttribute("data-id") || btn.value;
    if(!bid) return;
    if(!c.activeBuffs) c.activeBuffs = [];
    var existing = c.activeBuffs.find(function(ab){ return ab.id === bid; });
    if(existing){
      showToast("Este buff ya está asignado al personaje", "warning");
      return;
    }
    var bDef = (state.buffCatalog || []).find(function(b){ return b.id === bid; });
    if(!bDef) return;

    var buffObj = {
      id: bDef.id,
      name: bDef.name,
      type: bDef.type,
      bonus: bDef.bonus,
      attr: bDef.attr,
      active: true,
      shieldGranted: 0
    };

    if(isShieldAttr(bDef.attr, bDef.name)){
      var sBonus = parseShieldBonus(bDef.bonus);
      if(sBonus > 0){
        c.combat.escudoActual = num(c.combat.escudoActual, 0) + sBonus;
        buffObj.shieldGranted = sBonus;
        changeShieldRPC(c, sBonus);
      }
    }

    c.activeBuffs.push(buffObj);
    manageListItemRPC(c, 'activeBuffs', 'add', buffObj);
    clampCurrentVitalsToEffectiveMax(c);
    renderTopbar();
    renderTab();
    broadcastCharStatUpdate(c.id, c.combat);
    var assignKind = (bDef.type === "debuff") ? "Debuff" : "Buff";
    showToast(assignKind + " '" + bDef.name + "' asignado y activado", "success");
    return;
  }
  if(action==="toggle-global-buff"){
    if(!c || !canEditChar(c)) return;
    var bid = btn.getAttribute("data-id");
    if(!bid) return;
    if(!c.activeBuffs) c.activeBuffs = [];
    var ab = c.activeBuffs.find(function(x){ return x.id === bid; });

    if(!ab){
      var bToAdd = (state.buffCatalog || []).find(function(b){ return b.id === bid; });
      if(bToAdd){
        var newBuff = {
          id: bToAdd.id,
          name: bToAdd.name,
          type: bToAdd.type,
          bonus: bToAdd.bonus,
          attr: bToAdd.attr,
          active: true,
          shieldGranted: 0
        };
        if(isShieldAttr(bToAdd.attr, bToAdd.name)){
          var sBonus2 = parseShieldBonus(bToAdd.bonus);
          if(sBonus2 > 0){
            c.combat.escudoActual = num(c.combat.escudoActual, 0) + sBonus2;
            newBuff.shieldGranted = sBonus2;
            changeShieldRPC(c, sBonus2);
          }
        }
        c.activeBuffs.push(newBuff);
        manageListItemRPC(c, 'activeBuffs', 'add', newBuff);
        clampCurrentVitalsToEffectiveMax(c);
        var addKind = (bToAdd.type === "debuff") ? "Debuff" : "Buff";
        showToast(addKind + " '" + bToAdd.name + "' asignado y activado", "success");
      }
    } else {
      var wasActive = ab.active !== false;
      var toggleKind = (ab.type === "debuff") ? "Debuff" : "Buff";
      if(wasActive){
        ab.active = false;
        if(ab.shieldGranted){
          var remShield = ab.shieldGranted;
          c.combat.escudoActual = Math.max(0, num(c.combat.escudoActual, 0) - remShield);
          changeShieldRPC(c, -remShield);
          ab.shieldGranted = 0;
        }
        manageListItemRPC(c, 'activeBuffs', 'update_item', { active: false, shieldGranted: 0 }, bid);
        clampCurrentVitalsToEffectiveMax(c);
        showToast(toggleKind + " '" + ab.name + "' desactivado", "info");
      } else {
        ab.active = true;
        var newShieldGranted = 0;
        if(isShieldAttr(ab.attr, ab.name)){
          var sBonus3 = parseShieldBonus(ab.bonus);
          if(sBonus3 > 0){
            c.combat.escudoActual = num(c.combat.escudoActual, 0) + sBonus3;
            newShieldGranted = sBonus3;
            ab.shieldGranted = sBonus3;
            changeShieldRPC(c, sBonus3);
          }
        }
        manageListItemRPC(c, 'activeBuffs', 'update_item', { active: true, shieldGranted: newShieldGranted }, bid);
        clampCurrentVitalsToEffectiveMax(c);
        showToast(toggleKind + " '" + ab.name + "' activado", "success");
      }
    }
    renderTopbar();
    renderTab();
    broadcastCharStatUpdate(c.id, c.combat);
    return;
  }
  if(action==="remove-active-buff"){
    if(!c || !canEditChar(c)) return;
    var buffId = btn.getAttribute("data-id");
    var remBuff2 = (c.activeBuffs || []).find(function(ab){ return ab.id === buffId; });
    if(!remBuff2) return;
    var remNombre = remBuff2.name || "este estado";
    confirmarQuitar(remNombre, "Se quita de tu ficha. Sigue en el catálogo de Buffos.").then(function(ok){
      if(!ok) return;
      var remIdx = (c.activeBuffs || []).findIndex(function(ab){ return ab.id === buffId; });
      if(remIdx < 0) return;
      var quitado = c.activeBuffs[remIdx];
      if(quitado.shieldGranted){
        c.combat.escudoActual = Math.max(0, num(c.combat.escudoActual, 0) - quitado.shieldGranted);
        changeShieldRPC(c, -quitado.shieldGranted);
      }
      c.activeBuffs = c.activeBuffs.filter(function(ab){ return ab.id !== buffId; });
      manageListItemRPC(c, 'activeBuffs', 'remove', null, buffId);
      clampCurrentVitalsToEffectiveMax(c);
      renderTopbar();
      renderTab();
      broadcastCharStatUpdate(c.id, c.combat);
      avisoDeshacer("Quitado «" + remNombre + "» de la ficha", function(){
        var cur = c.activeBuffs || [];
        if(cur.some(function(ab){ return ab.id === buffId; })) return;
        var vuelta = Object.assign({}, quitado);
        if(vuelta.shieldGranted){
          c.combat.escudoActual = num(c.combat.escudoActual, 0) + vuelta.shieldGranted;
          changeShieldRPC(c, vuelta.shieldGranted);
        }
        var copia = cur.slice();
        copia.splice(Math.min(remIdx, copia.length), 0, vuelta);
        c.activeBuffs = copia;
        manageListItemRPC(c, 'activeBuffs', 'add', vuelta);
        clampCurrentVitalsToEffectiveMax(c);
        renderTopbar();
        renderTab();
        broadcastCharStatUpdate(c.id, c.combat);
      });
    });
    return;
  }
  if(action==="npc-attr-lock"){
    if(!isGM()) return;
    if(window._npcAttrDesbloq === c.id){ window._npcAttrDesbloq = null; renderTab(); return; }
    confirmarAccion({titulo:"¿Editar atributos y habilidades base?", texto:"Cambiarán los valores que dependen de ellos.", boton:"Aceptar", peligro:false}).then(function(ok){
      if(!ok) return;
      window._npcAttrDesbloq = c.id;
      renderTab();
    });
    return;
  }
  if(action==="vital-max-edit"){
    if(!isGM()) return;
    var vmKey = btn.getAttribute("data-stat");
    if(vmKey !== "pvMax" && vmKey !== "manaMax") return;
    var vmEsVida = vmKey === "pvMax";
    var vmNombre = vmEsVida ? "Vida máxima" : "Maná máximo";
    c.combat = c.combat || {};
    var vmAntes = num(c.combat[vmKey], 10);
    var vmId = c.id;
    var vmPoner = function(v){
      // La ficha puede haber llegado renovada de la nube mientras la ventana estaba abierta: se cambia la vigente
      var f = (state.characters || []).find(function(x){ return x.id === vmId; }) || c;
      f.combat = f.combat || {};
      f.combat[vmKey] = v;
      // Si lo actual queda por encima del nuevo máximo, se recorta
      clampCurrentVitalsToEffectiveMax(f);
      f._lastLocalEdit = Date.now();
      markCharDirty(f.id, "combat." + vmKey);
      saveState();
      broadcastCharStatUpdate(f.id, f.combat);
      renderTopbar(); renderTab();
    };
    pedirMaximoVital({
      titulo: vmNombre + " de " + (c.name || "la ficha"),
      texto: "Ahora: " + vmAntes + ". Es el valor base, sin estados ni magias. Las subidas de nivel seguirán sumando sobre lo que pongas. Si lo bajas, " + (vmEsVida ? "la vida" : "el maná") + " actual se recorta al nuevo máximo; si lo subes, lo actual no cambia.",
      valor: vmAntes,
      minimo: vmEsVida ? 1 : 0
    }).then(function(vmNuevo){
      if(vmNuevo === null || vmNuevo === vmAntes) return;
      confirmarAccion({ titulo: "¿Cambiar " + vmNombre + " de " + vmAntes + " a " + vmNuevo + "?", texto: (c.isNPC ? "PNJ: " : "Jugador: ") + (c.name || ""), boton: "Cambiar", peligro: vmNuevo < vmAntes }).then(function(ok){
        if(!ok) return;
        vmPoner(vmNuevo);
        if(typeof avisoDeshacer === "function") avisoDeshacer(vmNombre + ": " + vmAntes + " → " + vmNuevo, function(){ vmPoner(vmAntes); });
      });
    });
    return;
  }
  if(action==="combat-stat-mod"){
    if(!isGM()) return;
    var csKey = btn.getAttribute("data-stat");
    if(["iniciativa","movilidad","defensaMagica"].indexOf(csKey) === -1) return;
    var csDelta = parseInt(btn.getAttribute("data-delta"),10) || 0;
    c.combat = c.combat || {};
    var csAntes = num(c.combat[csKey], 0);
    var csDespues = csAntes + csDelta;
    var csAplicar = function(){
      c.combat[csKey] = csDespues;
      markCharDirty(c.id, "combat." + csKey);
      saveState();
      broadcastCharStatUpdate(c.id, c.combat);
      renderTab();
    };
    var csNombre = { iniciativa: "Iniciativa", movilidad: "Movilidad", defensaMagica: "Def. mágica" }[csKey];
    // Son datos sensibles: se pregunta siempre, también al subir
    confirmarAccion({ titulo: "¿Cambiar " + csNombre + " de " + csAntes + " a " + csDespues + "?", boton: "Cambiar", peligro: false }).then(function(ok){
      if(!ok) return;
      csAplicar();
      if(typeof avisoDeshacer === "function") avisoDeshacer(csNombre + ": " + csAntes + " → " + csDespues, function(){
        c.combat[csKey] = csAntes;
        markCharDirty(c.id, "combat." + csKey);
        saveState();
        broadcastCharStatUpdate(c.id, c.combat);
        renderTab();
      });
    });
    return;
  }
  if(action==="npc-attr-mod"){
    if(!isGM()) return;
    var attrKey = btn.getAttribute("data-attr");
    var delta = parseInt(btn.getAttribute("data-delta"),10);
    if(attrKey && c.attrs[attrKey] !== undefined){
      c.attrs[attrKey] = Math.max(0, num(c.attrs[attrKey],0) + delta);
      markCharDirty(c.id, { attrs: c.attrs });
      saveState();
      renderTab();
    }
    return;
  }
  if(action==="toggle-buff"){
    var bName = btn.getAttribute("data-buff");
    if(!c.buffs) c.buffs={};
    c.buffs[bName] = !c.buffs[bName];
    if(typeof playBg3RuneActivate === "function") playBg3RuneActivate();
    saveState(); renderTab(); return;
  }
  if(action==="roll-skill"){
    var sid = btn.getAttribute("data-id");
    var sdef = SKILL_DEFS.find(function(s){return s.id===sid;});
    if(sdef && c) openBg3SkillRoll(c, sdef);
    return;
  }
  if(action==="roll-custom-skill"){
    var csid = btn.getAttribute("data-id");
    var cs = (c.customSkills||[]).find(function(x){return x.id===csid;});
    if(cs && c) openBg3CustomSkillRoll(c, cs);
    return;
  }
  if(action==="roll-attr"){
    var attrKey = btn.getAttribute("data-attr");
    if(attrKey && c) openBg3AttrRoll(c, attrKey);
    return;
  }
  if(action==="add-custom-skill"){
    if(!canEditChar(c)) return;
    var cId = c.id;
    pedirHabilidad().then(function(r){
      if(!r) return;
      // La ficha pudo sustituirse en memoria (lectura de la nube) mientras estaba abierto el formulario
      c = (state.characters||[]).find(function(x){ return x.id === cId; }) || c;
      if(!canEditChar(c)) return;
      if(!c.customSkills) c.customSkills=[];
      var newCs = {id:uid(),name:r.nombre,attr:r.attr,bonus:1};
      c.customSkills.push(newCs);
      c._lastLocalEdit = Date.now();
      var p = { customSkills: c.customSkills };
      markCharDirty(c.id, p);
      saveState(); renderTab();
      enfocarNuevo(newCs.id, "Habilidad creada");
      if(typeof pushCharacterPatch === 'function') pushCharacterPatch(c.id, p);
    });
    return;
  }
  if(action==="del-custom-skill"){
    if(!canEditChar(c)) return;
    var dsId = btn.getAttribute("data-id");
    c.customSkills = (c.customSkills||[]).filter(function(x){return x.id!==dsId;});
    if(c.skillProgress) delete c.skillProgress[dsId];
    c._lastLocalEdit = Date.now();
    var dsPatch = { customSkills: c.customSkills, skillProgress: c.skillProgress || {} };
    markCharDirty(c.id, dsPatch);
    saveState(); renderTab();
    if(typeof pushCharacterPatch === 'function') pushCharacterPatch(c.id, dsPatch);
    return;
  }
  if(action==="add-custom-buff"){
    if(!canEditChar(c)) return;
    if(!c.customBuffs) c.customBuffs=[];
    var newCb = {id:uid(),name:""};
    c.customBuffs.push(newCb);
    renderTab();
    enfocarNuevo(newCb.id, "Buffo creado");
    manageListItemRPC(c, 'customBuffs', 'add', newCb);
    return;
  }
  if(action==="del-custom-buff"){
    if(!canEditChar(c)) return;
    var cbId = btn.getAttribute("data-id");
    c.customBuffs = (c.customBuffs||[]).filter(function(b){return b.id!==cbId;});
    renderTab();
    manageListItemRPC(c, 'customBuffs', 'remove', null, cbId);
    return;
  }
  if(action==="roll-init"){
    if(c) openBg3InitRoll(c);
    return;
  }
  if(action==="roll-weapon-attack"){
    var widAtk = btn.getAttribute("data-id");
    var wpnAtk = (c.weapons||[]).find(function(w){return w.id===widAtk;});
    if(wpnAtk && c){
      var catItemAtk = (state.weaponsCatalog||[]).find(function(ci){ return ci.name === wpnAtk.name || ci.id === wpnAtk.catalogId; });
      if(catItemAtk && catItemAtk.visible === false && !isGM()){
        showToast("Esta arma ha sido bloqueada por el Máster y no se puede usar.", "warning");
        return;
      }
      openBg3WeaponAttackRoll(c, wpnAtk);
    }
    return;
  }
  if(action==="roll-weapon"){
    var wid = btn.getAttribute("data-id");
    var wpn = (c.weapons||[]).find(function(w){return w.id===wid;});
    if(wpn && c){
      var catItem = (state.weaponsCatalog||[]).find(function(ci){ return ci.name === wpn.name || ci.id === wpn.catalogId; });
      if(catItem && catItem.visible === false && !isGM()){
        showToast("Esta arma ha sido bloqueada por el Máster y no se puede usar.", "warning");
        return;
      }
      var formula = catItem ? catItem.dano : "1d6";
      openBg3WeaponRoll(c, wpn, formula);
    }
    return;
  }
  if(action==="select-weapon-catalog"){
    if(!canEditChar(c)) return;
    var selEl = e.target;
    var wid = btn.getAttribute("data-id");
    var catId = selEl.value;
    var catItem = (state.weaponsCatalog||[]).find(function(ci){ return ci.id === catId; });
    var wpnObj = (c.weapons||[]).find(function(w){ return w.id === wid; });
    if(wpnObj){
      if(catItem){
        wpnObj.name = catItem.name;
        wpnObj.dano = catItem.dano;
        wpnObj.alcance = catItem.alcance;
        wpnObj.catalogId = catItem.id;
        showToast("Arma equipada: " + catItem.name, "success");
      } else {
        wpnObj.name = "";
        wpnObj.dano = "";
        wpnObj.alcance = "";
        wpnObj.catalogId = "";
      }
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id, { weapons: c.weapons });
      saveState(false);
      renderTab();
      if(typeof pushCharacterPatch === 'function'){
        pushCharacterPatch(c.id, { weapons: c.weapons });
      }
    }
    return;
  }
  if(action==="toggle-weapon-visibility"){
    if(!isGM()) return;
    var wid2 = btn.getAttribute("data-id");
    var w = (state.weaponsCatalog||[]).find(function(x){return x.id===wid2;});
    if(w){
      w.visible = (w.visible===false) ? true : false;
      saveState(true);
      pushSharedData({ weaponsCatalog: state.weaponsCatalog });
      renderTab();
      showToast(w.name + (w.visible ? " ahora es visible y usable para todos" : " ha sido bloqueada por el Máster"), "info");
    }
    return;
  }
  if(action==="add-global-weapon"){
    if(!isGM()) return;
    if(!state.weaponsCatalog) state.weaponsCatalog = [];
    var newGw = {id:uid(), name:"Nueva Arma", dano:"1d6", alcance:"Melé", critico:"Efecto crítico", desc:"Descripción", visible:true};
    state.weaponsCatalog.push(newGw);
    saveState(true); pushSharedData({ weaponsCatalog: state.weaponsCatalog }); renderTab();
    enfocarNuevo(newGw.id, "Arma añadida al catálogo");
    return;
  }
  if(action==="del-global-weapon"){
    if(!isGM()) return;
    var dwId = btn.getAttribute("data-id");
    var dwIt = (state.weaponsCatalog||[]).find(function(w){ return w.id === dwId; });
    confirmarQuitar(dwIt ? dwIt.name : "esta arma", "Si algún personaje la lleva equipada, la conserva con su nombre.").then(function(ok){ if(ok){
      state.weaponsCatalog = (state.weaponsCatalog||[]).filter(function(w){ return w.id !== dwId; });
      saveState(true); pushSharedData({ weaponsCatalog: state.weaponsCatalog }); renderTab();
      showToast("Arma eliminada del catálogo", "info");
    }});
    return;
  }
  if(action==="toggle-buff-visibility"){
    if(!isGM()) return;
    var b = (state.buffCatalog||[]).find(function(x){return x.id===btn.getAttribute("data-id");});
    if(b){ b.visible = b.visible===false ? true : false; saveState(true); pushSharedData({ buffCatalog: state.buffCatalog }); renderTab(); }
    return;
  }
  if(action==="toggle-buff-longrest"){
    // Llega con el clic y con el cambio: solo cuenta el cambio
    if(!isGM() || e.type !== "change") return;
    var lrB = (state.buffCatalog||[]).find(function(x){return x.id===btn.getAttribute("data-id");});
    if(lrB){ lrB.longRestReset = !!btn.checked; saveState(true); pushSharedData({ buffCatalog: state.buffCatalog }); }
    return;
  }
  if(action==="add-global-buff"){
    if(!isGM()) return;
    if(!state.buffCatalog) state.buffCatalog = [];
    var newGb = {id:uid(), name:"Nuevo Buff", type:"buff", attr:"", bonus:"", duration:"permanent", durationTurns:0, desc:"", visible:true};
    state.buffCatalog.push(newGb);
    saveState(true); pushSharedData({ buffCatalog: state.buffCatalog }); renderTab();
    enfocarNuevo(newGb.id, "Buffo añadido al catálogo");
    return;
  }
  if(action==="del-global-buff"){
    if(!isGM()) return;
    var dbId = btn.getAttribute("data-id");
    var dbIt = (state.buffCatalog||[]).find(function(b){ return b.id === dbId; });
    var dbNombre = dbIt ? dbIt.name : "este buffo";
    var dbFichas = (state.characters || []).filter(function(ch){
      return (ch.activeBuffs || []).some(function(ab){ return ab.id === dbId && ab.active !== false; });
    }).length;
    var dbDetalle = "No se puede deshacer." + (dbFichas ? " Está activo en " + dbFichas + (dbFichas === 1 ? " ficha." : " fichas.") : "");
    confirmarCuenta("¿Eliminar definitivamente «" + dbNombre + "»?", dbDetalle, "Eliminar definitivamente").then(function(ok){ if(ok){
      state.buffCatalog = (state.buffCatalog||[]).filter(function(b){ return b.id !== dbId; });
      saveState(true); pushSharedData({ buffCatalog: state.buffCatalog }); renderTab();
      showToast("Buff eliminado", "info");
    }});
    return;
  }
  if(action==="set-buff-tab"){
    currentBuffTab = btn.getAttribute("data-val") || "all";
    renderTab();
    return;
  }
  if(action==="add-weapon"){
    if(!c || !canEditChar(c)) return;
    c.weapons = c.weapons || [];
    var newWpn = {id:uid(), name:"", dano:"", alcance:"", catalogId:""};
    c.weapons.push(newWpn);
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { weapons: c.weapons });
    saveState(false);
    renderTab();
    enfocarNuevo(newWpn.id, "Arma creada");
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { weapons: c.weapons });
    }
    return;
  }
  if(action==="del-weapon"){
    if(!c || !canEditChar(c)) return;
    var wid = btn.getAttribute("data-id");
    quitarDeLista(c, "weapons", wid, "esta arma");
    return;
  }
  if(action==="add-armor"){
    if(!c || !canEditChar(c)) return;
    c.armors = c.armors || [];
    var newArm = {id:uid(), name:"", absorcion:"", estorbo:""};
    c.armors.push(newArm);
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { armors: c.armors });
    saveState(false);
    renderTab();
    enfocarNuevo(newArm.id, "Armadura creada");
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { armors: c.armors });
    }
    return;
  }
  if(action==="del-armor"){
    if(!c || !canEditChar(c)) return;
    var aid = btn.getAttribute("data-id");
    quitarDeLista(c, "armors", aid, "esta armadura");
    return;
  }
  if(action==="filter-inventory-category"){
    state.invCategoryFilter = btn.getAttribute("data-val") || btn.value || "all";
    renderTab();
    return;
  }
  if(action==="inspect-inv-item"){
    var inspectId = btn.getAttribute("data-id");
    if(typeof openInventoryItemModal === "function") openInventoryItemModal(inspectId);
    return;
  }
  if(action==="add-inventory" || action==="add-inventory-slot"){
    if(!c || !canEditChar(c)) return;
    c.inventory = c.inventory || [];
    var defaultCat = "Miscelánea";
    var grp = state.invGroupFilter || "all";
    if(grp === "combate") defaultCat = "Armas";
    else if(grp === "consumibles") defaultCat = "Consumibles";
    else if(grp === "aventura") defaultCat = "Supervivencia";
    else if(grp === "botin") defaultCat = "Miscelánea";
    else if(state.invCategoryFilter && state.invCategoryFilter !== "all") defaultCat = state.invCategoryFilter;

    var newInv = {id:uid(), name:"", qty:1, category: defaultCat, desc:""};
    c.inventory.push(newInv);
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { inventory: c.inventory });
    saveState(false);
    renderTab();
    if(typeof openInventoryItemModal === "function"){
      openInventoryItemModal(newInv.id);
    }
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { inventory: c.inventory });
    }
    return;
  }
  if(action==="del-inventory"){
    if(!c || !canEditChar(c)) return;
    var iid = btn.getAttribute("data-id");
    quitarDeLista(c, "inventory", iid, "este objeto");
    return;
  }
  if(action==="toggle-stat-info"){
    var siBox = btn.parentNode && btn.parentNode.querySelector(".stat-info-text");
    if(siBox) siBox.hidden = !siBox.hidden;
    return;
  }
  if(action==="toggle-spell-edit"){
    var tsId = btn.getAttribute("data-id");
    state._spellEdit = state._spellEdit || {};
    state._spellEdit[tsId] = !state._spellEdit[tsId];
    renderTab();
    return;
  }
  if(action==="toggle-spell-open"){
    var soId = btn.getAttribute("data-id");
    state._spellOpen = state._spellOpen || {};
    state._spellOpen[soId] = !state._spellOpen[soId];
    renderTab();
    return;
  }
  if(action==="add-spell"){
    if(!c || !canEditChar(c)) return;
    if(!c.spells) c.spells = [];
    var newSp = {id:uid(), name:"", coste:1, rango:"Melé", statAttr:"", statMod:"", efecto:"", active:false};
    c.spells.push(newSp);
    state._spellEdit = state._spellEdit || {};
    state._spellEdit[newSp.id] = true;
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id, { spells: c.spells });
    saveState(false);
    renderTab();
    enfocarNuevo(newSp.id, "Magia creada");
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(c.id, { spells: c.spells });
    }
    return;
  }
  if(action==="del-spell"){
    if(!c || !canEditChar(c)) return;
    var spId = btn.getAttribute("data-id");
    quitarDeLista(c, "spells", spId, "esta magia");
    return;
  }
  if(action==="cast-spell"){
    if(!c || !canEditChar(c)) return;
    var spId = btn.getAttribute("data-id");
    var sp = (c.spells||[]).find(function(s){ return s.id === spId; });
    if(!sp) return;
    var cost = Math.max(0, num(sp.coste, 0));
    var curMana = num(c.combat.manaActual, 0);
    if(curMana < cost){
      showToast("¡Maná insuficiente! (" + curMana + " / " + cost + ")", "warning");
      return;
    }
    c.combat.manaActual = Math.max(0, curMana - cost);
    sp.active = true;
    sp.activeStacks = (sp.activeStacks || 0) + 1;

    var statNotice = "";
    if(isShieldAttr(sp.statAttr, sp.name)){
      var shieldGain = parseShieldBonus(sp.statMod);
      if(shieldGain > 0){
        c.combat.escudoActual = num(c.combat.escudoActual, 0) + shieldGain;
        sp.shieldStacks = sp.shieldStacks || [];
        sp.shieldStacks.push(shieldGain);
        sp.shieldGranted = (sp.shieldGranted || 0) + shieldGain;
        statNotice = " [+" + shieldGain + " Escudo/Vida Falsa (Carga " + sp.activeStacks + ")]";
        changeShieldRPC(c, shieldGain);
      }
    } else if(sp.statAttr && sp.statMod){
      statNotice = " [Carga " + sp.activeStacks + ": " + sp.statMod + " a " + sp.statAttr + "]";
    }

    changeManaRPC(c, -cost);
    manageListItemRPC(c, 'spells', 'update_item', sp, sp.id);
    renderTopbar();
    renderTab();
    broadcastCharStatUpdate(c.id, c.combat);
    showToast("¡" + (sp.name || "Hechizo") + " lanzado! (" + sp.activeStacks + "ª carga) -" + cost + " maná" + statNotice, "success");
    playDiceAudio("crit");
    return;
  }
  if(action==="toggle-spell-active"){
    if(!c || !canEditChar(c)) return;
    var spId2 = btn.getAttribute("data-id");
    var sp2 = (c.spells||[]).find(function(s){ return s.id === spId2; });
    if(sp2){
      var shieldNotice = "";
      if(sp2.shieldStacks && sp2.shieldStacks.length > 0){
        var rem = sp2.shieldStacks.pop();
        c.combat.escudoActual = Math.max(0, num(c.combat.escudoActual, 0) - rem);
        sp2.shieldGranted = Math.max(0, (sp2.shieldGranted || 0) - rem);
        shieldNotice = " (-" + rem + " Escudo/Vida Falsa)";
        changeShieldRPC(c, -rem);
      } else if(sp2.shieldGranted && sp2.shieldGranted > 0){
        var rem2 = sp2.shieldGranted;
        c.combat.escudoActual = Math.max(0, num(c.combat.escudoActual, 0) - rem2);
        sp2.shieldGranted = 0;
        shieldNotice = " (-" + rem2 + " Escudo/Vida Falsa)";
        changeShieldRPC(c, -rem2);
      }

      sp2.activeStacks = Math.max(0, (sp2.activeStacks || 1) - 1);
      if(sp2.activeStacks <= 0){
        sp2.active = false;
        sp2.activeStacks = 0;
        sp2.shieldGranted = 0;
        sp2.shieldStacks = [];
        showToast("Efecto de " + (sp2.name || "Hechizo") + " desactivado por completo" + shieldNotice + ".", "info");
      } else {
        showToast("Retirada 1 carga de " + (sp2.name || "Hechizo") + " (" + sp2.activeStacks + " restantes)" + shieldNotice + ".", "info");
      }

      manageListItemRPC(c, 'spells', 'update_item', sp2, sp2.id);
      renderTopbar();
      renderTab();
      broadcastCharStatUpdate(c.id, c.combat);
    }
    return;
  }
  // Taller de Lapidario y Piedras Mágicas
  if(action==="change-lapidary-tier"){
    var chIdTier = btn.getAttribute("data-char-id");
    var targetCharTier = (state.characters || []).find(function(x){ return x.id === chIdTier; }) || c;
    if(!targetCharTier || !canEditChar(targetCharTier)) return;
    targetCharTier.lapidaryTier = btn.value;
    targetCharTier._lastLocalEdit = Date.now();
    saveState(false);
    if(typeof pushCharacterPatch === 'function'){
      pushCharacterPatch(targetCharTier.id, { lapidaryTier: targetCharTier.lapidaryTier });
    }
    renderTab();
    showToast("Herramienta de lapidario cambiada a " + btn.value.toUpperCase(), "info");
    return;
  }
  if(action==="open-add-stone-modal"){
    var chIdModal = btn.getAttribute("data-char-id") || (c ? c.id : null);
    if(typeof openAddRoughStoneModal === "function") openAddRoughStoneModal(chIdModal);
    return;
  }
  if(action==="close-add-stone-modal"){
    var overlayStn = document.getElementById("addStoneModalOverlay");
    if(overlayStn) overlayStn.classList.add("hidden");
    return;
  }
  if(action==="confirm-add-rough-stone"){
    var chIdConf = btn.getAttribute("data-char-id") || (c ? c.id : null);
    if(typeof confirmAddRoughStone === "function") confirmAddRoughStone(chIdConf);
    return;
  }
  if(action==="select-add-stone-color" || btn.classList.contains("add-stone-color-pill")){
    var colContainer = document.getElementById("addStoneColors");
    if(colContainer){
      colContainer.querySelectorAll(".add-stone-color-pill").forEach(function(p){ p.classList.remove("active"); });
      btn.classList.add("active");
    }
    return;
  }
  if(action==="select-add-stone-origin" || btn.classList.contains("add-stone-origin-pill")){
    var orgContainer = document.getElementById("addStoneOrigins");
    if(orgContainer){
      orgContainer.querySelectorAll(".add-stone-origin-pill").forEach(function(p){ p.classList.remove("active"); });
      btn.classList.add("active");
    }
    return;
  }
  if(action==="open-lapidary-minigame"){
    var sIdMini = btn.getAttribute("data-id");
    var chIdMini = btn.getAttribute("data-char-id") || (c ? c.id : null);
    if(typeof openLapidaryMinigame === "function") openLapidaryMinigame(chIdMini, sIdMini);
    return;
  }
  if(action==="close-lapidary-minigame"){
    if(typeof closeLapidaryMinigame === "function") closeLapidaryMinigame();
    return;
  }
  if(action==="advance-to-slide-cuts"){
    if(typeof lapidaryMinigameState !== "undefined"){
      lapidaryMinigameState.phase = 2;
      if(typeof renderLapidaryModalContent === "function") renderLapidaryModalContent();
      if(typeof initLapidarySlideStage === "function"){
        requestAnimationFrame(function(){ initLapidarySlideStage(); });
      }
    }
    return;
  }
  if(action==="advance-to-facetting"){
    if(typeof lapidaryMinigameState !== "undefined"){
      lapidaryMinigameState.phase = 3;
      if(typeof renderLapidaryModalContent === "function") renderLapidaryModalContent();
      if(typeof startLapidaryTimingLoop === "function") startLapidaryTimingLoop();
    }
    return;
  }
  if(action==="advance-to-verdict"){
    if(typeof lapidaryMinigameState !== "undefined"){
      lapidaryMinigameState.phase = 4;
      if(typeof renderLapidaryModalContent === "function") renderLapidaryModalContent();
    }
    return;
  }
  if(action==="lapidary-trigger-cut"){
    if(typeof handleLapidaryCutTrigger === "function") handleLapidaryCutTrigger();
    return;
  }
  if(action==="lapidary-launch-roll"){
    if(typeof launchLapidaryRollModal === "function") launchLapidaryRollModal();
    return;
  }
  if(action==="investigate-stone"){
    var sIdInv = btn.getAttribute("data-id");
    var chIdInv = btn.getAttribute("data-char-id") || (c ? c.id : null);
    if(typeof rollStoneInvestigation === "function") rollStoneInvestigation(chIdInv, sIdInv);
    return;
  }
  if(action==="stone-gm-reveal"){
    var sIdRev = btn.getAttribute("data-id");
    var chIdRev = btn.getAttribute("data-char-id") || (c ? c.id : null);
    if(typeof revealStoneSecretToPlayer === "function") revealStoneSecretToPlayer(chIdRev, sIdRev);
    return;
  }
  if(action==="add-stone"){ if(!c || !canEditChar(c)) return; c.stones = c.stones || []; var newSt = {id:"stn_" + uid(),estado:"en_bruto",color:"blanca",origen:"Minas / Cuevas",calidad:null,progDescubrimiento:"sin_descubrir",efectoConcreto:"",notasInvestigacion:""}; c.stones.push(newSt); renderTab(); manageListItemRPC(c, 'stones', 'add', newSt); return; }
  if(action==="del-stone"){ if(!c || !canEditChar(c)) return; var sid = btn.getAttribute("data-id"); c.stones = (c.stones || []).filter(function(s){return s.id!==sid;}); renderTab(); manageListItemRPC(c, 'stones', 'remove', null, sid); return; }
  if(action==="add-summon"){ if(!c || !canEditChar(c)) return; c.summons = c.summons || []; var newSm = {id:uid(),name:"",vida:"",defensa:"",absorcion:"",dano:"",movilidad:"",casillasMovimiento:"6",inteligencia:"",habilidades:"",tiradas:"",rasgos:"",notas:"",image:null}; c.summons.push(newSm); state._summonActive = state._summonActive || {}; state._summonActive[c.id] = newSm.id; state._summonEdit = true; renderTab(); enfocarNuevo(newSm.id, "Invocación creada"); manageListItemRPC(c, 'summons', 'add', newSm); return; }
  if(action==="del-summon"){ if(!c || !canEditChar(c)) return; var smId = btn.getAttribute("data-id"); c.summons = (c.summons || []).filter(function(s){return s.id!==smId;}); state._summonConfirmDel = null; renderTab(); manageListItemRPC(c, 'summons', 'remove', null, smId); return; }
  if(action==="toggle-summon-edit"){ if(!c || !canEditChar(c)) return; state._summonEdit = !state._summonEdit; state._summonConfirmDel = null; renderTab(); return; }
  if(action==="select-summon"){ if(!c) return; state._summonActive = state._summonActive || {}; state._summonActive[c.id] = btn.getAttribute("data-id"); state._summonConfirmDel = null; state._summonPhotoMenu = null; renderTab(); return; }
  if(action==="summon-photo-menu"){ if(!c || !canEditChar(c)) return; state._summonPhotoMenu = btn.getAttribute("data-id"); renderTab(); return; }
  if(action==="close-summon-photo-menu"){ state._summonPhotoMenu = null; renderTab(); return; }
  if(action==="ask-del-summon"){ if(!c || !canEditChar(c)) return; state._summonConfirmDel = btn.getAttribute("data-id"); renderTab(); return; }
  if(action==="cancel-del-summon"){ state._summonConfirmDel = null; renderTab(); return; }
  if(action==="summon-hp"){
    if(!c || !canEditChar(c)) return;
    var hpSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!hpSm) return;
    var hp = getSummonHp(hpSm);
    hpSm.vidaActual = Math.max(0, Math.min(hp.max, hp.cur + num(btn.getAttribute("data-delta"), 0)));
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', hpSm, hpSm.id);
    renderTab();
    return;
  }
  if(action==="add-summon-trait" || action==="del-summon-trait"){
    if(!c || !canEditChar(c)) return;
    var trSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!trSm) return;
    var traits = getSummonTraitList(trSm);
    if(action==="add-summon-trait"){
      var trInp = document.getElementById("summonNewTrait-" + trSm.id);
      var trTxt = trInp ? trInp.value.trim() : "";
      if(!trTxt){ showToast("Escribe el rasgo", "info"); return; }
      traits.push(trTxt);
    } else {
      var trIdx = parseInt(btn.getAttribute("data-index"), 10);
      if(!(trIdx >= 0 && trIdx < traits.length)) return;
      traits.splice(trIdx, 1);
    }
    trSm.rasgosList = traits;
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', trSm, trSm.id);
    renderTab();
    return;
  }
  if(action==="add-summon-learned" || action==="del-summon-learned"){
    if(!c || !canEditChar(c)) return;
    var lnSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!lnSm) return;
    lnSm.aprendido = Array.isArray(lnSm.aprendido) ? lnSm.aprendido : [];
    if(action==="add-summon-learned"){
      var lnInp = document.getElementById("summonNewLearn-" + lnSm.id);
      var lnTxt = lnInp ? lnInp.value.trim() : "";
      if(!lnTxt){ showToast("Escribe qué ha aprendido", "info"); return; }
      var hours = (typeof getGameClockHours === "function") ? getGameClockHours() : null;
      lnSm.aprendido.push({
        id: uid(),
        texto: lnTxt,
        dia: hours === null ? null : gameClockParts(hours).day,
        horas: hours,
        por: isGM() ? "máster" : (c.name || "jugador"),
        porId: currentUser ? currentUser.id : null,
        ts: Date.now()
      });
      showToast("Apuntado: " + lnTxt, "success");
    } else {
      var lnId = btn.getAttribute("data-lid");
      lnSm.aprendido = lnSm.aprendido.filter(function(x){ return x.id !== lnId; });
      showToast("Quitado de lo aprendido", "info");
    }
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', lnSm, lnSm.id);
    renderTab();
    return;
  }
  if(action==="toggle-summon-teach"){
    if(!c || !canEditChar(c)) return;
    var tId = btn.getAttribute("data-id");
    state._summonTeachOpen = (state._summonTeachOpen === tId) ? null : tId;
    renderTab();
    return;
  }
  if(action==="save-summon-teach"){
    if(!c || !canEditChar(c)) return;
    var tcSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!tcSm) return;
    var tcTxtInp = document.getElementById("summonTeachText-" + tcSm.id);
    var tcNoteInp = document.getElementById("summonTeachNote-" + tcSm.id);
    var tcTxt = tcTxtInp ? tcTxtInp.value.trim().slice(0, 80) : "";
    var tcNote = tcNoteInp ? tcNoteInp.value.trim().slice(0, 200) : "";
    if(!tcTxt){ showToast("Escribe qué le enseñas", "info"); return; }
    tcSm.learning = Array.isArray(tcSm.learning) ? tcSm.learning : [];
    var tcHours = (typeof getGameClockHours === "function") ? getGameClockHours() : null;
    tcSm.learning.push({
      id: uid(),
      texto: tcTxt,
      nota: tcNote,
      dia: tcHours === null ? null : gameClockParts(tcHours).day,
      horas: tcHours,
      por: isGM() ? "máster" : (c.name || "jugador"),
      porId: currentUser ? currentUser.id : null,
      ts: Date.now()
    });
    state._summonTeachOpen = null;
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', tcSm, tcSm.id);
    renderTab();
    showToast("Enseñando: " + tcTxt, "success");
    return;
  }
  if(action==="learned-summon-teach"){
    if(!c || !canEditChar(c)) return;
    var ltcSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!ltcSm) return;
    var ltcId = btn.getAttribute("data-lid");
    ltcSm.learning = Array.isArray(ltcSm.learning) ? ltcSm.learning : [];
    var ltcItem = ltcSm.learning.find(function(x){ return x && x.id === ltcId; });
    if(!ltcItem) return;
    ltcSm.learning = ltcSm.learning.filter(function(x){ return x && x.id !== ltcId; });
    ltcSm.aprendido = Array.isArray(ltcSm.aprendido) ? ltcSm.aprendido : [];
    var ltcHours = (typeof getGameClockHours === "function") ? getGameClockHours() : null;
    ltcSm.aprendido.push({
      id: uid(),
      texto: ltcItem.texto,
      dia: ltcHours === null ? null : gameClockParts(ltcHours).day,
      horas: ltcHours,
      por: ltcItem.por || (isGM() ? "máster" : (c.name || "jugador")),
      porId: ltcItem.porId !== undefined ? ltcItem.porId : (currentUser ? currentUser.id : null),
      ts: Date.now()
    });
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', ltcSm, ltcSm.id);
    renderTab();
    showToast("Ya lo sabe: " + ltcItem.texto, "success");
    return;
  }
  if(action==="del-summon-teach"){
    if(!c || !canEditChar(c)) return;
    var dtcSm = (c.summons || []).find(function(x){ return x.id === btn.getAttribute("data-id"); });
    if(!dtcSm) return;
    var dtcId = btn.getAttribute("data-lid");
    dtcSm.learning = Array.isArray(dtcSm.learning) ? dtcSm.learning : [];
    dtcSm.learning = dtcSm.learning.filter(function(x){ return x && x.id !== dtcId; });
    saveState(false);
    manageListItemRPC(c, 'summons', 'update_item', dtcSm, dtcSm.id);
    renderTab();
    showToast("Quitado", "info");
    return;
  }
  if(action==="upload-summon-img"){
    if(!c || !canEditChar(c)) return;
    pendingSummonId = btn.getAttribute("data-id");
    state._summonPhotoMenu = null;
    var smFileEl = document.getElementById("summonFileInput");
    if(smFileEl) smFileEl.click();
    renderTab();
    return;
  }
  if(action==="url-summon-img"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-id");
    var sm = (c.summons || []).find(function(s){return s.id===smId;});
    state._summonPhotoMenu = null;
    renderTab();
    if(sm){
      var prevSmImg = sm.image || "";
      var smLink = prompt("Introduce el enlace de la imagen de la invocación (GitHub, Imgur, web, etc.):", prevSmImg.startsWith("data:")?"":prevSmImg);
      if(smLink !== null){
        sm.image = smLink.trim() || null;
        saveState(true); pushSharedData();
        manageListItemRPC(c, 'summons', 'update_item', { image: sm.image }, sm.id);
        renderTab();
        showToast(sm.image ? "Imagen asignada" : "Imagen quitada", "info");
      }
    }
    return;
  }
  if(action==="remove-summon-img"){
    if(!c || !canEditChar(c)) return;
    var smId2 = btn.getAttribute("data-id");
    var sm2 = (c.summons || []).find(function(s){return s.id===smId2;});
    state._summonPhotoMenu = null;
    if(sm2){
      sm2.image = null;
      saveState(true); pushSharedData();
      manageListItemRPC(c, 'summons', 'update_item', { image: null }, sm2.id);
      renderTab();
      showToast("Imagen de invocación eliminada", "info");
    }
    return;
  }
  if(action==="roll-summon-action"){
    var sName = btn.getAttribute("data-summon-name") || "Invocación";
    var aName = btn.getAttribute("data-action-name") || "Tirada";
    var formula = btn.getAttribute("data-formula") || "1d10";
    var charName = c ? c.name : "Personaje";
    if(typeof performSummonRoll === "function"){
      performSummonRoll(charName, sName, aName, formula);
    }
    return;
  }
  if(action==="edit-summon-roll"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-summon-id");
    var sm = (c.summons || []).find(function(x){ return x.id === smId; });
    if(!sm) return;
    var actName = btn.getAttribute("data-action-name") || "Tirada";
    var curFormula = btn.getAttribute("data-formula") || "1d10";
    var idx = parseInt(btn.getAttribute("data-index"), 10);

    var newForm = prompt("Modificar bono o fórmula de '" + actName + "':\n(Ej: 9+1d10, 1d6+2, 12+1d10)", curFormula);
    if(newForm !== null && newForm.trim()){
      var split = splitSummonHabilidades(sm);
      var list = getSummonRollList(split.tiradas);
      if(actName.toLowerCase() === "daño" || actName.toLowerCase() === "dano"){
        sm.dano = newForm.trim();
      } else if(idx >= 0 && idx < list.length && list[idx].label.toLowerCase() === actName.toLowerCase()){
        list[idx].formula = newForm.trim();
        sm.tiradas = serializeSummonRolls(list);
      } else {
        var found = list.find(function(it){ return it.label.toLowerCase() === actName.toLowerCase(); });
        if(found){
          found.formula = newForm.trim();
          sm.tiradas = serializeSummonRolls(list);
        } else {
          list.push({ label: actName, formula: newForm.trim() });
          sm.tiradas = serializeSummonRolls(list);
        }
      }
      sm.habilidades = (sm.tiradas ? sm.tiradas.trim() : "") + (sm.rasgos ? (sm.tiradas ? ". " : "") + sm.rasgos.trim() : "");
      saveState(true);
      pushSharedData();
      manageListItemRPC(c, 'summons', 'update_item', sm, sm.id);
      renderTab();
      showToast("Tirada '" + actName + "' actualizada a " + newForm.trim(), "success");
    }
    return;
  }
  if(action==="toggle-summon-skills-edit"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-id");
    state._summonEditingSkills = state._summonEditingSkills || {};
    state._summonEditingSkills[smId] = !state._summonEditingSkills[smId];
    renderTab();
    return;
  }
  if(action==="add-summon-skill"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-id");
    var sm = (c.summons || []).find(function(x){ return x.id === smId; });
    if(!sm) return;
    var newName = "Nueva tirada";
    if(newName){
      var split = splitSummonHabilidades(sm);
      var list = getSummonRollList(split.tiradas);
      list.push({ label: newName, formula: "0+1d10" });
      sm.tiradas = serializeSummonRolls(list);
      sm.habilidades = (sm.tiradas ? sm.tiradas.trim() : "") + (sm.rasgos ? (sm.tiradas ? ". " : "") + sm.rasgos.trim() : "");
      saveState(true);
      pushSharedData();
      manageListItemRPC(c, 'summons', 'update_item', sm, sm.id);
      renderTab();
      showToast("Tirada añadida: cambia su nombre y su fórmula", "success");
    }
    return;
  }
  if(action==="del-summon-skill"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-summon-id");
    var sm = (c.summons || []).find(function(x){ return x.id === smId; });
    if(!sm) return;
    var idx = parseInt(btn.getAttribute("data-index"), 10);
    var split = splitSummonHabilidades(sm);
    var list = getSummonRollList(split.tiradas);
    if(idx >= 0 && idx < list.length){
      var removed = list.splice(idx, 1)[0];
      sm.tiradas = serializeSummonRolls(list);
      sm.habilidades = (sm.tiradas ? sm.tiradas.trim() : "") + (sm.rasgos ? (sm.tiradas ? ". " : "") + sm.rasgos.trim() : "");
      saveState(true);
      pushSharedData();
      manageListItemRPC(c, 'summons', 'update_item', sm, sm.id);
      renderTab();
      showToast("Habilidad '" + (removed ? removed.label : "") + "' eliminada", "info");
    }
    return;
  }
  if(action==="change-summon-skill-name" || action==="change-summon-skill-formula"){
    if(!c || !canEditChar(c)) return;
    var smId = btn.getAttribute("data-summon-id");
    var sm = (c.summons || []).find(function(x){ return x.id === smId; });
    if(!sm) return;
    var idx = parseInt(btn.getAttribute("data-index"), 10);
    var isName = action === "change-summon-skill-name";
    var split = splitSummonHabilidades(sm);
    var list = getSummonRollList(split.tiradas);
    if(idx >= 0 && idx < list.length){
      if(isName) list[idx].label = btn.value;
      else list[idx].formula = btn.value;
      sm.tiradas = serializeSummonRolls(list);
      sm.habilidades = (sm.tiradas ? sm.tiradas.trim() : "") + (sm.rasgos ? (sm.tiradas ? ". " : "") + sm.rasgos.trim() : "");
      if(e.type === "change"){
        saveState(false);
        pushSharedData();
        manageListItemRPC(c, 'summons', 'update_item', sm, sm.id);
      }
    }
    return;
  }
  // --- ACCIONES DE ALQUIMIA (Grimorio, Doble Eje y Taller) ---
  if(action==="set-alchemy-view"){
    alchemyView = btn.getAttribute("data-val") || "recetario";
    renderTab();
    return;
  }
  if(action==="set-alchemy-type-filter"){
    alchemyFilterType = btn.getAttribute("data-val") || "Todos";
    renderTab();
    return;
  }
  if(action==="set-alchemy-prog-filter"){
    alchemyFilterProg = btn.getAttribute("data-val") || "todos";
    renderTab();
    return;
  }
  if(action==="set-alchemy-terrain-filter"){
    alchemyFilterTerrain = btn.getAttribute("data-val") || "Todos";
    renderTab();
    return;
  }
  if(action==="toggle-alchemy-card"){
    var psId = btn.getAttribute("data-id");
    if(psId){
      if(typeof window.alchemyExpandedCards === "undefined") window.alchemyExpandedCards = {};
      // Solo una tarjeta abierta a la vez; al abrir otra se empieza en Usar
      var abrirPs = !window.alchemyExpandedCards[psId];
      window.alchemyExpandedCards = {};
      if(abrirPs){ window.alchemyExpandedCards[psId] = true; alchemyCardTab = "usar"; }
      renderTab();
      if(abrirPs){ var psCard = document.getElementById("alchemy-card-" + psId); if(psCard && psCard.scrollIntoView) psCard.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    }
    return;
  }
  if(action==="set-alchemy-card-tab"){
    alchemyCardTab = btn.getAttribute("data-val") || "usar";
    renderTab();
    return;
  }
  if(action==="toggle-all-alchemy-cards"){
    if(!c) return;
    if(typeof window.alchemyExpandedCards === "undefined") window.alchemyExpandedCards = {};
    var anyCollapsed = (c.poisons || []).some(function(p){ return !window.alchemyExpandedCards[p.id]; });
    (c.poisons || []).forEach(function(p){
      window.alchemyExpandedCards[p.id] = anyCollapsed;
    });
    renderTab();
    return;
  }
  if(action==="alchemy-open-filters"){
    alchemyFiltersOpen = true;
    renderTab();
    return;
  }
  if(action==="alchemy-close-filters"){
    // El fondo de la hoja también lleva esta acción: solo cierra si se toca el fondo, no la hoja
    if(btn.classList.contains("alq-sheet-bg") && e.target !== btn) return;
    alchemyFiltersOpen = false;
    renderTab();
    return;
  }
  if(action==="alchemy-open-hours"){
    if(!isGM()) return;
    alchemyHoursOpen = true;
    renderTab();
    return;
  }
  if(action==="alchemy-close-hours"){
    if(btn.classList.contains("alq-sheet-bg") && e.target !== btn) return;
    alchemyHoursOpen = false;
    renderTab();
    return;
  }
  if(action==="alchemy-save-hours"){
    if(!isGM()) return;
    var hoursObj = {};
    document.querySelectorAll(".alq-hours-input").forEach(function(inp){
      hoursObj[inp.getAttribute("data-rarity")] = Math.max(0, Math.min(999, parseInt(inp.value, 10) || 0));
    });
    saveDistillHours(hoursObj).then(function(ok){
      if(!ok) return;
      alchemyHoursOpen = false;
      renderTab();
      showToast("Horas de destilado guardadas.", "success", {icono:"actividad"});
    });
    return;
  }
  if(action==="alchemy-finish-distill"){
    if(!c || !isGM()) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    var nowH = getGameClockHours();
    if(pItem && pItem.distillUntil != null && nowH !== null){
      pItem.distillUntil = Math.min(num(pItem.distillUntil, nowH), nowH);
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
      renderTab();
    }
    return;
  }
  if(action==="alchemy-collect-distill"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem) alchemyCollectDistill(c, pItem);
    return;
  }
  if(action==="alchemy-clear-filters"){
    alchemyFilterType = "Todos";
    alchemyFilterProg = "todos";
    alchemyFilterTerrain = "Todos";
    renderTab();
    return;
  }
  if(action==="alchemy-set-base"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(!pItem) return;
    var target = btn.getAttribute("data-stage") === "extraido" ? 2 : 1;
    var curBase = getAlchemyBaseIndex(pItem);
    // Tocar la fase en la que ya está la deshace (si nada de las ramas depende de ella)
    var nextBase = curBase === target ? target - 1 : target;
    if(nextBase < curBase && (getAlchemyStageIndex(pItem.progEnemigo) >= 3 || getAlchemyStageIndex(pItem.progCherk) >= 3)){
      showToast("Ya está probada: no se puede volver atrás de " + (curBase === 2 ? "Extraído" : "Muestra") + ".", "warning");
      return;
    }
    var stageIds = ["desconocido", "identificado", "extraido"];
    ["progEnemigo", "progCherk"].forEach(function(ax){
      if(getAlchemyStageIndex(pItem[ax]) < 3) pItem[ax] = stageIds[nextBase];
    });
    markCharDirty(c.id, "poisons");
    saveState(false);
    manageListItemRPC(c, 'poisons', 'update_item', { progEnemigo: pItem.progEnemigo, progCherk: pItem.progCherk }, psId);
    renderTab();
    return;
  }
  if(action==="alchemy-set-branch"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var axis = btn.getAttribute("data-axis");
    var stage = btn.getAttribute("data-stage");
    if(axis !== "progEnemigo" && axis !== "progCherk") return;
    if(stage !== "probado" && stage !== "confirmado") return;
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(!pItem) return;
    // Volver a tocar la marcada la quita (queda en Extraído)
    pItem[axis] = pItem[axis] === stage ? "extraido" : stage;
    // Solo el máster rellena el efecto con la nota del catálogo
    if(pItem[axis] === "confirmado" && isGM()){
      var cat = findAlchemyCatalogItem(pItem);
      if(cat){
        if(axis === "progEnemigo" && !pItem.efectoEnemigo && cat.efectoEnemigo) pItem.efectoEnemigo = cat.efectoEnemigo;
        if(axis === "progCherk" && !pItem.efectoCherk && cat.efectoCherk) pItem.efectoCherk = cat.efectoCherk;
      }
    }
    markCharDirty(c.id, "poisons");
    saveState(false);
    manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
    renderTab();
    return;
  }
  if(action==="set-alchemy-stage"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var axis = btn.getAttribute("data-axis"); // "progEnemigo" o "progCherk"
    var stage = btn.getAttribute("data-stage");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem){
      pItem[axis] = stage;
      if(stage === "confirmado"){
        var cat = typeof ALCHEMY_CATALOG !== "undefined" ? ALCHEMY_CATALOG.find(function(x){
          return (pItem.catalogId && x.id === pItem.catalogId) || (x.name.trim().toLowerCase() === (pItem.name||'').trim().toLowerCase());
        }) : null;
        if(cat){
          if(axis === "progEnemigo" && !pItem.efectoEnemigo && cat.efectoEnemigo) pItem.efectoEnemigo = cat.efectoEnemigo;
          if(axis === "progCherk" && !pItem.efectoCherk && cat.efectoCherk) pItem.efectoCherk = cat.efectoCherk;
        }
      }
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
      renderTab();
      var axisLabel = axis === "progEnemigo" ? "Enemigos" : "Cherk / Propio";
      showToast(pItem.name + " (" + axisLabel + "): " + getAlchemyStageLabel(stage), "info");
    }
    return;
  }
  if(action==="alchemy-mod-dosis"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var delta = parseInt(btn.getAttribute("data-delta")||"0", 10);
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem){
      var dosisAntes = num(pItem.dosis, 0);
      pItem.dosis = Math.max(0, dosisAntes + delta);
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', { dosis: pItem.dosis }, psId);
      renderTab();
      if(pItem.dosis < dosisAntes) alchemyUndoDose(c, pItem, dosisAntes - pItem.dosis, null);
    }
    return;
  }
  if(action==="alchemy-craft-single"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem){
      // Con el reloj de la partida, destilar lleva horas de juego según la rareza
      var dCur = alchemyDistillState(pItem);
      if(dCur){
        if(!dCur.ready){ showToast("'" + pItem.name + "' ya se está destilando: lista a las " + formatGameClock(dCur.until) + ".", "info", {icono:"actividad"}); return; }
        alchemyCollectDistill(c, pItem);
        return;
      }
      var nowClock = typeof getGameClockHours === "function" ? getGameClockHours() : null;
      var dHours = nowClock !== null ? getDistillHours(alchemyRarityOf(pItem)) : 0;
      var basesIdx = (c.inventory||[]).findIndex(function(it){
        var n = (it.name||'').toLowerCase();
        return n.includes("base de veneno") || n.includes("bases de veneno");
      });
      if(basesIdx !== -1 && num(c.inventory[basesIdx].qty, 1) > 0){
        c.inventory[basesIdx].qty = Math.max(0, num(c.inventory[basesIdx].qty, 1) - 1);
        var baseItem = c.inventory[basesIdx];
        if(c.inventory[basesIdx].qty === 0){ c.inventory.splice(basesIdx, 1); }
        markCharDirty(c.id, "inventory");
        if(typeof manageListItemRPC === 'function') manageListItemRPC(c, 'inventory', 'update_item', baseItem, baseItem.id);
      }
      if(dHours > 0){
        pItem.distillFrom = nowClock;
        pItem.distillUntil = nowClock + dHours;
        markCharDirty(c.id, "poisons");
        saveState(false);
        manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
        renderTab();
        showToast("Destilando '" + pItem.name + "': lista a las " + formatGameClock(pItem.distillUntil) + ".", "success", {icono:"alambique"});
        return;
      }
      pItem.dosis = num(pItem.dosis, 0) + 1;
      // Destilar deja la sustancia como Extraída en los dos ejes
      ["progEnemigo", "progCherk"].forEach(function(ax){
        if(getAlchemyStageIndex(pItem[ax]) < 2) pItem[ax] = "extraido";
      });
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', { dosis: pItem.dosis }, psId);
      renderTab();
      showToast("Destilada 1 dosis de '" + pItem.name + "'. Viales listos: " + pItem.dosis, "success", {icono:"alambique"});
    }
    return;
  }
  if(action==="alchemy-apply-weapon"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem && num(pItem.dosis, 0) > 0){
      pItem.dosis = num(pItem.dosis, 0) - 1;
      if(getAlchemyStageIndex(pItem.progEnemigo) < 3) pItem.progEnemigo = "probado";
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', { dosis: pItem.dosis }, psId);
      renderTab();
      showToast("Dosis de '" + pItem.name + "' usada en el arma. Anota qué le pasó al enemigo.", "info", {icono:"fisico"});
    }
    return;
  }
  if(action==="alchemy-consume-dose"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem && num(pItem.dosis, 0) > 0){
      pItem.dosis = num(pItem.dosis, 0) - 1;
      // Sin la rama de Cherk (pociones y ungüentos de otras fichas) cuenta en la única que se ve
      var drinkAxis = alchemyShowsCherk(c) ? "progCherk" : "progEnemigo";
      var progAntes = pItem[drinkAxis];
      if(getAlchemyStageIndex(pItem[drinkAxis]) < 3) pItem[drinkAxis] = "probado";
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', { dosis: pItem.dosis }, psId);
      renderTab();
      showToast(c.name + " se toma '" + pItem.name + "'. Anota qué notó.", "success", {icono:"escudo"});
      alchemyUndoDose(c, pItem, 1, progAntes !== pItem[drinkAxis] ? { axis: drinkAxis, val: progAntes } : null);
    }
    return;
  }
  if(action==="alchemy-open-prepare"){
    if(!c || !canEditChar(c)) return;
    alchemyPrepareId = btn.getAttribute("data-id");
    renderTab();
    return;
  }
  if(action==="alchemy-close-prepare"){
    if(btn.classList.contains("alq-sheet-bg") && e.target !== btn) return;
    alchemyPrepareId = null;
    renderTab();
    return;
  }
  if(action==="alchemy-prepare-weapon" || action==="alchemy-prepare-ammo"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(!pItem || num(pItem.dosis, 0) < 1){ alchemyPrepareId = null; renderTab(); return; }
    var uses = poisonUsesPerDose(pItem);
    var patch = {};
    var msg = "", toastIco = "fisico";
    if(action==="alchemy-prepare-weapon"){
      var wpn = (c.weapons||[]).find(function(w){ return w.id === btn.getAttribute("data-wid"); });
      if(!wpn) return;
      if(!Array.isArray(wpn.venenos)) wpn.venenos = [];
      var vEntry = wpn.venenos.find(function(v){ return v.poisonId === pItem.id; });
      if(vEntry) vEntry.cargas = Math.max(0, num(vEntry.cargas, 0)) + uses;
      else wpn.venenos.push({ poisonId: pItem.id, name: pItem.name, cargas: uses });
      patch.weapons = c.weapons;
      msg = wpn.name + " impregnada con '" + pItem.name + "': +" + uses + " cargas."; toastIco = "fisico";
    } else {
      var srcId = btn.getAttribute("data-src");
      var src = srcId ? (c.inventory||[]).find(function(it){ return it.id === srcId; }) : null;
      var made = src ? Math.min(uses, num(src.qty, 0)) : uses;
      if(made < 1) return;
      if(src) src.qty = num(src.qty, 0) - made;
      var ammoName = poisonAmmoBaseName(src ? src.name : "Dardos") + " con " + pItem.name;
      var ammo = (c.inventory||[]).find(function(it){ return it.poisonId === pItem.id && it.name === ammoName; });
      if(ammo) ammo.qty = Math.max(0, num(ammo.qty, 0)) + made;
      else {
        c.inventory = c.inventory || [];
        c.inventory.push({ id: uid(), name: ammoName, qty: made, category: (src && src.category) || "Armas", poisonId: pItem.id, poisonName: pItem.name });
      }
      patch.inventory = c.inventory;
      msg = made + " × " + ammoName + " en el inventario."; toastIco = "destreza";
    }
    pItem.dosis = num(pItem.dosis, 0) - 1;
    patch.poisons = c.poisons;
    alchemyPrepareId = null;
    markCharDirty(c.id, patch);
    saveState(false);
    if(typeof pushCharacterPatch === 'function') pushCharacterPatch(c.id, patch);
    renderTab();
    showToast(msg, "success", {icono: toastIco});
    return;
  }
  if(action==="alchemy-mod-uses"){
    if(!c || !isGM()) return;
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem){
      pItem.usosPorDosis = Math.max(1, Math.min(20, poisonUsesPerDose(pItem) + parseInt(btn.getAttribute("data-delta")||"0", 10)));
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
      renderTab();
    }
    return;
  }
  if(action==="poison-spend" || action==="poison-undo" || action==="poison-clear"){
    if(!c || !canEditChar(c)) return;
    if(action==="poison-undo" && !isGM()) return;
    var kind = btn.getAttribute("data-kind");
    var tId = btn.getAttribute("data-id");
    var psId = btn.getAttribute("data-poison");
    var delta = action==="poison-spend" ? -1 : 1;
    var patch = {};
    var label = "";
    var left = 0;
    if(kind === "weapon"){
      var wpn = (c.weapons||[]).find(function(w){ return w.id === tId; });
      var vEntry = wpn && Array.isArray(wpn.venenos) ? wpn.venenos.find(function(v){ return v.poisonId === psId; }) : null;
      if(!vEntry) return;
      if(action==="poison-clear") wpn.venenos.splice(wpn.venenos.indexOf(vEntry), 1);
      else {
        if(delta < 0 && num(vEntry.cargas, 0) < 1) return;
        vEntry.cargas = Math.max(0, num(vEntry.cargas, 0) + delta);
      }
      patch.weapons = c.weapons;
      label = wpn.name + " (" + (vEntry.name || "veneno") + ")";
      left = num(vEntry.cargas, 0);
    } else {
      var ammo = (c.inventory||[]).find(function(it){ return it.id === tId; });
      if(!ammo) return;
      if(action==="poison-clear") c.inventory.splice(c.inventory.indexOf(ammo), 1);
      else {
        if(delta < 0 && num(ammo.qty, 0) < 1) return;
        ammo.qty = Math.max(0, num(ammo.qty, 0) + delta);
      }
      patch.inventory = c.inventory;
      label = ammo.name;
      left = num(ammo.qty, 0);
    }
    // Usarlo en combate cuenta como probado en enemigos
    var pUsed = action==="poison-spend" ? (c.poisons||[]).find(function(x){ return x.id === psId; }) : null;
    if(pUsed && getAlchemyStageIndex(pUsed.progEnemigo) < 3){
      pUsed.progEnemigo = "probado";
      patch.poisons = c.poisons;
    }
    markCharDirty(c.id, patch);
    saveState(false);
    if(typeof pushCharacterPatch === 'function') pushCharacterPatch(c.id, patch);
    renderTab();
    if(action==="poison-spend") showToast(label + ": quedan " + left + ".", left > 0 ? "info" : "warning", {icono:"pocion"});
    else if(action==="poison-undo") showToast(label + ": vuelve a " + left + ".", "info");
    return;
  }
  if(action==="alchemy-gm-reveal"){
    if(!isGM()) return;
    var psId = btn.getAttribute("data-id");
    var axis = btn.getAttribute("data-axis");
    var text = btn.getAttribute("data-text");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    if(pItem){
      pItem[axis] = "confirmado";
      if(axis === "progEnemigo") pItem.efectoEnemigo = text;
      else pItem.efectoCherk = text;
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'update_item', pItem, psId);
      renderTab();
      showToast("Efecto revelado a todos los jugadores: " + text, "success", {icono:"percepcion"});
    }
    return;
  }
  if(action==="alchemy-jump-lore"){
    var lTitle = btn.getAttribute("data-lore-title");
    if(lTitle){
      state.activeTab = "mundo";
      if(typeof currentWorldSubtab !== 'undefined') currentWorldSubtab = "lore";
      if(typeof currentLoreSubtab !== 'undefined') currentLoreSubtab = "objetos";
      if(typeof loreSearch !== 'undefined') loreSearch = lTitle.replace(/^(Veneno|Poción|Ungüento):\s*/i, '').trim();
      renderTabbar();
      renderTab();
    }
    return;
  }
  if(action==="alchemy-roll-herbalism"){
    var cd = parseInt(btn.getAttribute("data-cd")||"10", 10);
    var psId = btn.getAttribute("data-id");
    var pItem = (c.poisons||[]).find(function(x){ return x.id === psId; });
    var sName = pItem ? pItem.name : "Sustancia";
    if(typeof openBg3DiceRoll === "function"){
      openBg3DiceRoll("Extracción: " + sName, "herboristeria", c, cd);
    } else {
      var mod = num(c.skillBonus && c.skillBonus.herboristeria, 0);
      var d20 = rollDie(20);
      var total = d20 + mod;
      showToast("Extracción de " + sName + ": d20(" + d20 + ") + " + mod + " = " + total + (total >= cd ? " (¡Éxito! CD " + cd + ")" : " (Fallo, CD " + cd + ")"), total >= cd ? "success" : "warning", {icono:"d20"});
    }
    return;
  }
  if(action==="open-alchemy-catalog-modal"){
    if(typeof openAlchemyCatalogModal === "function") openAlchemyCatalogModal(c);
    return;
  }
  if(action==="alchemy-modal-filter-type"){
    alchemyModalFilterType = btn.getAttribute("data-val") || "Todos";
    var pParent = btn.parentElement;
    if(pParent){
      pParent.querySelectorAll(".f-pill").forEach(function(b){ b.classList.remove("active"); });
      btn.classList.add("active");
    }
    var cList = document.getElementById("alchemyModalListContainer");
    if(cList && typeof renderAlchemyCatalogModalList === "function") cList.innerHTML = renderAlchemyCatalogModalList(c);
    return;
  }
  if(action==="add-from-alchemy-catalog"){
    if(!c || !canEditChar(c)) return;
    var sId = btn.getAttribute("data-subst-id");
    var cat = typeof ALCHEMY_CATALOG !== "undefined" ? ALCHEMY_CATALOG.find(function(x){ return x.id === sId; }) : null;
    if(cat){
      c.poisons = c.poisons || [];
      var newP = {
        id: uid(),
        catalogId: cat.id,
        name: cat.name,
        type: cat.type,
        rarity: cat.rarity,
        terrain: cat.terrain,
        rawMaterial: cat.rawMaterial,
        dosis: 1,
        materiaPrimaQty: 0,
        progEnemigo: isGM() ? "confirmado" : "identificado",
        progCherk: isGM() ? "confirmado" : "desconocido",
        efectoEnemigo: (isGM() && cat.efectoEnemigo) || "",
        efectoCherk: (isGM() && cat.efectoCherk) || "",
        notasInvestigacion: "",
        custom: false
      };
      c.poisons.unshift(newP);
      markCharDirty(c.id, "poisons");
      saveState(false);
      manageListItemRPC(c, 'poisons', 'add', newP);
      closeModals();
      renderTab();
      enfocarNuevo(newP.id, "Añadida al laboratorio: " + cat.name);
    }
    return;
  }
  if(action==="add-poison"){
    if(!c || !canEditChar(c)) return;
    if(!c.poisons) c.poisons = [];
    var newPs = {
      id: uid(),
      catalogId: null,
      name: "Nueva Fórmula Artesanal",
      type: "Veneno",
      rarity: "Común",
      dosis: 1,
      materiaPrimaQty: 0,
      progEnemigo: "identificado",
      progCherk: "desconocido",
      efectoEnemigo: "",
      efectoCherk: "",
      notasInvestigacion: "",
      custom: true
    };
    c.poisons.unshift(newPs);
    markCharDirty(c.id, "poisons");
    saveState(false);
    renderTab();
    enfocarNuevo(newPs.id, "Fórmula creada");
    manageListItemRPC(c, 'poisons', 'add', newPs);
    showToast("Fórmula artesanal añadida al grimorio", "info");
    return;
  }
  if(action==="del-poison"){
    if(!c || !canEditChar(c)) return;
    var psId = btn.getAttribute("data-id");
    c.poisons = (c.poisons || []).filter(function(p){ return p.id !== psId; });
    markCharDirty(c.id, "poisons");
    saveState(false);
    renderTab();
    manageListItemRPC(c, 'poisons', 'remove', null, psId);
    showToast("Fórmula eliminada de la ficha", "info");
    return;
  }
  if(action==="add-passiveNeg"){ if(!c || !canEditChar(c)) return; c.passivesNeg = c.passivesNeg || []; var newPn = {id:uid(),text:""}; c.passivesNeg.push(newPn); renderTab(); manageListItemRPC(c, 'passivesNeg', 'add', newPn); return; }
  if(action==="del-passiveNeg"){ if(!c || !canEditChar(c)) return; var pnId = btn.getAttribute("data-id"); c.passivesNeg = (c.passivesNeg || []).filter(function(p){return p.id!==pnId;}); renderTab(); manageListItemRPC(c, 'passivesNeg', 'remove', null, pnId); return; }
  if(action==="add-passivePos"){ if(!c || !canEditChar(c)) return; c.passivesPos = c.passivesPos || []; var newPp = {id:uid(),text:""}; c.passivesPos.push(newPp); renderTab(); manageListItemRPC(c, 'passivesPos', 'add', newPp); return; }
  if(action==="del-passivePos"){ if(!c || !canEditChar(c)) return; var ppId = btn.getAttribute("data-id"); c.passivesPos = (c.passivesPos || []).filter(function(p){return p.id!==ppId;}); renderTab(); manageListItemRPC(c, 'passivesPos', 'remove', null, ppId); return; }
  if(action==="add-goddess"){ if(!c || !canEditChar(c)) return; c.goddessTable = c.goddessTable || []; var newGd = {id:uid(),nombre:"",gustos:"",disgustos:""}; c.goddessTable.push(newGd); renderTab(); manageListItemRPC(c, 'goddessTable', 'add', newGd); return; }
  if(action==="del-goddess"){ if(!c || !canEditChar(c)) return; var gdId = btn.getAttribute("data-id"); c.goddessTable = (c.goddessTable || []).filter(function(g){return g.id!==gdId;}); renderTab(); manageListItemRPC(c, 'goddessTable', 'remove', null, gdId); return; }
  if(action==="money-amount"){
    var mAmt = parseInt(btn.getAttribute("data-val"), 10);
    if([1, 5, 10, 25].indexOf(mAmt) < 0) return;
    moneyStepSel = mAmt;
    document.querySelectorAll('[data-action="money-amount"]').forEach(function(b2){
      var on = b2 === btn;
      b2.classList.toggle("active", on);
      b2.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll('[data-action="money-step"]').forEach(function(b2){
      var neg = parseInt(b2.getAttribute("data-delta"), 10) < 0;
      b2.setAttribute("data-delta", (neg ? "-" : "") + mAmt);
      b2.textContent = (neg ? "−" : "+") + mAmt;
    });
    return;
  }
  if(action==="money-step"){
    if(!c || !canEditChar(c)) return;
    var mPart = btn.getAttribute("data-part");
    if(mPart !== "plata" && mPart !== "gremio") mPart = "oro";
    pasoDinero(c, mPart, parseInt(btn.getAttribute("data-delta"), 10) || 0);
    return;
  }
  if(action==="add-training"){
    if(!c || !canEditChar(c)) return;
    c.trainings = c.trainings || [];
    var newTr = {
      id: uid(),
      name: "Nuevo Entrenamiento",
      category: "skill",
      notes: "",
      type: "existing",
      sides: 10,
      targetGoal: 20,
      targetStat: "+10 PV",
      linkedType: "",
      linkedId: "",
      narrativePercentage: 0,
      narrativeNotes: "",
      milestones: [],
      rolls: [],
      points: 0,
      createdAt: Date.now()
    };
    c.trainings.push(newTr);
    c._lastLocalEdit = Date.now();
    markCharDirty(c.id);
    saveState(false);
    renderTab();
    enfocarNuevo(newTr.id, "Entrenamiento creado");
    return;
  }
  if(action==="del-training"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    var name = tr ? tr.name : "este entrenamiento";
    confirmarQuitar(name, "Se perderá su historial de tiradas y progreso acumulado.").then(function(ok){ if(ok){
      c.trainings = (c.trainings || []).filter(function(x){ return x.id !== trId; });
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }});
    return;
  }
  if(action==="set-training-category"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id") || (btn.closest("[data-id]") && btn.closest("[data-id]").getAttribute("data-id"));
    var newCat = btn.value || btn.getAttribute("data-cat");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr && newCat){
      tr.category = newCat;
      if(newCat === "unlock"){
        tr.sides = 20;
        tr.type = "new";
      } else if(newCat === "skill"){
        tr.sides = 10;
        tr.type = "existing";
      } else if(newCat === "combat"){
        tr.sides = 10;
        tr.type = "existing";
        if(!tr.targetGoal) tr.targetGoal = 20;
        if(!tr.targetStat) tr.targetStat = "+10 PV";
      } else if(newCat === "spell_summon"){
        tr.sides = 10;
        tr.type = "existing";
      } else if(newCat === "narrative"){
        tr.sides = 20;
        tr.type = "new";
      }
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }
    return;
  }
  if(action==="set-training-linked"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id") || (btn.closest("[data-id]") && btn.closest("[data-id]").getAttribute("data-id"));
    var val = btn.value;
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr){
      if(!val){
        tr.linkedType = "";
        tr.linkedId = "";
      } else if(val.startsWith("spell:")){
        tr.linkedType = "spell";
        tr.linkedId = val.replace("spell:", "");
        var foundSpell = (c.spells || []).find(function(s){ return s.id === tr.linkedId; });
        if(foundSpell && (!tr.name || tr.name === "Nuevo Entrenamiento" || tr.name.startsWith("Maestría:"))){
          tr.name = "Maestría: " + foundSpell.name;
        }
      } else if(val.startsWith("summon:")){
        tr.linkedType = "summon";
        tr.linkedId = val.replace("summon:", "");
        var foundSummon = (c.summons || []).find(function(s){ return s.id === tr.linkedId; });
        if(foundSummon && (!tr.name || tr.name === "Nuevo Entrenamiento" || tr.name.startsWith("Entrenar:"))){
          tr.name = "Entrenar: " + foundSummon.name;
        }
      } else if(val.startsWith("stat:")){
        var statKey = val.replace("stat:", "");
        var statLabels = {
          pv: "+10 PV",
          mana: "+5 Maná",
          defensa: "+1 Defensa",
          iniciativa: "+1 Iniciativa",
          fisico: "+1 Físico",
          destreza: "+1 Destreza",
          inteligencia: "+1 Inteligencia",
          percepcion: "+1 Percepción",
          carisma: "+1 Carisma"
        };
        tr.linkedType = "stat";
        tr.linkedId = val;
        tr.targetStat = statLabels[statKey] || val;
        if(!tr.name || tr.name === "Nuevo Entrenamiento" || tr.name.startsWith("Mejora:")){
          tr.name = "Mejora: " + tr.targetStat;
        }
      } else if(val.startsWith("skill:")){
        var skId = val.replace("skill:", "");
        tr.linkedType = "skill";
        tr.linkedId = skId;
        var skDef = (typeof SKILL_DEFS !== "undefined" ? SKILL_DEFS : []).find(function(s){ return s.id === skId; });
        if(skDef && (!tr.name || tr.name === "Nuevo Entrenamiento" || tr.name.startsWith("Entrenar:"))){
          tr.name = "Entrenar: " + skDef.name;
        }
      } else if(val === "custom"){
        tr.linkedType = "custom";
        tr.linkedId = "";
      }
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }
    return;
  }
  if(action==="set-training-type"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id");
    var newType = btn.getAttribute("data-type");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr && tr.type !== newType){
      tr.type = newType;
      tr.sides = newType === "new" ? 20 : 10;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }
    return;
  }
  if(action==="add-milestone"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr){
      tr.milestones = tr.milestones || [];
      tr.milestones.push({ id: uid(), text: "Nueva etapa o descubrimiento...", done: false });
      var doneCount = tr.milestones.filter(function(x){ return x.done; }).length;
      tr.narrativePercentage = Math.round((doneCount / tr.milestones.length) * 100);
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }
    return;
  }
  if(action==="toggle-milestone"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-training-id");
    var mId = btn.getAttribute("data-milestone-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr && tr.milestones){
      var m = tr.milestones.find(function(x){ return x.id === mId; });
      if(m){
        m.done = !m.done;
        var doneCount = tr.milestones.filter(function(x){ return x.done; }).length;
        tr.narrativePercentage = Math.round((doneCount / tr.milestones.length) * 100);
        c._lastLocalEdit = Date.now();
        markCharDirty(c.id);
        saveState(false);
        renderTab();
      }
    }
    return;
  }
  if(action==="del-milestone"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-training-id");
    var mId = btn.getAttribute("data-milestone-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr && tr.milestones){
      tr.milestones = tr.milestones.filter(function(x){ return x.id !== mId; });
      var doneCount = tr.milestones.filter(function(x){ return x.done; }).length;
      tr.narrativePercentage = tr.milestones.length ? Math.round((doneCount / tr.milestones.length) * 100) : 0;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
    }
    return;
  }
  if(action==="roll-training"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(!tr) return;
    if(typeof isLegacyAttrTraining === "function" && isLegacyAttrTraining(tr)){ showToast("Los atributos no se entrenan: este entrenamiento es antiguo y no cuenta.", "warning"); return; }

    var sides = tr.sides || (tr.type === "new" ? 20 : 10);
    tr.sides = sides;
    var trChar = c;

    // El dado que se ve en la ventana es el que cuenta: una sola tirada y una sola entrada en el historial
    openBg3RollModal({
      title: "Entrenar: " + (tr.name || "Habilidad"),
      subtitle: "Tirada de Esfuerzo (d" + sides + ")",
      sides: sides,
      mode: "normal",
      modifiers: [],
      charName: trChar.name || "Aventurero",
      charId: trChar.db_id || null,
      onLanded: function(info){
        var res = trainingRollResult(tr, info.natural, sides);
        tr.rolls = tr.rolls || [];
        tr.rolls.push({ id: uid(), roll: info.natural, sides: sides, pts: res.delta, ts: Date.now() });
        tr.points = tr.rolls.reduce(function(sum, r){ return sum + (r.pts || 0); }, 0);
        trChar._lastLocalEdit = Date.now();
        markCharDirty(trChar.id);
        saveState(false);
        if(state.activeTab === "entrenamiento") renderTab();
        return { isCrit: res.isCrit, isFumble: res.isFumble, formulaSuffix: "Esfuerzo: " + res.ptsText };
      }
    });
    return;
  }
  if(action==="add-manual-training-roll"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(!tr) return;
    if(typeof isLegacyAttrTraining === "function" && isLegacyAttrTraining(tr)){ showToast("Los atributos no se entrenan: este entrenamiento es antiguo y no cuenta.", "warning"); return; }

    var input = document.querySelector('input[data-manual-for="' + trId + '"]');
    if(!input) return;

    var val = parseInt(input.value, 10);
    var sides = tr.sides || (tr.type === "new" ? 20 : 10);
    tr.sides = sides;

    if(isNaN(val) || val < 1 || val > sides){
      showToast("Por favor, introduce un número válido entre 1 y " + sides + " (d" + sides + ")", "warning");
      input.focus();
      return;
    }

    var res = trainingRollResult(tr, val, sides);
    var delta = res.delta;
    var isCrit = res.isCrit;
    var isFumble = res.isFumble;

    tr.rolls = tr.rolls || [];
    var rollEntry = {
      id: uid(),
      roll: val,
      sides: sides,
      pts: delta,
      manual: true,
      ts: Date.now()
    };
    tr.rolls.push(rollEntry);
    tr.points = tr.rolls.reduce(function(sum, r){ return sum + (r.pts || 0); }, 0);

    c._lastLocalEdit = Date.now();
    markCharDirty(c.id);
    saveState(false);

    var ptsText = (delta >= 0 ? "+" + delta : delta) + " pto" + (Math.abs(delta) === 1 ? "" : "s");
    showToast("Tirada manual registrada: " + val + " en d" + sides + " (" + ptsText + ")", isCrit ? "success" : (isFumble ? "error" : "info"));

    if(isCrit) playDiceAudio("crit");
    else if(isFumble) playDiceAudio("fumble");
    else playDiceAudio("roll");

    state.rollLog.unshift({
      id: uid(),
      charName: c.name || "Aventurero",
      label: "Entrenar (Manual): " + (tr.name || "Habilidad") + " (d" + sides + ")",
      total: val,
      formulaText: "Esfuerzo: " + ptsText,
      ts: Date.now()
    });
    if(state.rollLog.length > 20) state.rollLog.length = 20;

    broadcastDiceRoll({
      id: uid(),
      charName: c.name || "Aventurero",
      label: "Entrenar (Manual): " + (tr.name || "Habilidad") + " (d" + sides + ")",
      total: val,
      formulaText: "Esfuerzo: " + ptsText,
      isCrit: isCrit,
      isFumble: isFumble,
      ts: Date.now()
    });

    renderTab();
    return;
  }
  if(action==="undo-training-roll"){
    if(!c || !canEditChar(c)) return;
    var trId = btn.getAttribute("data-training-id");
    var rollId = btn.getAttribute("data-roll-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr && tr.rolls){
      tr.rolls = tr.rolls.filter(function(r){ return r.id !== rollId; });
      tr.points = tr.rolls.reduce(function(sum, r){ return sum + (r.pts || 0); }, 0);
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      renderTab();
      showToast("Tirada eliminada", "info");
    }
    return;
  }
  if(action==="set-training-goal"){
    if(!isGM() || !c) return;
    if(e.type !== "change" && e.type !== "input") return;
    var trId = btn.getAttribute("data-id");
    var tr = (c.trainings || []).find(function(x){ return x.id === trId; });
    if(tr){
      var newGoal = Math.max(1, parseInt(btn.value, 10) || 100);
      tr.targetGoal = newGoal;
      c._lastLocalEdit = Date.now();
      markCharDirty(c.id);
      saveState(false);
      pushCharacterById(c.id);
      if(e.type === "change"){
        renderTab();
        showToast("Hito secreto actualizado a " + newGoal + " puntos", "info");
      }
    }
    return;
  }
  if(action==="toggle-bestiary-visibility"){
    if(!isGM()) return;
    var bid = btn.getAttribute("data-id");
    var b = (state.bestiary||[]).find(function(x){return x.id===bid;});
    if(b){ b.visible = b.visible===false ? true : false; saveState(true); pushSharedData(); renderTab(); }
    return;
  }
  if(action==="toggle-bestiary-mountable"){
    if(!isGM()) return;
    var bid = btn.getAttribute("data-id");
    var b = (state.bestiary||[]).find(function(x){return x.id===bid;});
    if(b){
      b.montable = !b.montable;
      saveState(true);
      pushSharedData();
      renderTab();
      showToast(b.nombre + (b.montable ? " marcada como montura" : " marcada como no montable"), "info");
    }
    return;
  }
  if(action==="set-bestiary-rarity"){
    bestiaryRarityFilter = btn.getAttribute("data-val") || "Todos";
    renderTab();
    return;
  }
  if(action==="set-bestiary-mount"){
    bestiaryMountFilter = btn.getAttribute("data-val") || "Todos";
    renderTab();
    return;
  }
  if(action==="roll-tame"){
    var creatureName = btn.getAttribute("data-name") || "Criatura";
    var diff = parseInt(btn.getAttribute("data-diff"), 10) || 3;
    var faunaDef = SKILL_DEFS.find(function(s){ return s.id === "fauna"; });
    var cabalgarDef = SKILL_DEFS.find(function(s){ return s.id === "cabalgar"; });
    var faunaTotal = faunaDef ? skillTotal(faunaDef, c) : 0;
    var cabalgarTotal = cabalgarDef ? skillTotal(cabalgarDef, c) : 0;
    var carismaVal = (c.attrs && c.attrs.carisma) ? num(c.attrs.carisma, 0) : 0;
    var bestBonus = Math.max(faunaTotal, cabalgarTotal, carismaVal);
    var chosenStat = bestBonus === faunaTotal ? "Fauna" : (bestBonus === cabalgarTotal ? "Cabalgar" : "Carisma");

    var d = rollDie(10);
    var total = d + bestBonus;
    var isSuccess = total >= diff;
    var formula = "1d10 (" + d + ") + " + chosenStat + " (" + bestBonus + ") vs Dif. " + diff;
    var rollItem = {
      id: uid(),
      charName: c.name,
      label: "Doma (" + creatureName + ")" + (isSuccess ? " ÉXITO" : " FALLO"),
      total: total,
      formulaText: formula,
      isCrit: d === 10,
      isFumble: d === 1,
      ts: Date.now(),
      charId: c.db_id || null,
      kind: "tame",
      sides: 10,
      qty: 1,
      dice: [d],
      modifier: bestBonus,
      dc: diff,
      success: isSuccess
    };
    state.rollLog.unshift(rollItem);
    if(state.rollLog.length > 20) state.rollLog.length = 20;
    saveState();
    broadcastDiceRoll(rollItem);
    showToast((isSuccess ? "¡Éxito domando a " : "Fallo al domar a ") + creatureName + " (Total: " + total + " vs Dif " + diff + ")", isSuccess ? "success" : "warning");
    if(state.activeTab === "bestiario" || state.activeTab === "combate") renderTab();
    return;
  }
  if(action==="pick-beast-mov"){
    var bid = btn.getAttribute("data-id");
    openBeastMobilityModal(bid);
    return;
  }
  if(action==="pick-summon-mov"){
    if(!c || !canEditChar(c)) return;
    var sid = btn.getAttribute("data-id");
    openBeastMobilityModal(sid, true);
    return;
  }
  if(action==="add-bestiary"){
    if(!isGM()) return;
    var newBe = {
      id: uid(),
      nombre: "Nueva Criatura",
      continente: "Todos",
      rarity: "Común",
      montable: false,
      casillasMovimiento: "8",
      doma: "3",
      vida: "",
      defensa: "",
      absorcion: "",
      dano: "",
      movilidad: "",
      habilidades: "",
      visible: true
    };
    state.bestiary.push(newBe);
    saveState(true);
    pushSharedData();
    renderTab();
    enfocarNuevo(newBe.id, "Criatura creada");
    return;
  }
  if(action==="del-bestiary"){
    if(!isGM()) return;
    var bId = btn.getAttribute("data-id");
    var bIt = (state.bestiary||[]).find(function(b){ return b.id === bId; });
    confirmarQuitar(bIt ? bIt.name : "esta criatura", "").then(function(ok){ if(!ok) return;
    state.bestiary = (state.bestiary||[]).filter(function(b){ return b.id !== bId; });
      saveState(true);
      pushSharedData();
      if(supabaseClient){
        supabaseClient.from('bestiary').delete().eq('id', bId).then(function(res){
          if(res.error) console.warn("Supabase bestiary delete:", res.error);
        }).catch(function(){});
      }
    renderTab();
    });
    return;
  }
  if(action==="toggle-lore-visibility"){
    if(!isGM()) return;
    var lcat = btn.getAttribute("data-cat");
    var lid = btn.getAttribute("data-id");
    var li = (state.lore[lcat]||[]).find(function(x){return x.id===lid;});
    if(li){ li.visible = li.visible===false ? true : false; saveState(true); pushSharedData(); renderTab(); }
    return;
  }
  if(action==="open-lore-modal"){
    if(!isGM()) return;
    openLoreModal(btn.getAttribute("data-cat"));
    return;
  }
  if(action==="del-lore"){
    if(!isGM()) return;
    var cat2 = btn.getAttribute("data-cat");
    var loreId = btn.getAttribute("data-id");
    var loreIt = (state.lore[cat2] || []).find(function(x){return x.id===loreId;});
    confirmarQuitar(loreIt ? loreIt.title : "esta entrada", "").then(function(ok){ if(ok){
      state.lore[cat2] = state.lore[cat2].filter(function(x){return x.id!==loreId;});
      saveState(true); pushSharedData(); renderTab();
      showToast("Entrada eliminada", "info");
    }});
    return;
  }
  if(action==="toggle-weapon-edit"){
    var weId = btn.getAttribute("data-id");
    weaponEditIds[weId] = !weaponEditIds[weId];
    renderTab();
    return;
  }
  if(action==="toggle-lore-edit"){
    var leId = btn.getAttribute("data-id");
    state._loreEdit = state._loreEdit || {};
    state._loreEdit[leId] = !state._loreEdit[leId];
    renderTab();
    return;
  }

  if(action==="sync-map-now"){ pullMapFromSupabase(); showToast("Mapas sincronizados con la nube", "success"); return; }
  if(action==="switch-map"){ state.activeMapId = btn.getAttribute("data-id"); renderTab(); return; }
  if(action==="toggle-map-pins-all"){
    state._mapPinFilter = state._mapPinFilter || { hiddenTypes: {}, hideAll: false };
    state._mapPinFilter.hideAll = !state._mapPinFilter.hideAll;
    renderTab();
    showToast(state._mapPinFilter.hideAll ? "Marcadores ocultados" : "Marcadores visibles", "info");
    return;
  }
  if(action==="toggle-map-pin-filter"){
    var typeId = btn.getAttribute("data-type-id");
    if(typeId){
      state._mapPinFilter = state._mapPinFilter || { hiddenTypes: {}, hideAll: false };
      state._mapPinFilter.hiddenTypes = state._mapPinFilter.hiddenTypes || {};
      state._mapPinFilter.hiddenTypes[typeId] = !state._mapPinFilter.hiddenTypes[typeId];
      renderTab();
    }
    return;
  }
  if(action==="reset-map-pin-filter"){
    state._mapPinFilter = { hiddenTypes: {}, hideAll: false };
    renderTab();
    showToast("Filtros de marcadores restablecidos", "info");
    return;
  }
  if(action==="add-new-map-url"){
    if(!isGM() && currentUser) return;
    var mn = prompt("Nombre del nuevo mapa (ej: Mazmorra, Ciudad, Continente):");
    if(!mn) return;
    var mUrl = prompt("Enlace o URL de la imagen (de GitHub, Imgur, web, etc.):");
    if(mUrl !== null){
      var nMap = { id: uid(), name: mn.trim(), image: mUrl.trim() || null, markers: [] };
      state.maps = state.maps || [];
      state.maps.push(nMap);
      state.activeMapId = nMap.id;
      saveState(true);
      pushMapsData();
      renderTab();
      showToast("Nuevo mapa creado: " + nMap.name, "success");
    }
    return;
  }
  if(action==="add-new-map-file"){
    if(!isGM() && currentUser) return;
    var mn2 = prompt("Nombre del nuevo mapa (ej: Mazmorra, Ciudad, Continente):");
    if(!mn2) return;
    pendingNewMapName = mn2.trim();
    document.getElementById("mapFileInput").click();
    return;
  }
  if(action==="delete-map"){
    if(!isGM() && currentUser) return;
    var targetMap = (state.maps||[]).find(function(m){return m.id===state.activeMapId;});
    if(!targetMap) return;
    var mName = targetMap.name || "este mapa";
    var mCount = (targetMap.markers||[]).length;
    var confirmMsg = "¿Eliminar definitivamente el mapa \"" + mName + "\"" + (mCount > 0 ? " con sus " + mCount + " marcador(es)?" : "?");
    if(btn._confirmado || confirm(confirmMsg)){
      state.maps = (state.maps||[]).filter(function(m){return m.id!==targetMap.id;});
      if(!state.maps.length){
        var defaultM = { id:"world_main", name:"Mapa de Campaña", image:null, markers:[] };
        state.maps.push(defaultM);
      }
      state.activeMapId = state.maps[0].id;
      saveState(true);
      pushMapsData();
      renderTab();
      showToast("Mapa \"" + mName + "\" eliminado", "info");
    }
    return;
  }
  if(action==="upload-map"){
    if(!isGM() && currentUser) return;
    pendingNewMapName = null;
    document.getElementById("mapFileInput").click();
    return;
  }
  if(action==="url-map"){
    if(!isGM() && currentUser) return;
    var curMUrl = (state.maps||[]).find(function(m){return m.id===state.activeMapId;});
    if(curMUrl){
      var prevMapImg = curMUrl.image || "";
      var mLink = prompt("Introduce el enlace de la imagen para \"" + curMUrl.name + "\":", prevMapImg.startsWith("data:")?"":prevMapImg);
      if(mLink !== null){
        curMUrl.image = mLink.trim() || null;
        saveState(true);
        pushMapsData();
        renderTab();
        showToast("Foto del mapa actualizada", "info");
      }
    }
    return;
  }
  if(action==="remove-map"){
    if(!isGM() && currentUser) return;
    var curM = (state.maps||[]).find(function(m){return m.id===state.activeMapId;});
    if(curM){
      curM.image = null;
      saveState(true);
      pushMapsData();
      renderTab();
      showToast("Foto quitada del mapa", "info");
    }
    return;
  }
  if(action==="map-click"){
    var curM2 = (state.maps||[]).find(function(m){return m.id===state.activeMapId;});
    var imgEl = btn.querySelector("img");
    if(curM2 && imgEl){
      var r = imgEl.getBoundingClientRect();
      var px = ((e.clientX - r.left)/r.width*100).toFixed(2);
      var py = ((e.clientY - r.top)/r.height*100).toFixed(2);
      openPinModal(curM2, px, py, null, "map", curM2.id);
    }
    return;
  }
  if(action==="edit-pin"){
    var curM3 = (state.maps||[]).find(function(m){return m.id===state.activeMapId;});
    if(curM3) openPinModal(curM3, null, null, btn.getAttribute("data-id"), "map", curM3.id);
    return;
  }

  // === MARCADORES EN PLANO DE MISIÓN Y TARJETAS DE MISIÓN ===
  if(action==="quest-map-click"){
    var qm = state.questMap;
    var imgElQm = btn.querySelector("img");
    if(qm && imgElQm){
      var rQm = imgElQm.getBoundingClientRect();
      var pxQm = Math.max(0, Math.min(100, ((e.clientX - rQm.left)/rQm.width*100))).toFixed(2);
      var pyQm = Math.max(0, Math.min(100, ((e.clientY - rQm.top)/rQm.height*100))).toFixed(2);
      openPinModal(qm, pxQm, pyQm, null, "questMap");
    }
    return;
  }
  if(action==="edit-quest-map-pin"){
    var qm2 = state.questMap;
    var pidQm = btn.getAttribute("data-id");
    if(qm2 && pidQm){
      openPinModal(qm2, null, null, pidQm, "questMap");
    }
    return;
  }
  if(action==="quest-card-map-click"){
    var qid = btn.getAttribute("data-quest-id");
    var quest = (state.quests || []).find(function(q){ return q.id === qid; });
    var imgElQc = btn.querySelector("img");
    if(quest && imgElQc){
      var rQc = imgElQc.getBoundingClientRect();
      var pxQc = Math.max(0, Math.min(100, ((e.clientX - rQc.left)/rQc.width*100))).toFixed(2);
      var pyQc = Math.max(0, Math.min(100, ((e.clientY - rQc.top)/rQc.height*100))).toFixed(2);
      openPinModal(quest, pxQc, pyQc, null, "questCard", quest.id);
    }
    return;
  }
  if(action==="edit-quest-card-pin"){
    var qid2 = btn.getAttribute("data-quest-id");
    var pidQc = btn.getAttribute("data-id");
    var quest2 = (state.quests || []).find(function(q){ return q.id === qid2; });
    if(quest2 && pidQc){
      openPinModal(quest2, null, null, pidQc, "questCard", quest2.id);
    }
    return;
  }
  if(action==="toggle-quest-map-pins-all"){
    state.questMapFilter = state.questMapFilter || { hideAll: false, hiddenTypes: {} };
    state.questMapFilter.hideAll = !state.questMapFilter.hideAll;
    renderTab();
    showToast(state.questMapFilter.hideAll ? "Marcadores de misión ocultados" : "Marcadores de misión visibles", "info");
    return;
  }
  if(action==="toggle-quest-map-pin-filter"){
    var typeIdQm = btn.getAttribute("data-type-id");
    if(typeIdQm){
      state.questMapFilter = state.questMapFilter || { hideAll: false, hiddenTypes: {} };
      state.questMapFilter.hiddenTypes = state.questMapFilter.hiddenTypes || {};
      state.questMapFilter.hiddenTypes[typeIdQm] = !state.questMapFilter.hiddenTypes[typeIdQm];
      renderTab();
    }
    return;
  }
  if(action==="reset-quest-map-pin-filter"){
    state.questMapFilter = { hideAll: false, hiddenTypes: {} };
    renderTab();
    showToast("Filtros de plano de misión restablecidos", "info");
    return;
  }

  if(action==="upload-bestiary-img"){
    if(!isGM() && currentUser) return;
    pendingBestiaryId = btn.getAttribute("data-id");
    var bFileEl = document.getElementById("bestiaryFileInput");
    if(bFileEl) bFileEl.click();
    return;
  }
  if(action==="url-bestiary-img"){
    if(!isGM() && currentUser) return;
    var bid = btn.getAttribute("data-id");
    var beast = (state.bestiary||[]).find(function(x){return x.id===bid;});
    if(beast){
      var prevBImg = beast.image || "";
      var bLink = prompt("Introduce el enlace de la criatura (de GitHub, Imgur, web, etc.):", prevBImg.startsWith("data:")?"":prevBImg);
      if(bLink !== null){
        beast.image = bLink.trim() || null;
        saveState(true); pushSharedData(); renderTab();
        showToast(beast.image ? "Imagen de criatura asignada" : "Imagen quitada", "info");
      }
    }
    return;
  }
  if(action==="remove-bestiary-img"){
    if(!isGM() && currentUser) return;
    var bid2 = btn.getAttribute("data-id");
    var beast2 = (state.bestiary||[]).find(function(x){return x.id===bid2;});
    if(beast2){
      beast2.image = null;
      saveState(true); pushSharedData(); renderTab();
      showToast("Imagen de criatura eliminada", "info");
    }
    return;
  }

  // === ACCIONES DE LA PESTAÑA MISIÓN (ESTILO BALDUR'S GATE 3 / D&D) ===
  if(action==="toggle-new-quest-form"){
    if(!isGM() && currentUser) return;
    state._showNewQuestForm = !state._showNewQuestForm;
    renderTab();
    return;
  }
  if(action==="filter-quest-type"){
    var filterVal = btn.getAttribute("data-filter") || "all";
    state.questTypeFilter = filterVal;
    saveQuestView();
    renderTab();
    return;
  }
  if(action==="filter-quest-status"){
    state.questStatusFilter = btn.getAttribute("data-filter") || "activa";
    state.questOpenId = null;
    saveQuestView();
    renderTab();
    return;
  }
  if(action==="toggle-quest-open"){
    var qidOpen = btn.getAttribute("data-id");
    state.questOpenId = state.questOpenId === qidOpen ? null : qidOpen;
    renderTab();
    return;
  }
  if(action==="clear-quest-search"){
    state.questSearch = "";
    renderTab();
    return;
  }
  if(action==="quest-complete" || action==="quest-reopen"){
    if(!isGM() && currentUser) return;
    var qObjDone = (state.quests||[]).find(function(q){ return q.id === btn.getAttribute("data-id"); });
    if(qObjDone){
      var toDone = action==="quest-complete";
      setQuestStatus(qObjDone, toDone ? "completada" : "activa");
      state.questOpenId = null;
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
      showToast(toDone ? "Misión completada" : "Misión reabierta", "info");
    }
    return;
  }
  if(action==="submit-new-quest"){
    if(!isGM() && currentUser) return;
    var titleEl = document.getElementById("newQuestTitle");
    var title = titleEl ? titleEl.value.trim() : "";
    if(!title){
      showToast("Introduce un título para la misión", "warning");
      if(titleEl) titleEl.focus();
      return;
    }
    var typeEl = document.querySelector('input[name="newQuestType"]:checked') || document.getElementById("newQuestType");
    var qType = typeEl ? typeEl.value : "principal";
    var locEl = document.getElementById("newQuestLocation");
    var rewardEl = document.getElementById("newQuestReward");
    var descEl = document.getElementById("newQuestDesc");
    var imgEl = document.getElementById("newQuestImage");
    var qImage = imgEl ? imgEl.value.trim() : "";

    state.quests = state.quests || [];
    var newQu = {
      id: uid(),
      title: title,
      type: qType,
      category: qType,
      location: locEl ? locEl.value.trim() : "",
      reward: rewardEl ? rewardEl.value.trim() : "",
      desc: descEl ? descEl.value.trim() : "",
      image: qImage || null,
      status: "activa",
      tasks: []
    };
    state.quests.push(newQu);

    state._showNewQuestForm = false;
    saveState(true);
    pushSharedData({ quests: state.quests });
    renderTab();
    enfocarNuevo(newQu.id, "Misión creada: " + title);
    return;
  }
  if(action==="set-quest-type"){
    if(!isGM() && currentUser) return;
    var qidType = btn.getAttribute("data-id");
    var newType = btn.value;
    var qObjType = (state.quests||[]).find(function(q){ return q.id === qidType; });
    if(qObjType){
      qObjType.type = newType;
      qObjType.category = newType;
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
      showToast("Tipo de misión actualizado a " + (newType==="principal" ? "Principal" : "Secundaria"), "info");
    }
    return;
  }
  if(action==="toggle-quest-house"){
    if(!isGM() && currentUser) return;
    var qidHouse = btn.getAttribute("data-id");
    var qObjHouse = (state.quests||[]).find(function(q){ return q.id === qidHouse; });
    if(qObjHouse){
      qObjHouse.house = qObjHouse.house === true ? false : true;
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
      showToast(qObjHouse.house ? "Misión marcada como Casa" : "Misión desmarcada de Casa", "info");
    }
    return;
  }
  if(action==="set-quest-status"){
    if(!isGM() && currentUser) return;
    var qidStatus = btn.getAttribute("data-id");
    var newStatus = btn.value;
    var qObjStatus = (state.quests||[]).find(function(q){ return q.id === qidStatus; });
    if(qObjStatus){
      setQuestStatus(qObjStatus, newStatus);
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
      showToast("Estado actualizado a " + newStatus, "info");
    }
    return;
  }
  if(action==="add-quest"){
    if(!isGM() && currentUser) return;
    state._showNewQuestForm = true;
    renderTab();
    var titleInp = document.getElementById("newQuestTitle");
    if(titleInp) titleInp.focus();
    return;
  }
  if(action==="del-quest"){
    if(!isGM() && currentUser) return;
    var qid = btn.getAttribute("data-id");
    var qObjD = (state.quests||[]).filter(function(q){ return q.id === qid; })[0];
    confirmarQuitar(qObjD && qObjD.title ? qObjD.title : "esta misión", "Se quitan también todas sus tareas.").then(function(ok){ if(ok){
      state.quests = (state.quests||[]).filter(function(q){ return q.id !== qid; });
      state._deletedSeedQuests = state._deletedSeedQuests || [];
      if(qid && state._deletedSeedQuests.indexOf(qid) === -1){
        state._deletedSeedQuests.push(qid);
      }
      if(qid === "quest_trysar_infil" || (qid && qid.includes("trysar"))){
        if(state._deletedSeedQuests.indexOf("quest_trysar_infil") === -1){
          state._deletedSeedQuests.push("quest_trysar_infil");
        }
      }
      saveState(true);
      pushSharedData({ quests: state.quests, _deletedSeedQuests: state._deletedSeedQuests });
      renderTab();
      showToast("Misión eliminada", "info");
    }});
    return;
  }
  if(action==="add-quest-task"){
    if(!isGM() && currentUser) return;
    var qid2 = btn.getAttribute("data-id");
    var qObj = (state.quests||[]).find(function(q){ return q.id === qid2; });
    if(qObj){
      var tText = prompt("Nuevo objetivo o paso para esta misión:");
      if(tText && tText.trim()){
        var tTargetStr = prompt("Cantidad o meta a alcanzar (ej: 5 flores, 400 vidas... Deja 1 para objetivo simple de sí/no):", "1");
        var tTarget = parseInt(tTargetStr, 10);
        if(isNaN(tTarget) || tTarget < 1) tTarget = 1;
        qObj.tasks = qObj.tasks || [];
        var newQt = {
          id: uid(),
          text: tText.trim(),
          target: tTarget,
          current: 0,
          done: false
        };
        qObj.tasks.push(newQt);
        saveState(true);
        pushSharedData({ quests: state.quests });
        renderTab();
        enfocarNuevo(newQt.id, "Objetivo añadido");
      }
    }
    return;
  }
  if(action==="prompt-quest-task-target"){
    if(!isGM() && currentUser) return;
    var qid = btn.getAttribute("data-qid");
    var tid = btn.getAttribute("data-tid");
    var qObj = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid; });
    if(qObj && qObj.tasks){
      var task = qObj.tasks.find(function(t){ return t.id === tid; });
      if(task){
        var curTgt = (task.target !== undefined && task.target !== null) ? task.target : 1;
        var pVal = prompt("Cantidad o meta numérica a alcanzar para este objetivo:\n(Introduce un número mayor a 1 para activar contador, o 1 para objetivo simple)", curTgt > 1 ? curTgt : 5);
        if(pVal !== null){
          var newTgt = parseInt(pVal, 10);
          if(isNaN(newTgt) || newTgt < 1) newTgt = 1;
          task.target = newTgt;
          if(task.current === undefined || task.current === null){
            task.current = task.done ? task.target : 0;
          }
          if(task.target > 1){
            task.done = (task.current >= task.target);
          }
          saveState(true);
          pushSharedData({ quests: state.quests });
          renderTab();
          showToast(newTgt > 1 ? "Meta fijada en " + newTgt : "Convertido a objetivo simple", "info");
        }
      }
    }
    return;
  }
  if(action==="edit-quest-task-text"){
    if(!isGM() && currentUser) return;
    var qid = btn.getAttribute("data-qid");
    var tid = btn.getAttribute("data-tid");
    var qObj = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid; });
    if(qObj && qObj.tasks){
      var task = qObj.tasks.find(function(t){ return t.id === tid; });
      if(task){
        var newText = prompt("Editar descripción del objetivo:", task.text);
        if(newText !== null && newText.trim()){
          task.text = newText.trim();
          saveState(true);
          pushSharedData({ quests: state.quests });
          renderTab();
          showToast("Objetivo actualizado", "info");
        }
      }
    }
    return;
  }
  if(action==="step-quest-task"){
    if(!isGM() && currentUser){
      showToast("Solo el Máster puede actualizar el progreso de los objetivos", "warning");
      return;
    }
    var qid = btn.getAttribute("data-qid");
    var tid = btn.getAttribute("data-tid");
    var delta = parseInt(btn.getAttribute("data-delta"), 10) || 1;
    if(e && e.shiftKey){
      delta *= 5;
    }
    var qObj = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid; });
    if(qObj && qObj.tasks){
      var task = qObj.tasks.find(function(t){ return t.id === tid; });
      if(task){
        var tgt = Math.max(1, parseInt(task.target, 10) || 1);
        var cur = Math.max(0, parseInt(task.current, 10) || 0);
        var nextVal = Math.max(0, cur + delta);
        task.current = nextVal;
        var wasDone = task.done;
        task.done = (task.current >= tgt);

        var allDone = qObj.tasks.length > 0 && qObj.tasks.every(function(t){
          var tTgt = typeof t.target === "number" && t.target > 1;
          return Boolean(t.done || (tTgt && (t.current || 0) >= t.target));
        });
        if(allDone && qObj.status === "activa" && !wasDone && task.done){
          qObj.status = "completada";
          showToast("¡Misión completada: " + qObj.title + "!", "success");
        }
        saveState(true);
        pushSharedData({ quests: state.quests });
        renderTab();
      }
    }
    return;
  }
  if(action==="set-quest-task-current" || action==="set-quest-task-target"){
    if(e.type === "click") return;
    if(!isGM() && currentUser){
      showToast("Solo el Máster puede actualizar el estado de los objetivos", "warning");
      return;
    }
    var qid = btn.getAttribute("data-qid");
    var tid = btn.getAttribute("data-tid");
    var qObj = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid; });
    if(qObj && qObj.tasks){
      var task = qObj.tasks.find(function(t){ return t.id === tid; });
      if(task){
        if(action==="set-quest-task-current"){
          var val = Math.max(0, parseInt(btn.value, 10) || 0);
          task.current = val;
          task.done = (task.current >= (task.target || 1));
          if(e.type === "input"){
            var itemEl = document.getElementById("quest-task-" + task.id);
            if(itemEl){
              var cb = itemEl.querySelector(".quest-task-cb");
              if(cb) cb.checked = task.done;
              if(task.done) itemEl.classList.add("done");
              else itemEl.classList.remove("done");
              var fill = itemEl.querySelector(".quest-task-mini-fill");
              if(fill){
                var tgtVal = Math.max(1, parseInt(task.target, 10) || 1);
                var p = Math.min(100, Math.round((task.current / tgtVal) * 100));
                fill.style.width = p + "%";
                if(task.done) fill.classList.add("completed");
                else fill.classList.remove("completed");
              }
            }
            return;
          }
        } else if(action==="set-quest-task-target"){
          var tgtVal = Math.max(1, parseInt(btn.value, 10) || 1);
          task.target = tgtVal;
          task.done = (task.current >= tgtVal);
          if(e.type === "input"){
            var itemEl = document.getElementById("quest-task-" + task.id);
            if(itemEl){
              var fill = itemEl.querySelector(".quest-task-mini-fill");
              if(fill){
                var p = Math.min(100, Math.round((task.current / tgtVal) * 100));
                fill.style.width = p + "%";
                if(task.done) fill.classList.add("completed");
                else fill.classList.remove("completed");
              }
            }
            return;
          }
        }
        var allDone = qObj.tasks.length > 0 && qObj.tasks.every(function(t){
          var tTgt = typeof t.target === "number" && t.target > 1;
          return Boolean(t.done || (tTgt && (t.current || 0) >= t.target));
        });
        if(allDone && qObj.status === "activa"){
          qObj.status = "completada";
          showToast("¡Misión completada: " + qObj.title + "!", "success");
        }
        saveState(true);
        pushSharedData({ quests: state.quests });
        renderTab();
      }
    }
    return;
  }
  if(action==="del-quest-task"){
    if(!isGM() && currentUser) return;
    var qid3 = btn.getAttribute("data-qid");
    var tid = btn.getAttribute("data-tid");
    var qObj2 = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid3; });
    if(qObj2 && qObj2.tasks){
      qObj2.tasks = qObj2.tasks.filter(function(t){ return t.id !== tid; });
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
    }
    return;
  }
  if(action==="toggle-quest-task"){
    if(!isGM() && currentUser){
      showToast("Solo el Máster puede actualizar el estado de los objetivos", "warning");
      return;
    }
    var qid4 = btn.getAttribute("data-qid");
    var tid2 = btn.getAttribute("data-tid");
    var qObj3 = (state && state.quests ? state.quests : []).find(function(q){ return q.id === qid4; });
    if(qObj3 && qObj3.tasks){
      var task = qObj3.tasks.find(function(t){ return t.id === tid2; });
      if(task){
        var tgt = Math.max(1, parseInt(task.target, 10) || 1);
        if(tgt > 1){
          if(task.done || (task.current >= tgt)){
            task.done = false;
            task.current = 0;
          } else {
            task.done = true;
            task.current = tgt;
          }
        } else {
          task.done = !task.done;
          task.current = task.done ? 1 : 0;
        }

        var allDone = qObj3.tasks.length > 0 && qObj3.tasks.every(function(t){
          var tTgt = typeof t.target === "number" && t.target > 1;
          return Boolean(t.done || (tTgt && (t.current || 0) >= t.target));
        });
        if(allDone && qObj3.status === "activa"){
          qObj3.status = "completada";
          showToast("¡Misión completada: " + qObj3.title + "!", "success");
        }
        saveState(true);
        pushSharedData({ quests: state.quests });
        renderTab();
      }
    }
    return;
  }
  if(action==="upload-quest-img"){
    if(!isGM() && currentUser) return;
    pendingQuestCardId = btn.getAttribute("data-id");
    var qCardInput = document.getElementById("questCardFileInput");
    if(qCardInput) qCardInput.click();
    return;
  }
  if(action==="url-quest-img"){
    if(!isGM() && currentUser) return;
    var qidImg = btn.getAttribute("data-id");
    var qObjImg = (state.quests||[]).find(function(q){ return q.id === qidImg; });
    if(qObjImg){
      var curQImg = qObjImg.image || "";
      var qLink = prompt("Introduce el enlace de la imagen para esta misión (de GitHub, web, etc.):", curQImg.startsWith("data:") ? "" : curQImg);
      if(qLink !== null){
        qObjImg.image = qLink.trim() || null;
        saveState(true);
        pushSharedData({ quests: state.quests });
        renderTab();
        showToast(qObjImg.image ? "Ilustración de misión asignada" : "Ilustración quitada", "info");
      }
    }
    return;
  }
  if(action==="remove-quest-img"){
    if(!isGM() && currentUser) return;
    var qidRem = btn.getAttribute("data-id");
    var qObjRem = (state.quests||[]).find(function(q){ return q.id === qidRem; });
    if(qObjRem){
      qObjRem.image = null;
      saveState(true);
      pushSharedData({ quests: state.quests });
      renderTab();
      showToast("Ilustración de misión eliminada", "info");
    }
    return;
  }

  if(action==="add-clue"){
    if(!isGM() && currentUser) return;
    var clTitle = prompt("Título del descubrimiento o pista:");
    if(clTitle && clTitle.trim()){
      state.questClues = state.questClues || [];
      var newCl = { id: uid(), title: clTitle.trim(), text: "", image: null, visible: true };
      state.questClues.push(newCl);
      saveState(true);
      pushSharedData({ questClues: state.questClues });
      renderTab();
      enfocarNuevo(newCl.id, "Pista añadida");
    }
    return;
  }
  if(action==="del-clue"){
    if(!isGM() && currentUser) return;
    var clId = btn.getAttribute("data-id");
    var clObjD = (state.questClues||[]).filter(function(q){ return q.id === clId; })[0];
    confirmarQuitar(clObjD && (clObjD.title || clObjD.name) ? (clObjD.title || clObjD.name) : "esta pista").then(function(ok){ if(ok){
      state.questClues = (state.questClues||[]).filter(function(c){ return c.id !== clId; });
      state._deletedSeedClues = state._deletedSeedClues || [];
      if(clId && state._deletedSeedClues.indexOf(clId) === -1){
        state._deletedSeedClues.push(clId);
      }
      if(clId === "clue_sello_purpura" || (clId && clId.includes("sello"))){
        if(state._deletedSeedClues.indexOf("clue_sello_purpura") === -1){
          state._deletedSeedClues.push("clue_sello_purpura");
        }
      }
      saveState(true);
      pushSharedData({ questClues: state.questClues, _deletedSeedClues: state._deletedSeedClues });
      renderTab();
      showToast("Pista eliminada", "info");
    }});
    return;
  }
  if(action==="upload-clue-img"){
    if(!isGM() && currentUser) return;
    pendingClueId = btn.getAttribute("data-id");
    var clueInput = document.getElementById("clueFileInput");
    if(clueInput) clueInput.click();
    return;
  }
  if(action==="url-clue-img"){
    if(!isGM() && currentUser) return;
    var clId2 = btn.getAttribute("data-id");
    var clObj = (state.questClues||[]).find(function(c){ return c.id === clId2; });
    if(clObj){
      var clUrl = prompt("Enlace de la imagen para esta pista (de GitHub, web, etc.):", clObj.image||"");
      if(clUrl !== null){
        clObj.image = clUrl.trim() || null;
        saveState(true);
        pushSharedData({ questClues: state.questClues });
        renderTab();
        showToast(clObj.image ? "Imagen de pista asignada" : "Imagen quitada", "info");
      }
    }
    return;
  }
  if(action==="remove-clue-img"){
    if(!isGM() && currentUser) return;
    var clId3 = btn.getAttribute("data-id");
    var clObj2 = (state.questClues||[]).find(function(c){ return c.id === clId3; });
    if(clObj2){
      clObj2.image = null;
      saveState(true);
      pushSharedData({ questClues: state.questClues });
      renderTab();
      showToast("Imagen de pista eliminada", "info");
    }
    return;
  }
  if(action==="upload-quest-map"){
    if(!isGM() && currentUser) return;
    var qFileInput = document.getElementById("questFileInput");
    if(qFileInput) qFileInput.click();
    return;
  }
  if(action==="url-quest-map"){
    if(!isGM() && currentUser) return;
    state.questMap = state.questMap || { name: "Mapa del Encuentro", image: null, notes: "" };
    var qmUrl = prompt("Introduce el enlace o URL de la imagen para el plano de misión:", state.questMap.image||"");
    if(qmUrl !== null){
      state.questMap.image = qmUrl.trim() || null;
      saveState(true);
      pushSharedData({ questMap: state.questMap });
      renderTab();
      showToast(state.questMap.image ? "Mapa de misión fijado" : "Mapa de misión quitado", "info");
    }
    return;
  }
  if(action==="remove-quest-map"){
    if(!isGM() && currentUser) return;
    if(state.questMap){
      state.questMap.image = null;
      saveState(true);
      pushSharedData({ questMap: state.questMap });
      renderTab();
      showToast("Mapa de misión quitado", "info");
    }
    return;
  }

  if(action==="open-char-modal"){ openCharModal(); return; }
  if(action==="open-data-modal"){ openDataModal(); return; }
  if(action==="open-feedback-modal"){ openFeedbackModal(); return; }
  if(action==="close-feedback-modal"){ closeModals(); return; }
  if(action==="open-free-dice"){ openDiceModal(); return; }
  if(action==="upload-portrait"){
    if(!c || !canEditChar(c)) return;
    document.getElementById("portraitFileInput").click();
    return;
  }
  if(action==="url-portrait"){
    if(!c || !canEditChar(c)) return;
    var curP = c.portrait || "";
    var uLink = prompt("Introduce el enlace de la foto (de GitHub, Imgur, web, etc.):", curP.startsWith("data:")?"":curP);
    if(uLink !== null){
      c.portrait = uLink.trim() || null;
      saveState(); renderTopbar(); renderTab();
      showToast(c.portrait ? "Foto actualizada desde enlace" : "Foto quitada", "info");
    }
    return;
  }
  if(action==="remove-portrait"){
    if(!c || !canEditChar(c)) return;
    c.portrait=null; saveState(); renderTopbar(); renderTab(); return;
  }
  if(action==="play-char-sound"){
    var targetId = btn.getAttribute("data-id");
    var targetChar = (targetId && (state.characters||[]).find(function(x){ return x.id === targetId; })) || c;
    if(targetChar) playCharacterSound(targetChar);
    return;
  }
  if(action==="edit-char-sound"){
    var targetId = btn.getAttribute("data-id");
    var targetChar = (targetId && (state.characters||[]).find(function(x){ return x.id === targetId; })) || c;
    if(targetChar && canEditChar(targetChar)) openCharSoundModal(targetChar);
    return;
  }
  if(action==="save-char-sound"){
    saveCharSoundFromModal();
    return;
  }
  if(action==="remove-char-sound"){
    removeCharSoundFromModal();
    return;
  }
  if(action==="test-modal-char-sound"){
    testCharSoundFromModal();
    return;
  }
  if(action==="upload-char-sound-file"){
    var sfInp = document.getElementById("charSoundFileInput");
    if(sfInp) sfInp.click();
    return;
  }
  if(action==="pick-char-sound-preset"){
    if(typeof handlePickCharSoundPreset === "function"){
      handlePickCharSoundPreset(btn);
    }
    return;
  }
  if(action==="close-roll-modal" || action==="close-bg3-roll"){ closeBg3Roll(); return; }
  if(action==="bg3-trigger-roll"){ triggerBg3Roll(); return; }
  if(action==="bg3-dc-dec"){
    bg3RollState.dc = Math.max(1, bg3RollState.dc - 1);
    var dcEl1 = document.getElementById("bg3DcValue");
    if(dcEl1) dcEl1.textContent = bg3RollState.dc;
    playBg3Click();
    return;
  }
  if(action==="bg3-dc-inc"){
    bg3RollState.dc = Math.min(40, bg3RollState.dc + 1);
    var dcEl2 = document.getElementById("bg3DcValue");
    if(dcEl2) dcEl2.textContent = bg3RollState.dc;
    playBg3Click();
    return;
  }
  if(action==="bg3-toggle-dc"){
    bg3RollState.dcActive = !bg3RollState.dcActive;
    var dcStatusEl = document.getElementById("bg3DcStatus");
    if(dcStatusEl) dcStatusEl.textContent = bg3RollState.dcActive ? "Objetivo activo" : "Sin CD (Libre)";
    var dcPlate = document.getElementById("bg3DcPlate");
    if(dcPlate) dcPlate.style.opacity = bg3RollState.dcActive ? "1" : "0.45";
    playBg3Click();
    return;
  }
  if(action==="bg3-set-mode"){
    var mode = btn.getAttribute("data-mode");
    if(mode){
      bg3RollState.mode = mode;
      updateBg3ModePills();
      playBg3Click();
    }
    return;
  }
  if(action==="bg3-open-add-mod"){
    var pop1 = document.getElementById("bg3AddModPopover");
    if(pop1) pop1.classList.toggle("hidden");
    playBg3Click();
    return;
  }
  if(action==="bg3-close-add-mod"){
    var pop2 = document.getElementById("bg3AddModPopover");
    if(pop2) pop2.classList.add("hidden");
    playBg3Click();
    return;
  }
  if(action==="bg3-quick-mod"){
    var val = parseFloat(btn.getAttribute("data-val")) || 0;
    bg3RollState.modifiers.push({
      label: (val >= 0 ? "+" : "") + val + " Mod",
      val: val,
      icon: val >= 0 ? "flame" : "poison",
      type: "custom",
      custom: true
    });
    renderBg3ModCards();
    var pop3 = document.getElementById("bg3AddModPopover");
    if(pop3) pop3.classList.add("hidden");
    playBg3ModifierAdd();
    return;
  }
  if(action==="bg3-submit-custom-mod"){
    var lblInp = document.getElementById("bg3CustomLabel");
    var valInp = document.getElementById("bg3CustomVal");
    var lbl = (lblInp && lblInp.value.trim()) ? lblInp.value.trim() : "Bono circunstancial";
    var valCust = valInp ? (parseFloat(valInp.value) || 0) : 1;
    bg3RollState.modifiers.push({
      label: lbl,
      val: valCust,
      icon: valCust >= 0 ? "flame" : "poison",
      type: "custom",
      custom: true
    });
    renderBg3ModCards();
    if(lblInp) lblInp.value = "";
    var pop4 = document.getElementById("bg3AddModPopover");
    if(pop4) pop4.classList.add("hidden");
    playBg3ModifierAdd();
    return;
  }
  if(action==="bg3-del-mod"){
    var idxMod = parseInt(btn.getAttribute("data-idx"), 10);
    if(!isNaN(idxMod) && bg3RollState.modifiers[idxMod]){
      bg3RollState.modifiers.splice(idxMod, 1);
      renderBg3ModCards();
      playBg3Click();
    }
    return;
  }
  if(action==="reroll-last-dice" || action==="bg3-reroll"){
    if(bg3RollState.active){
      openBg3RollModal({
        title: bg3RollState.title,
        subtitle: bg3RollState.subtitle,
        sides: bg3RollState.sides,
        dc: bg3RollState.dc,
        dcActive: bg3RollState.dcActive,
        mode: bg3RollState.mode,
        charName: bg3RollState.charName,
        modifiers: bg3RollState.modifiers
      });
    } else if(typeof lastRollFn==="function") {
      lastRollFn();
    }
    return;
  }
}

function handleKeyDown(e){
  if(e.key === "Enter" && e.target && e.target.matches("input[data-manual-for]")){
    e.preventDefault();
    var trId = e.target.getAttribute("data-manual-for");
    var btn = document.querySelector('button[data-action="add-manual-training-roll"][data-id="' + trId + '"]');
    if(btn) btn.click();
    return;
  }
  if((e.key === "Enter" || e.key === " ") && e.target && e.target.matches('[role="button"][data-action]')){
    e.preventDefault();
    e.target.click();
    return;
  }
}

var pendingBestiaryId = null;
var pendingNewMapName = null;
var pendingQuestCardId = null;
var pendingClueId = null;
var pendingSummonId = null;

function quitarDeLista(c, key, id, etiqueta){
  var lista = c[key] || [];
  var idx = -1;
  for(var i = 0; i < lista.length; i++){ if(lista[i].id === id){ idx = i; break; } }
  if(idx < 0) return;
  var item = lista[idx];
  var nombre = item.name || etiqueta;
  confirmarQuitar(nombre).then(function(ok){
    if(!ok) return;
    var ahora = c[key] || [];
    c[key] = ahora.filter(function(x){ return x.id !== id; });
    guardarListaPersonaje(c, key);
    avisoDeshacer("Quitada «" + nombre + "»", function(){
      var cur = c[key] || [];
      if(cur.some(function(x){ return x.id === id; })) return;
      var copia = cur.slice();
      copia.splice(Math.min(idx, copia.length), 0, item);
      c[key] = copia;
      guardarListaPersonaje(c, key);
    });
  });
}

function guardarListaPersonaje(c, key){
  var patch = {};
  patch[key] = c[key];
  c._lastLocalEdit = Date.now();
  markCharDirty(c.id, patch);
  saveState(false);
  renderTab();
  if(typeof pushCharacterPatch === 'function'){
    pushCharacterPatch(c.id, patch);
  }
}
