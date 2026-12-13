// Estensione di ScarpaStudioCode: strumenti nel PATH (gcc, clangd, lanciatori Java), impostazioni di sistema,
// procedure guidate Java tipo Eclipse e Live PHP. Niente password: le estensioni si aggiungono aggiornando il programma.
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");

// gcc portatile (w64devkit) dentro tools\: lo mette nel PATH dei terminali (Run di Code Runner)
// e dell'extension host (clangd lo usa per trovare stdio.h e le altre librerie).
function gccPortatile(ctx, log) {
  const bin = path.join(vscode.env.appRoot, "..", "..", "tools", "w64devkit", "bin");
  if (!fs.existsSync(path.join(bin, "gcc.exe"))) { log.warn(`gcc non trovato in ${bin}`); return; }
  const colori = path.join(vscode.env.appRoot, "..", "..", "tools", "scarpa"); // javac-colori.cmd, java-esegui.cmd
  const llvm = path.join(vscode.env.appRoot, "..", "..", "tools", "llvm", "bin"); // clangd e clang-format (C senza internet)
  // sqlite3, PHP e Node inclusi nel programma: il Run di .sql, .php e .js funziona anche su un PC pulito
  const inclusi = [["sqlite", "sqlite3.exe"], ["php", "php.exe"], ["node", "node.exe"]].map(([d, exe]) => {
    const base = path.join(vscode.env.appRoot, "..", "..", "tools", d);
    if (fs.existsSync(path.join(base, exe))) return base;
    const sotto = fs.existsSync(base) && fs.readdirSync(base).map(x => path.join(base, x)).find(x => fs.existsSync(path.join(x, exe)));
    if (!sotto) log.warn(`${exe} non trovato in ${base}`);
    return sotto || null;
  }).filter(Boolean);
  const aggiunta = colori + path.delimiter + bin + path.delimiter + (fs.existsSync(llvm) ? llvm + path.delimiter : "") +
    inclusi.map(d => d + path.delimiter).join("");
  // JDK di riserva: quello dentro l'estensione Java di Red Hat (ha anche javac). Va IN FONDO al PATH,
  // così se il PC ha già un Java installato si usa quello; se non c'è, il Run funziona lo stesso.
  let jdk = "";
  try {
    const rh = vscode.extensions.getExtension("redhat.java");
    const jre = rh && path.join(rh.extensionPath, "jre");
    const cartella = jre && fs.existsSync(jre) && fs.readdirSync(jre).map(d => path.join(jre, d, "bin")).find(b => fs.existsSync(path.join(b, "javac.exe")));
    if (cartella) {
      jdk = path.delimiter + cartella;
      log.info(`JDK di riserva in fondo al PATH: ${cartella}`);
    }
  } catch (e) { log.warn("JDK di riserva non trovato: " + e.message); }
  // Una sola modifica a PATH: VS Code tiene un solo cambiamento per variabile per estensione,
  // quindi un prepend seguito da un append perderebbe il prepend (java-esegui non trovato nel terminale).
  process.env.PATH = aggiunta + process.env.PATH + jdk;
  ctx.environmentVariableCollection.persistent = false;
  ctx.environmentVariableCollection.replace("PATH", process.env.PATH);
  log.info(`gcc aggiunto al PATH: ${bin}`);
}

// Versione installata: le impostazioni didattiche sono "predefinite" (configurationDefaults), ma VS Code ne
// ignora alcune di sistema (es. la Modalità con restrizioni). Al primo avvio di ogni utente si scrivono quelle
// che non risultano applicate, solo se l'utente non le ha già scelte lui. Nella portatile non fa niente.
async function impostazioniDiSistema(ctx, log) {
  const desiderate = (ctx.extension.packageJSON.contributes || {}).configurationDefaults || {};
  const cfg = vscode.workspace.getConfiguration();
  const scritte = [];
  for (const [k, v] of Object.entries(desiderate)) {
    if (k.startsWith("[")) continue;                       // per linguaggio: funzionano già come predefinite
    const i = cfg.inspect(k);
    if (!i || i.globalValue !== undefined || i.workspaceValue !== undefined || i.workspaceFolderValue !== undefined) continue;
    if (JSON.stringify(cfg.get(k)) === JSON.stringify(v)) continue;
    try { await cfg.update(k, v, vscode.ConfigurationTarget.Global); scritte.push(k); } catch (e) { log.warn(`impostazione ${k}: ${e.message}`); }
  }
  if (!scritte.length) return;
  log.info("impostazioni di sistema scritte per questo utente: " + scritte.join(", "));
  if (scritte.includes("security.workspace.trust.enabled") && !vscode.workspace.isTrusted)
    vscode.commands.executeCommand("workbench.action.reloadWindow");   // via la Modalità con restrizioni subito
}

exports.activate = ctx => {
  const log = vscode.window.createOutputChannel("ScarpaStudioCode", { log: true });
  ctx.subscriptions.push(log);
  impostazioniDiSistema(ctx, log).catch(e => log.warn("impostazioni di sistema: " + e.message));
  gccPortatile(ctx, log);
  require("./live-php").attiva(vscode, ctx, log);     // Live PHP: pagine dal server vero con aggiornamento automatico
  require("./java-wizard").attiva(vscode, ctx);   // Nuovo progetto / classe / package come in Eclipse
  require("./rientro-php").attiva(vscode, ctx);   // rientro giusto in PHP con Alt+frecce e incolla
  require("./socket").attiva(vscode, ctx);        // F5: server e client affiancati negli esercizi coi socket
};
exports.deactivate = () => {};
