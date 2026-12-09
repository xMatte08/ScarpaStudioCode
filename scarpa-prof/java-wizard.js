// Procedure guidate Java come in Eclipse: Nuovo progetto Java, Nuova classe/interfaccia/enum/record, Nuovo package.
// Finestre in un webview con i colori del tema; i file sono generati da funzioni pure (provabili senza VS Code).
const fs = require("fs");
const path = require("path");
const cp = require("child_process");

// ---------- generazione del codice (pura) ----------
const PAROLE_RISERVATE = new Set(("abstract assert boolean break byte case catch char class const continue default do double else enum " +
  "extends final finally float for goto if implements import instanceof int interface long native new package private protected " +
  "public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null record var yield").split(" "));

function nomeValido(n) { return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(n) && !PAROLE_RISERVATE.has(n); }
function packageValido(p) { return p === "" || p.split(".").every(nomeValido); }

function semplice(tipo) { // "java.util.List<String>" -> "List<String>"
  const base = tipo.replace(/<.*$/, ""), gen = tipo.slice(base.length);
  return base.split(".").pop() + gen;
}
function daImportare(tipo, pkg) {
  const base = tipo.replace(/<.*$/, "").trim();
  if (!base.includes(".")) return null;
  const p = base.slice(0, base.lastIndexOf("."));
  if (p === "java.lang" || p === pkg) return null;
  return base;
}

function generaTipo(o) {
  // o: {tipo: classe|interfaccia|enum|record, pkg, nome, visibilita: public|"", abstract, final,
  //     superclasse, interfacce:[], main, costruttori, commenti, autore}
  const righe = [];
  if (o.pkg) righe.push(`package ${o.pkg};`, "");
  const tipi = [...(o.tipo === "classe" ? [o.superclasse] : []), ...o.interfacce].filter(Boolean);
  const imp = [...new Set(tipi.map(t => daImportare(t, o.pkg)).filter(Boolean))].sort();
  if (imp.length) righe.push(...imp.map(i => `import ${i};`), "");
  if (o.commenti) righe.push("/**", ` * ${o.nome}`, " *", ` * @author ${o.autore || ""}`.trimEnd(), " */");
  const mod = [o.visibilita, o.tipo === "classe" && o.abstract ? "abstract" : "", o.tipo === "classe" && o.final ? "final" : ""].filter(Boolean).join(" ");
  const parola = { classe: "class", interfaccia: "interface", enum: "enum", record: "record" }[o.tipo];
  let testa = `${mod ? mod + " " : ""}${parola} ${o.nome}${o.tipo === "record" ? "()" : ""}`;
  const sup = o.superclasse && o.superclasse !== "java.lang.Object" && o.superclasse !== "Object" ? semplice(o.superclasse) : "";
  if (o.tipo === "classe" && sup) testa += ` extends ${sup}`;
  const intf = o.interfacce.map(semplice);
  if (intf.length) testa += (o.tipo === "interfaccia" ? " extends " : " implements ") + intf.join(", ");
  righe.push(testa + " {");
  const corpo = [];
  if (o.tipo === "enum") corpo.push("    ;");
  if (o.costruttori && o.tipo === "classe") {
    if (o.commenti) corpo.push("    /**", `     * Crea un nuovo ${o.nome}.`, "     */");
    corpo.push(`    public ${o.nome}() {`, ...(sup ? ["        super();"] : []), "    }");
  }
  if (o.main && o.tipo !== "interfaccia") {
    if (corpo.length) corpo.push("");
    if (o.commenti) corpo.push("    /**", "     * @param args argomenti da riga di comando", "     */");
    corpo.push("    public static void main(String[] args) {", "        ", "    }");
  }
  righe.push(...(corpo.length ? ["", ...corpo, ""] : [""]), "}", "");
  return righe.join("\n");
}

function creaProgetto(o) {
  // o: {nome, cartellaMadre, separate (src/bin), moduleInfo, nomeModulo}
  const radice = path.join(o.cartellaMadre, o.nome);
  if (fs.existsSync(radice) && fs.readdirSync(radice).length) throw new Error(`La cartella ${radice} esiste già e non è vuota.`);
  const src = o.separate ? path.join(radice, "src") : radice;
  fs.mkdirSync(src, { recursive: true });
  if (o.separate) fs.mkdirSync(path.join(radice, "bin"), { recursive: true });
  fs.mkdirSync(path.join(radice, "lib"), { recursive: true });
  fs.mkdirSync(path.join(radice, ".vscode"), { recursive: true });
  fs.writeFileSync(path.join(radice, ".vscode", "settings.json"), JSON.stringify({
    "java.project.sourcePaths": [o.separate ? "src" : "."],
    "java.project.outputPath": o.separate ? "bin" : "bin",
    "java.project.referencedLibraries": ["lib/**/*.jar"]
  }, null, 2) + "\n");
  if (o.moduleInfo) {
    const mod = (o.nomeModulo || o.nome).toLowerCase().replace(/[^a-z0-9_.]/g, "");
    fs.writeFileSync(path.join(src, "module-info.java"), `module ${mod} {\n}\n`);
  }
  return radice;
}

// ---------- apri / importa (puri) ----------
function eProgetto(dir) {
  return [".project", ".classpath", "src", "pom.xml", "build.gradle", "build.gradle.kts"].some(n => fs.existsSync(path.join(dir, n)));
}
// i progetti dentro una cartella: lei stessa, oppure le sottocartelle che sono progetti (es. uno zip con più progetti)
function progettiIn(dir) {
  if (eProgetto(dir)) return [dir];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith(".") && d.name !== "__MACOSX")
    .map(d => path.join(dir, d.name)).filter(eProgetto);
}
// progetto semplice senza file di Eclipse/Maven/Gradle: si dice al supporto Java dove sono src, bin e lib
function preparaProgetto(dir) {
  const haBuild = [".classpath", "pom.xml", "build.gradle", "build.gradle.kts"].some(n => fs.existsSync(path.join(dir, n)));
  const impostazioni = path.join(dir, ".vscode", "settings.json");
  if (haBuild || fs.existsSync(impostazioni) || !fs.existsSync(path.join(dir, "src"))) return false;
  fs.mkdirSync(path.dirname(impostazioni), { recursive: true });
  fs.writeFileSync(impostazioni, JSON.stringify({
    "java.project.sourcePaths": ["src"], "java.project.outputPath": "bin", "java.project.referencedLibraries": ["lib/**/*.jar"]
  }, null, 2) + "\n");
  return true;
}
function nomeLibero(madre, nome) {
  let n = nome, i = 2;
  while (fs.existsSync(path.join(madre, n))) n = `${nome} (${i++})`;
  return path.join(madre, n);
}
function estraiZip(zip, madre) {
  const dest = nomeLibero(madre, path.basename(zip, path.extname(zip)));
  fs.mkdirSync(dest, { recursive: true });
  const r = cp.spawnSync("tar", ["-xf", zip, "-C", dest], { encoding: "utf8", timeout: 120000 });
  if (r.status !== 0) { fs.rmSync(dest, { recursive: true, force: true }); throw new Error("Non riesco a estrarre l'archivio: " + (r.stderr || r.error || "").toString().trim()); }
  return dest;
}

// ---------- finestre ----------
function stile() {
  return `
  body{font-family:var(--vscode-font-family);font-size:13px;color:var(--vscode-foreground);background:var(--vscode-editor-background);margin:0}
  .testa{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 20px;border-bottom:1px solid var(--vscode-panel-border);background:var(--vscode-sideBar-background)}
  .testa h1{font-size:15px;margin:0 0 4px}.testa p{margin:0;opacity:.8}.testa p.errore{color:var(--vscode-errorForeground);opacity:1}
  form{padding:16px 20px;max-width:720px}
  .riga{display:grid;grid-template-columns:150px 1fr auto;gap:8px;align-items:center;margin:7px 0}
  .riga>label{text-align:left}
  input[type=text],select{background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border,transparent);padding:4px 6px;font:inherit;width:100%;box-sizing:border-box}
  input[type=text]:disabled{opacity:.5}
  fieldset{border:1px solid var(--vscode-panel-border);margin:12px 0;padding:8px 12px}legend{opacity:.85}
  .scelte label{margin-right:16px;white-space:nowrap}
  button{background:var(--vscode-button-secondaryBackground);color:var(--vscode-button-secondaryForeground);border:0;padding:5px 14px;font:inherit;cursor:pointer}
  button.primario{background:var(--vscode-button-background);color:var(--vscode-button-foreground)}
  button:disabled{opacity:.5;cursor:default}
  .piede{display:flex;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--vscode-panel-border)}
  select[multiple]{height:80px}.colonna{display:flex;flex-direction:column;gap:4px}`;
}

function icona(nome) {
  try { return fs.readFileSync(path.join(__dirname, "icone", nome + ".svg"), "utf8").replace("<svg ", '<svg width="48" height="48" '); } catch { return ""; }
}

function pagina(titolo, descrizione, corpo, script, nonce, nomeIcona) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <style>${stile()}</style></head><body>
  <div class="testa"><div><h1>${titolo}</h1><p id="msg">${descrizione}</p></div>${nomeIcona ? icona(nomeIcona) : ""}</div>
  <form id="f">${corpo}</form>
  <div class="piede"><button type="button" id="annulla">Annulla</button><button type="button" class="primario" id="fine">Fine</button></div>
  <script nonce="${nonce}">const vs=acquireVsCodeApi();const $=id=>document.getElementById(id);
  const DESCR=${JSON.stringify(descrizione)};
  function avviso(t){const m=$('msg');m.textContent=t||DESCR;m.className=t?'errore':'';$('fine').disabled=!!t;}
  $('annulla').onclick=()=>vs.postMessage({cmd:'annulla'});
  // Invio = Fine (e mai ricaricare la pagina: un form inviato svuoterebbe la finestra); Esc = Annulla
  $('f').addEventListener('submit',e=>{e.preventDefault();if(!$('fine').disabled)$('fine').click();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$('annulla').click();
    if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type==='text'&&e.target.id!=='nuovaintf'&&!$('fine').disabled){e.preventDefault();$('fine').click();}});
  window.addEventListener('message',e=>{const d=e.data;if(d.cmd==='cartella'&&d.id){$(d.id).value=d.valore;if(typeof aggiorna==='function')aggiorna();}if(d.cmd==='errore'){avviso(d.testo);$('fine').disabled=false;}});
  ${script}</script></body></html>`;
}

function nonce() { return Array.from({ length: 24 }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 62)]).join(""); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

function versioneJava() {
  try {
    const r = cp.spawnSync("java", ["-version"], { encoding: "utf8", timeout: 5000 });
    const t = (r.stderr || r.stdout || "").split(/\r?\n/)[0].trim();
    return t || "non trovato";
  } catch { return "non trovato"; }
}

function attiva(vscode, ctx) {
  function apri(titolo) {
    return vscode.window.createWebviewPanel("scarpaJava", titolo, vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: true });
  }
  async function scegliCartella(pannello, id, partenza) {
    const r = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, defaultUri: partenza ? vscode.Uri.file(partenza) : undefined, openLabel: "Scegli" });
    if (r && r[0]) pannello.webview.postMessage({ cmd: "cartella", id, valore: r[0].fsPath });
  }

  // in alcune cartelle (Download, Nextcloud...) VS Code non si accorge da solo dei file nuovi: si aggiorna a mano
  function aggiornaExplorer() { return vscode.commands.executeCommand("workbench.files.action.refreshFilesExplorer").then(() => {}, () => {}); }

  function cartellaProgetti() {
    return ctx.globalState.get("cartellaProgetti") || path.join(require("os").homedir(), "Documents", "ScarpaStudioCode");
  }
  // come Eclipse: i progetti compaiono subito, senza domande. Con altri progetti già aperti si aggiungono
  // accanto a loro; se non c'è niente aperto, si aprono in questa finestra.
  async function aggiungi(cartelle) {
    const aperti = vscode.workspace.workspaceFolders || [];
    const nuove = cartelle.filter(c => !aperti.some(a => path.resolve(a.uri.fsPath).toLowerCase() === path.resolve(c).toLowerCase()));
    if (!nuove.length) { vscode.commands.executeCommand("revealInExplorer", vscode.Uri.file(cartelle[0])); return; }
    if (!aperti.length && nuove.length === 1) {
      await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(nuove[0]), { forceNewWindow: false });
      return;
    }
    vscode.workspace.updateWorkspaceFolders(aperti.length, 0, ...nuove.map(c => ({ uri: vscode.Uri.file(c) })));
  }

  // ---------- Apri progetto Java ----------
  async function apriProgetto() {
    const madre = cartellaProgetti();
    const r = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: true, openLabel: "Apri progetto",
      title: "Apri progetto Java", defaultUri: fs.existsSync(madre) ? vscode.Uri.file(madre) : undefined });
    if (!r || !r.length) return;
    const cartelle = r.map(u => u.fsPath);
    cartelle.forEach(preparaProgetto);
    await aggiungi(cartelle);
  }

  // ---------- Importa progetto (cartella o .zip, anche esportati da Eclipse) ----------
  async function importaProgetto() {
    const madre = cartellaProgetti();
    const tipo = await vscode.window.showQuickPick([
      { label: "$(folder) Cartella", description: "un progetto (anche di Eclipse) o una cartella con più progetti", v: "cartella" },
      { label: "$(file-zip) Archivio .zip", description: "per esempio esportato da Eclipse con File > Export > Archive File", v: "zip" }
    ], { title: "Importa progetto", placeHolder: "Da dove importi?" });
    if (!tipo) return;
    try {
      let base;
      if (tipo.v === "zip") {
        const z = await vscode.window.showOpenDialog({ canSelectFiles: true, canSelectFolders: false, filters: { "Archivio zip": ["zip"] }, openLabel: "Importa", title: "Scegli l'archivio .zip" });
        if (!z || !z.length) return;
        fs.mkdirSync(madre, { recursive: true });
        base = estraiZip(z[0].fsPath, madre);
      } else {
        const c = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, openLabel: "Importa", title: "Scegli la cartella da importare" });
        if (!c || !c.length) return;
        base = c[0].fsPath;
        const copia = await vscode.window.showQuickPick([
          { label: "Copia nella cartella dei progetti", description: madre, v: true },
          { label: "Lascia i file dove sono", v: false }
        ], { title: "Importa progetto", placeHolder: "Come in Eclipse: «Copy projects into workspace»" });
        if (!copia) return;
        if (copia.v) {
          fs.mkdirSync(madre, { recursive: true });
          const dest = nomeLibero(madre, path.basename(base));
          fs.cpSync(base, dest, { recursive: true });
          base = dest;
        }
      }
      const progetti = progettiIn(base);
      if (!progetti.length) {
        vscode.window.showWarningMessage("Non ho trovato progetti (cartelle con src, .project, pom.xml o build.gradle): apro la cartella così com'è.");
        return aggiungi([base]);
      }
      progetti.forEach(preparaProgetto);
      await aggiungi(progetti);
      vscode.window.showInformationMessage(progetti.length === 1 ? `Importato ${path.basename(progetti[0])}.` : `Importati ${progetti.length} progetti.`);
    } catch (e) { vscode.window.showErrorMessage(e.message); }
  }

  // ---------- Nuovo progetto Java ----------
  async function nuovoProgetto() {
    // posizione predefinita: quella scelta dall'utente con "Imposta come predefinita", se no Documenti\ScarpaStudioCode
    const madre = cartellaProgetti();
    const p = apri("Nuovo progetto Java");
    const n = nonce();
    p.webview.html = pagina("Crea un progetto Java", "Crea un progetto Java nella cartella scelta.", `
      <div class="riga"><label for="nome">Nome progetto:</label><input type="text" id="nome" autofocus><span></span></div>
      <fieldset><legend>Posizione</legend>
        <label><input type="checkbox" id="predef" checked> Usa la posizione predefinita</label>
        <div class="riga"><label for="madre">Cartella:</label><input type="text" id="madre" value="${esc(madre)}" disabled><button type="button" id="sfoglia" disabled>Sfoglia…</button></div>
        <label><input type="checkbox" id="rendipredef" disabled> Imposta questa cartella come posizione predefinita</label>
      </fieldset>
      <fieldset><legend>JRE</legend><div>Java in uso: <b>${esc(versioneJava())}</b></div></fieldset>
      <fieldset><legend>Struttura del progetto</legend><div class="scelte colonna">
        <label><input type="radio" name="strut" value="cartella"> Usa la cartella del progetto per sorgenti e file .class</label>
        <label><input type="radio" name="strut" value="separate" checked> Crea cartelle separate per sorgenti e file .class (src e bin)</label></div>
      </fieldset>
      <fieldset><legend>Modulo</legend>
        <label><input type="checkbox" id="modulo"> Crea module-info.java</label>
        <div class="riga"><label for="nomemod">Nome modulo:</label><input type="text" id="nomemod" disabled><span></span></div>
      </fieldset>`, `
      const MADRE=${JSON.stringify(madre)};
      $('predef').onchange=()=>{const d=$('predef').checked;$('madre').disabled=d;$('sfoglia').disabled=d;$('rendipredef').disabled=d;if(d){$('madre').value=MADRE;$('rendipredef').checked=false;}aggiorna();};
      $('sfoglia').onclick=()=>vs.postMessage({cmd:'sfoglia',id:'madre',da:$('madre').value});
      $('modulo').onchange=()=>{$('nomemod').disabled=!$('modulo').checked;aggiorna();};
      ['nome','madre','nomemod'].forEach(i=>$(i).oninput=aggiorna);
      function aggiorna(){const n=$('nome').value.trim();
        if(!n)return avviso('Inserisci il nome del progetto.');
        if(/[\\\\/:*?"<>|]/.test(n))return avviso('Il nome contiene caratteri non validi.');
        if(!$('madre').value.trim())return avviso('Scegli la cartella.');
        if(!$('nomemod').disabled&&!/^[A-Za-z_][A-Za-z0-9_]*(\\.[A-Za-z_][A-Za-z0-9_]*)*$/.test($('nomemod').value.trim()||n.toLowerCase()))return avviso('Nome del modulo non valido.');
        avviso('');}
      $('fine').onclick=()=>vs.postMessage({cmd:'fine',nome:$('nome').value.trim(),cartellaMadre:$('madre').value.trim(),
        separate:document.querySelector('input[name=strut]:checked').value==='separate',moduleInfo:$('modulo').checked,nomeModulo:$('nomemod').value.trim(),
        rendiPredefinita:$('rendipredef').checked});
      aggiorna();`, n, "progetto");
    p.webview.onDidReceiveMessage(async m => {
      if (m.cmd === "annulla") return p.dispose();
      if (m.cmd === "sfoglia") return scegliCartella(p, m.id, m.da);
      if (m.cmd === "fine") {
        const r = await fineProgetto(m);
        if (r.errore) return p.webview.postMessage({ cmd: "errore", testo: r.errore });
        p.dispose();
        await aggiungi([r.radice]);
      }
    });
  }
  async function fineProgetto(m) {
    try {
      const radice = creaProgetto(m);
      if (m.rendiPredefinita) await ctx.globalState.update("cartellaProgetti", m.cartellaMadre);
      return { radice };
    } catch (e) { return { errore: e.message }; }
  }

  // dove si trova la cartella dei sorgenti e quale package corrisponde alla cartella scelta
  function contesto(uri) {
    // uri: un Uri (Explorer), oppure un nodo della vista Java Projects (ha .uri come testo o .resourceUri)
    let scelto = null;
    if (uri && uri.fsPath) scelto = uri.fsPath;
    else if (uri && uri.resourceUri && uri.resourceUri.fsPath) scelto = uri.resourceUri.fsPath;
    else if (uri && typeof uri.uri === "string") { try { scelto = vscode.Uri.parse(uri.uri).fsPath; } catch { } }
    let dir = scelto || (vscode.window.activeTextEditor ? path.dirname(vscode.window.activeTextEditor.document.uri.fsPath) : null);
    if (!dir) { const w = (vscode.workspace.workspaceFolders || [])[0]; dir = w ? w.uri.fsPath : null; }
    if (!dir) return null;
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) dir = path.dirname(dir);
    dir = path.resolve(dir);
    // 1) se dir è dentro una cartella "src", quella è la cartella dei sorgenti e il resto è il package
    let src = null;
    for (let d = dir; ; d = path.dirname(d)) {
      if (path.basename(d).toLowerCase() === "src") { src = d; break; }
      if (d === path.dirname(d)) break;
    }
    // 2) altrimenti: la "src" del progetto (dir stessa o una cartella sopra che contiene src o .project)
    if (!src) {
      for (let d = dir; ; d = path.dirname(d)) {
        if (fs.existsSync(path.join(d, "src"))) { src = path.join(d, "src"); break; }
        if (fs.existsSync(path.join(d, ".project")) || d === path.dirname(d)) break;
      }
    }
    if (!src) src = dir;
    const radice = path.basename(src).toLowerCase() === "src" ? path.dirname(src) : src;
    const rel = path.relative(src, dir);   // path.relative su Windows ignora maiuscole/minuscole (c:\ e C:\)
    const pkg = rel && !rel.startsWith("..") && !path.isAbsolute(rel) ? rel.split(path.sep).join(".") : "";
    return { radice, src, pkg: packageValido(pkg) ? pkg : "" };
  }

  // ---------- Nuova classe / interfaccia / enum / record ----------
  async function nuovoTipo(uri, tipo, astratta = false) {
    const c = contesto(uri);
    if (!c) return vscode.window.showErrorMessage("Apri prima un progetto (File > Apri cartella).");
    const nomi = { classe: "Classe Java", interfaccia: "Interfaccia Java", enum: "Enum Java", record: "Record Java" };
    const p = apri({ classe: "Nuova classe Java", interfaccia: "Nuova interfaccia Java", enum: "Nuovo enum Java", record: "Nuovo record Java" }[tipo]);
    const n = nonce();
    const autore = require("os").userInfo().username;
    const perClasse = tipo === "classe";
    p.webview.html = pagina(nomi[tipo], `Crea ${tipo === "classe" ? "una nuova classe" : tipo === "interfaccia" ? "una nuova interfaccia" : tipo === "enum" ? "un nuovo enum" : "un nuovo record"} Java.`, `
      <div class="riga"><label for="src">Cartella sorgenti:</label><input type="text" id="src" value="${esc(c.src)}"><button type="button" id="sfoglia">Sfoglia…</button></div>
      <div class="riga"><label for="pkg">Package:</label><input type="text" id="pkg" value="${esc(c.pkg)}" placeholder="(package predefinito)"><span></span></div>
      <div class="riga"><label for="nome">Nome:</label><input type="text" id="nome" autofocus><span></span></div>
      <div class="riga"><label>Modificatori:</label><div class="scelte">
        <label><input type="radio" name="vis" value="public" checked> public</label><label><input type="radio" name="vis" value=""> package</label>
        ${perClasse ? '<label><input type="checkbox" id="abstract"${astratta ? " checked" : ""}> abstract</label><label><input type="checkbox" id="final"> final</label>' : ""}
      </div><span></span></div>
      ${perClasse ? '<div class="riga"><label for="sup">Superclasse:</label><input type="text" id="sup" value="java.lang.Object"><span></span></div>' : ""}
      <div class="riga"><label>${tipo === "interfaccia" ? "Interfacce estese:" : "Interfacce:"}</label>
        <select id="intf" multiple></select><div class="colonna"><button type="button" id="agg">Aggiungi…</button><button type="button" id="tog">Rimuovi</button></div></div>
      <div class="riga" id="rigaagg" style="display:none"><label></label><input type="text" id="nuovaintf" placeholder="es. Comparable&lt;${"Nome"}&gt; oppure java.io.Serializable"><button type="button" id="ok">OK</button></div>
      <fieldset><legend>Quali metodi vuoi creare?</legend><div class="colonna">
        ${tipo !== "interfaccia" ? '<label><input type="checkbox" id="main"> public static void main(String[] args)</label>' : ""}
        ${perClasse ? '<label><input type="checkbox" id="cost"> Costruttore della superclasse</label>' : ""}
        ${perClasse ? '<label><input type="checkbox" id="astr" checked> Metodi astratti ereditati (con la lampadina dopo la creazione)</label>' : ""}
      </div></fieldset>
      <label><input type="checkbox" id="comm"> Genera i commenti</label>`, `
      const lista=$('intf');
      $('sfoglia').onclick=()=>vs.postMessage({cmd:'sfoglia',id:'src',da:$('src').value});
      $('agg').onclick=()=>{$('rigaagg').style.display='';$('nuovaintf').focus();};
      $('ok').onclick=()=>{const v=$('nuovaintf').value.trim();if(v){const o=document.createElement('option');o.textContent=v;lista.appendChild(o);}$('nuovaintf').value='';$('rigaagg').style.display='none';aggiorna();};
      $('nuovaintf').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('ok').click();}};
      $('tog').onclick=()=>{[...lista.selectedOptions].forEach(o=>o.remove());aggiorna();};
      ['src','pkg','nome'].concat($('sup')?['sup']:[]).forEach(i=>$(i).oninput=aggiorna);
      if($('abstract'))$('abstract').onchange=()=>{if($('abstract').checked)$('final').checked=false;};
      if($('final'))$('final').onchange=()=>{if($('final').checked)$('abstract').checked=false;};
      const ID=/^[A-Za-z_$][A-Za-z0-9_$]*$/;
      function aggiorna(){const n=$('nome').value.trim(),p=$('pkg').value.trim();
        if(!$('src').value.trim())return avviso('Scegli la cartella dei sorgenti.');
        if(p&&!p.split('.').every(x=>ID.test(x)))return avviso('Il nome del package non è valido.');
        if(!n)return avviso('Inserisci il nome del tipo.');
        if(!ID.test(n))return avviso('Il nome non è un identificatore Java valido.');
        if(/^[a-z]/.test(n)){const m=$('msg');m.textContent='Attenzione: per convenzione i nomi dei tipi iniziano con la maiuscola.';m.className='';$('fine').disabled=false;return;}
        avviso('');}
      $('fine').onclick=()=>vs.postMessage({cmd:'fine',src:$('src').value.trim(),pkg:$('pkg').value.trim(),nome:$('nome').value.trim(),
        visibilita:document.querySelector('input[name=vis]:checked').value,abstract:!!($('abstract')&&$('abstract').checked),final:!!($('final')&&$('final').checked),
        superclasse:$('sup')?$('sup').value.trim():'',interfacce:[...lista.options].map(o=>o.textContent),
        main:!!($('main')&&$('main').checked),costruttori:!!($('cost')&&$('cost').checked),astratti:!!($('astr')&&$('astr').checked),commenti:$('comm').checked});
      aggiorna();`, n, astratta ? "classe-astratta" : { classe: "classe", interfaccia: "interfaccia", enum: "enum", record: "record" }[tipo]);
    p.webview.onDidReceiveMessage(async m => {
      if (m.cmd === "annulla") return p.dispose();
      if (m.cmd === "sfoglia") return scegliCartella(p, m.id, m.da);
      if (m.cmd !== "fine") return;
      const r = fineTipo(m, tipo, autore);
      if (r.errore) return p.webview.postMessage({ cmd: "errore", testo: r.errore });
      const file = r.file;
      p.dispose();
      await aggiornaExplorer();
      const doc = await vscode.workspace.openTextDocument(file);
      const ed = await vscode.window.showTextDocument(doc);
      vscode.commands.executeCommand("revealInExplorer", doc.uri).then(() => {}, () => {});
      // cursore dentro il main, se c'è
      const riga = doc.getText().split("\n").findIndex(r => r.includes("static void main"));
      if (riga >= 0) ed.selection = new vscode.Selection(riga + 1, 8, riga + 1, 8);
      if (m.astratti && (m.interfacce.length || (m.superclasse && !/^(java\.lang\.)?Object$/.test(m.superclasse))))
        vscode.window.showInformationMessage("Per creare i metodi astratti ereditati: clic sulla lampadina sul nome della classe → «Add unimplemented methods».");
    });
  }

  function fineTipo(m, tipo, autore) {
    if (!packageValido(m.pkg) || !nomeValido(m.nome)) return { errore: "Nome o package non validi (o parola riservata di Java)." };
    if (!m.src) return { errore: "Scegli la cartella dei sorgenti." };
    const dir = path.join(m.src, ...(m.pkg ? m.pkg.split(".") : []));
    const file = path.join(dir, m.nome + ".java");
    if (fs.existsSync(file)) return { errore: `${m.nome}.java esiste già in questo package.` };
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, generaTipo({ ...m, tipo, autore }));
    } catch (e) { return { errore: e.message }; }
    return { file };
  }

  async function nuovoPackage(uri) {
    const c = contesto(uri);
    if (!c) return vscode.window.showErrorMessage("Apri prima un progetto (File > Apri cartella).");
    const nome = await vscode.window.showInputBox({ title: "Nuovo package Java", prompt: `Cartella sorgenti: ${c.src}`, value: c.pkg ? c.pkg + "." : "",
      validateInput: v => !v.trim() ? "Inserisci il nome del package." : packageValido(v.trim()) ? (/[A-Z]/.test(v) ? "Attenzione: per convenzione i package sono in minuscolo." : null) : "Nome del package non valido." });
    if (!nome) return;
    const dir = path.join(c.src, ...nome.trim().split("."));
    fs.mkdirSync(dir, { recursive: true });
    await aggiornaExplorer();
    vscode.commands.executeCommand("revealInExplorer", vscode.Uri.file(dir));
  }

  // "scarpa.progettoJava": le voci Classe/Interfaccia/... del menu compaiono solo nei progetti Java
  async function eProgettoJava() {
    const cartelle = vscode.workspace.workspaceFolders || [];
    if (cartelle.some(c => eProgetto(c.uri.fsPath))) return true;
    const java = await vscode.workspace.findFiles("**/*.java", "**/{node_modules,bin,.git}/**", 1);
    return java.length > 0;
  }
  async function aggiornaContesto() {
    const si = await eProgettoJava().catch(() => false);
    await vscode.commands.executeCommand("setContext", "scarpa.progettoJava", si);
    return si;
  }
  aggiornaContesto();
  const osserva = vscode.workspace.createFileSystemWatcher("**/{*.java,src,.project,pom.xml,build.gradle}");
  ctx.subscriptions.push(osserva, osserva.onDidCreate(aggiornaContesto), osserva.onDidDelete(aggiornaContesto),
    vscode.workspace.onDidChangeWorkspaceFolders(aggiornaContesto));

  module.exports._prova = { contesto, fineProgetto, fineTipo, aggiungi, cartellaProgetti, aggiornaContesto };   // per i test automatici
  ctx.subscriptions.push(
    vscode.commands.registerCommand("scarpa.nuovoProgetto", nuovoProgetto),
    vscode.commands.registerCommand("scarpa.apriProgetto", apriProgetto),
    vscode.commands.registerCommand("scarpa.importaProgetto", importaProgetto),
    vscode.commands.registerCommand("scarpa.nuovaClasse", u => nuovoTipo(u, "classe")),
    vscode.commands.registerCommand("scarpa.nuovaClasseAstratta", u => nuovoTipo(u, "classe", true)),
    vscode.commands.registerCommand("scarpa.nuovaInterfaccia", u => nuovoTipo(u, "interfaccia")),
    vscode.commands.registerCommand("scarpa.nuovoEnum", u => nuovoTipo(u, "enum")),
    vscode.commands.registerCommand("scarpa.nuovoRecord", u => nuovoTipo(u, "record")),
    vscode.commands.registerCommand("scarpa.nuovoPackage", nuovoPackage)
  );
}

module.exports = { attiva, generaTipo, creaProgetto, nomeValido, packageValido, progettiIn, preparaProgetto, estraiZip, nomeLibero };
