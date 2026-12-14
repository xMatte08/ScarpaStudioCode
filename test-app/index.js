// Collaudo automatico di ScarpaStudioCode: gira DENTRO l'app vera (--extensionTestsPath) e scrive l'esito
// in risultati.txt accanto a questo file. Lo lancia collaudo.ps1.
const vscode = require("vscode");
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const cp = require("child_process");

const esiti = [];
async function prova(nome, f) {
  try { await f(); esiti.push("OK   " + nome); }
  catch (e) { esiti.push("ERR  " + nome + " -> " + (e && (e.stack || e.message) || e).toString().split("\n").slice(0, 3).join(" | ")); }
  fs.writeFileSync(path.join(__dirname, "risultati.txt"), esiti.join("\n") + "\n");   // man mano: se qualcosa si blocca si vede dove
}
const pausa = ms => new Promise(r => setTimeout(r, ms));
function schede() { return vscode.window.tabGroups.all.flatMap(g => g.tabs); }
async function chiudiSchede() { for (const t of schede()) await vscode.window.tabGroups.close(t).catch(() => {}); }

exports.run = async function () {
  const lavoro = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "collaudo-ssc-"));
  const est = vscode.extensions.getExtension("scarpastudio.scarpa-prof");

  await prova("l'estensione di ScarpaStudioCode c'è ed è attiva", async () => {
    assert(est, "estensione non trovata");
    if (!est.isActive) await est.activate();
    assert(est.isActive);
  });
  const W = require(path.join(est.extensionPath, "java-wizard.js"));
  const P = W._prova;

  await prova("tutti i comandi dichiarati sono registrati", async () => {
    const tutti = await vscode.commands.getCommands(true);
    const mancano = est.packageJSON.contributes.commands.map(c => c.command).filter(c => !tutti.includes(c));
    assert.deepStrictEqual(mancano, []);
  });

  await prova("menu «Nuovo ▸» in cima al tasto destro dell'Explorer", async () => {
    const m = est.packageJSON.contributes.menus;
    assert.strictEqual(m["explorer/context"][0].submenu, "scarpa.nuovo");
    const voci = m["scarpa.nuovo"].map(v => v.command);
    for (const c of ["scarpa.nuovoProgetto", "scarpa.importaProgetto", "scarpa.nuovoPackage", "scarpa.nuovaClasse", "scarpa.nuovaClasseAstratta",
      "scarpa.nuovaInterfaccia", "scarpa.nuovoEnum", "scarpa.nuovoRecord"]) assert(voci.includes(c), "manca " + c);
  });

  await prova("voci Java di Microsoft reindirizzate alle nostre finestre", async () => {
    const jd = vscode.extensions.getExtension("vscjava.vscode-java-dependency");
    assert(jd, "Project Manager for Java non installato");
    const m = jd.packageJSON.contributes.menus;
    for (const v of m["javaProject.new"].concat(m["javaProject.newJavaFile"]))
      assert(!/^java\.view\.package\.newJava(Class|Interface|Enum|Record|AbstractClass)$|newPackage$/.test(v.command), "ancora di Microsoft: " + v.command);
    assert(!m["explorer/context"].some(v => v.submenu === "javaProject.newJavaFile"), "doppione New Java File nell'Explorer");
    const nls = fs.readFileSync(path.join(jd.extensionPath, "package.nls.json"), "utf8");
    assert(!/command:_java\.project\.create/.test(nls), "pulsante Create Java Project ancora di Microsoft");
  });

  await prova("gcc e i lanciatori nel PATH dell'app", async () => {
    const dirs = process.env.PATH.split(path.delimiter);
    assert(dirs.some(d => fs.existsSync(path.join(d, "gcc.exe"))), "gcc non nel PATH");
    assert(dirs.some(d => fs.existsSync(path.join(d, "java-esegui.cmd"))), "java-esegui non nel PATH");
    assert(dirs.some(d => fs.existsSync(path.join(d, "javac-colori.cmd"))), "javac-colori non nel PATH");
  });

  await prova("JDK di riserva (quello di Red Hat) in fondo al PATH: il Run va anche senza Java sul PC", async () => {
    const dirs = process.env.PATH.split(path.delimiter);
    assert(dirs.some(d => /redhat\.java/i.test(d) && fs.existsSync(path.join(d, "javac.exe"))), "JDK interno non nel PATH");
  });
  await prova("impostazioni didattiche: niente IA, Run per Java e C", async () => {
    const c = vscode.workspace.getConfiguration();
    assert.strictEqual(c.get("chat.disableAIFeatures"), true);
    assert.strictEqual(c.get("editor.inlineSuggest.enabled"), false);
    assert.strictEqual(c.get("security.workspace.trust.enabled"), false, "Modalità con restrizioni ancora attiva");
    assert.strictEqual(vscode.workspace.isTrusted, true, "cartella non fidata: estensioni spente");
    const ex = c.get("code-runner.executorMap");
    assert(/java-esegui/.test(ex.java), "Run Java: " + ex.java);
    assert(/gcc -fdiagnostics-color=always/.test(ex.c), "Run C: " + ex.c);
  });

  await prova("le voci Classe/Interfaccia... compaiono solo nei progetti Java", async () => {
    const m = est.packageJSON.contributes.menus["scarpa.nuovo"];
    for (const v of m.filter(v => !/nuovoProgetto|importaProgetto/.test(v.command))) assert.strictEqual(v.when, "scarpa.progettoJava", v.command);
    const ws = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const srcWs = path.join(ws, "src");
    fs.rmSync(srcWs, { recursive: true, force: true });
    { const v = await P.aggiornaContesto(); const j = await vscode.workspace.findFiles("**/*.java", "**/{node_modules,bin,.git}/**", 3);
      assert.strictEqual(v, false, "cartella vuota vista come progetto Java: ws=" + ws + " contenuto=" + JSON.stringify(fs.readdirSync(ws)) + " cartelle=" + JSON.stringify((vscode.workspace.workspaceFolders||[]).map(c=>c.uri.fsPath)) + " java=" + JSON.stringify(j.map(u=>u.fsPath))); }
    fs.mkdirSync(srcWs);
    assert.strictEqual(await P.aggiornaContesto(), true, "cartella con src non vista come progetto Java");
    fs.rmSync(srcWs, { recursive: true, force: true });
  });
  await prova("menu: si capisce che è Java", async () => {
    assert(/Java/.test(est.packageJSON.contributes.submenus[0].label));
  });
  // ---------- controlli generali ----------
  await prova("niente Marketplace (extensionsGallery tolto da product.json)", async () => {
    const p = JSON.parse(fs.readFileSync(path.join(vscode.env.appRoot, "product.json"), "utf8"));
    assert(!p.extensionsGallery, "Marketplace ancora presente");
    assert.strictEqual(p.nameLong, "ScarpaStudioCode");
  });
  await prova("niente password: i comandi di sblocco estensioni non esistono più", async () => {
    const tutti = await vscode.commands.getCommands(true);
    assert(!tutti.includes("scarpa.installa") && !tutti.includes("scarpa.rimuovi"));
  });  await prova("tutte le estensioni previste sono installate", async () => {
    const attese = ["formulahendry.code-runner", "ritwickdey.liveserver", "tomoki1207.pdf", "cweijan.vscode-office",
      "grapecity.gc-excelviewer", "mechatroner.rainbow-csv", "usernamehw.errorlens", "aaron-bond.better-comments", "formulahendry.auto-rename-tag",
      "formulahendry.auto-close-tag", "naumovs.color-highlight", "esbenp.prettier-vscode", "xaver.clang-format", "redhat.java", "vscjava.vscode-java-dependency",
      "vscjava.vscode-java-debug", "llvm-vs-code-extensions.vscode-clangd", "pkief.material-icon-theme"];
    const ci = vscode.extensions.all.map(e => e.id.toLowerCase());
    const mancano = attese.filter(a => !ci.includes(a));
    assert(!mancano.length, "mancano: " + mancano.join(", ") + " | caricate: " + ci.filter(x => !x.startsWith("vscode.")).join(", "));
    const vietate = vscode.extensions.all.filter(e => /intelephense|database-client|dbclient/i.test(e.id)).map(e => e.id);
    assert.deepStrictEqual(vietate, [], "estensioni con licenza che vieta la distribuzione");
    const fuori = vscode.extensions.all.filter(e => /open-collaboration/i.test(e.id)).map(e => e.id);
    assert.deepStrictEqual(fuori, [], "Open Collaboration Tools manda il codice a un server pubblico");
  });
  await prova("le estensioni hanno le versioni fissate in versioni.json", async () => {
    const V = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "versioni.json"), "utf8"));
    const diverse = V.estensioni.map(x => [x.id, x.versione, vscode.extensions.getExtension(x.id)])
      .filter(([, v, e]) => !e || e.packageJSON.version !== v).map(([id, v, e]) => `${id}: ${e ? e.packageJSON.version : "manca"} invece di ${v}`);
    assert(!diverse.length, diverse.join("; "));
  });
  await prova("niente telemetria: Code Runner, Office Viewer, Red Hat e VS Code spenti", async () => {
    const c = vscode.workspace.getConfiguration();
    assert.strictEqual(c.get("code-runner.enableAppInsights"), false, "Code Runner");
    assert.strictEqual(c.get("vscode-office.enableTelemetry"), false, "Office Viewer");
    assert.strictEqual(c.get("redhat.telemetry.enabled"), false, "Red Hat");
    assert.strictEqual(c.get("telemetry.telemetryLevel"), "off", "VS Code");
    // ogni impostazione di telemetria dichiarata dalle estensioni installate è spenta
    const accese = [];
    for (const e of vscode.extensions.all) for (const conf of [].concat((e.packageJSON.contributes || {}).configuration || []))
      for (const k of Object.keys(conf.properties || {}))
        if (/telemetry|appinsights/i.test(k) && c.get(k) === true) accese.push(e.id + ": " + k);
    assert.deepStrictEqual(accese, []);
  });
  await prova("sqlite3, php e node inclusi e funzionanti (Run di .sql, .php, .js su un PC pulito)", async () => {
    const tools = path.join(vscode.env.appRoot, "..", "..", "tools");
    for (const [d, exe, arg] of [["sqlite", "sqlite3.exe", "-version"], ["php", "php.exe", "-v"], ["node", "node.exe", "-v"]]) {
      const dir = process.env.PATH.split(path.delimiter).find(x => x.startsWith(path.join(tools, d)) && fs.existsSync(path.join(x, exe)));
      assert(dir, exe + " del programma non è nel PATH");
      const out = cp.execFileSync(path.join(dir, exe), [arg], { encoding: "utf8", timeout: 15000 });
      assert(out.trim().length > 0, exe + " non risponde");
    }
  });
  await prova("PHP incluso: estensioni per i database e mbstring, anche lanciato da un'altra cartella", async () => {
    const tools = path.join(vscode.env.appRoot, "..", "..", "tools");
    const dir = process.env.PATH.split(path.delimiter).find(x => x.startsWith(path.join(tools, "php")) && fs.existsSync(path.join(x, "php.exe")));
    assert(dir, "php.exe del programma non è nel PATH");
    const cartella = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "php-est-"));   // come il Run: si parte dalla cartella dell'esercizio
    fs.writeFileSync(path.join(cartella, "prova.php"), [
      "<?php",
      "foreach (['mbstring', 'mysqli', 'pdo_mysql', 'pdo_sqlite', 'sqlite3'] as $e) if (!extension_loaded($e)) { echo \"manca $e\"; exit(1); }",
      "$db = new PDO('sqlite:' . __DIR__ . '/database.db');",
      "$db->exec('CREATE TABLE t (nome TEXT)'); $db->exec(\"INSERT INTO t VALUES ('perché')\");",
      "echo $db->query('SELECT nome FROM t')->fetchColumn(), ' ', mb_strlen('perché');"
    ].join("\n"));
    const r = cp.spawnSync(path.join(dir, "php.exe"), ["prova.php"], { cwd: cartella, encoding: "utf8", timeout: 15000 });
    fs.rmSync(cartella, { recursive: true, force: true });
    assert.strictEqual(r.status, 0, (r.stdout || "") + (r.stderr || ""));
    assert(!/Unable to load/i.test(r.stdout + r.stderr), r.stdout + r.stderr);
    assert.strictEqual(r.stdout.trim(), "perché 6");
  });
  await prova("le scorciatoie nostre non coincidono con quelle delle altre estensioni", async () => {
    const nostre = (est.packageJSON.contributes.keybindings || []).map(k => k.key.toLowerCase());
    const uguali = [];
    for (const e of vscode.extensions.all) {
      if (e.id === est.id) continue;
      for (const k of [].concat((e.packageJSON.contributes || {}).keybindings || [])) {
        const n = (k.key || "").toLowerCase().split("+").sort().join("+");
        if (nostre.some(q => q.split("+").sort().join("+") === n)) uguali.push(e.id + ": " + k.key + " = " + k.command);
      }
    }
    assert.deepStrictEqual(uguali, []);
  });
  await prova("niente IA: nessuna estensione Copilot/chat installata", async () => {
    const ia = vscode.extensions.all.filter(e => /copilot|chatgpt|codeium|tabnine|continue\.|claude/i.test(e.id)).map(e => e.id);
    assert.deepStrictEqual(ia, []);
  });
  await prova("nei testi dell'interfaccia non c'è più «VSCodium»", async () => {
    const dove = [];
    const ext = path.join(vscode.env.appRoot, "extensions");
    for (const d of fs.readdirSync(ext)) for (const f of ["package.nls.json"]) {
      const p = path.join(ext, d, f); if (fs.existsSync(p) && fs.readFileSync(p, "utf8").includes("VSCodium")) dove.push(d);
    }
    assert.deepStrictEqual(dove, []);
  });
  // ---------- Live PHP ----------
  const L = require(path.join(est.extensionPath, "live-php.js"));
  await prova("Live PHP: indirizzo ricavato dalla cartella di rete", async () => {
    assert.strictEqual(L.indirizzoDa("\\\\server\\utente\\public_html\\Login Tre"), "http://server/~utente/Login%20Tre/");
    assert.strictEqual(L.indirizzoDa("Z:\\public_html\\es1", { Z: "\\\\server\\rossi" }), "http://server/~rossi/es1/");
    assert.strictEqual(L.indirizzoDa("C:\\Users\\x\\progetto"), null);
  });
  await prova("Live PHP: pagina dal server con lo script, CSS al volo, PHP ricarica, redirect e cookie", async () => {
    const cart = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "live-")); fs.mkdirSync(path.join(cart, "css"));
    fs.writeFileSync(path.join(cart, "css", "s.css"), "h1{color:blue}"); fs.writeFileSync(path.join(cart, "index.php"), "<?php ?>");
    const http = require("http");
    // Apache finto: serve i file della cartella sotto /~prova/p/, "esegue" il php, fa redirect e cookie
    const finto = http.createServer((q, r) => {
      const u = decodeURIComponent(new URL(q.url, "http://x").pathname).replace("/~prova/p/", "");
      if (u === "entra.php") { r.writeHead(302, { Location: `http://127.0.0.1:${finto.address().port}/~prova/p/index.php`, "Set-Cookie": "PHPSESSID=abc; Domain=127.0.0.1; Path=/" }); return r.end(); }
      if (u.endsWith(".css")) { r.writeHead(200, { "Content-Type": "text/css" }); return r.end(fs.readFileSync(path.join(cart, u))); }
      r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); r.end(`<html><body><h1>ciao ${q.headers.cookie || ""}</h1></body></html>`);
    });
    await new Promise(ok => finto.listen(0, "127.0.0.1", ok));
    const live = new L.LivePhp({ cartella: cart, indirizzo: `http://127.0.0.1:${finto.address().port}/~prova/p/`, diRete: true, ritardoPhp: 100 });
    await live.avvia();
    const prendi = (u, h = {}) => new Promise((ok, ko) => http.get(u, { headers: h }, s => { const p = []; s.on("data", d => p.push(d)); s.on("end", () => ok({ s, testo: Buffer.concat(p).toString() })); }).on("error", ko));
    try {
      const pag = await prendi(live.origine + "/~prova/p/index.php");
      assert(pag.testo.includes("__scarpa_live/eventi"), "script non iniettato");
      const red = await prendi(live.origine + "/~prova/p/entra.php");
      assert.strictEqual(red.s.statusCode, 302);
      assert(red.s.headers.location.startsWith(live.origine), "redirect non riscritto: " + red.s.headers.location);
      assert(!/domain=/i.test(red.s.headers["set-cookie"][0]), "cookie con Domain non tolto");
      // eventi: ci si collega come il browser e si aspettano "css" e poi "ricarica"
      const eventi = []; let flusso;
      await new Promise(ok => { http.get(live.origine + "/__scarpa_live/eventi", s => { flusso = s; s.on("data", d => eventi.push(d.toString())); ok(); }); });
      await pausa(300);
      fs.writeFileSync(path.join(cart, "css", "s.css"), "h1{color:red}");
      live.notifica(path.join(cart, "css", "s.css"));          // come il salvataggio da ScarpaStudioCode
      const okCss = await (async () => { const f = Date.now() + 2500; /* il giro sui file in rete è ogni 5 s: deve arrivare prima, dal salvataggio */ while (Date.now() < f) { if (eventi.join("").includes("event: css")) return true; await pausa(200); } return false; })();
      assert(okCss, "evento css non arrivato: " + eventi.join(""));
      fs.writeFileSync(path.join(cart, "index.php"), "<?php echo 1; ?>");
      const okPhp = await (async () => { const f = Date.now() + 8000; while (Date.now() < f) { if (eventi.join("").includes("event: ricarica")) return true; await pausa(200); } return false; })();
      assert(okPhp, "evento ricarica non arrivato");
      flusso.destroy();
    } finally { await live.ferma(); finto.close(); }
  });
  await prova("Live PHP: comando e pulsante registrati", async () => {
    const tutti = await vscode.commands.getCommands(true);
    assert(tutti.includes("scarpa.livePhp") && tutti.includes("scarpa.livePhpIndirizzo"));
  });
  await prova("Live PHP: il pulsante in basso compare solo nelle cartelle con file .php", async () => {
    const LP = L._prova, wf = vscode.workspace.workspaceFolders[0].uri.fsPath;
    for (const f of fs.readdirSync(wf).filter(f => f.endsWith(".php"))) fs.unlinkSync(path.join(wf, f));
    let visibile = null;
    const orig = { show: LP.barra.show.bind(LP.barra), hide: LP.barra.hide.bind(LP.barra) };
    LP.barra.show = () => { visibile = true; orig.show(); }; LP.barra.hide = () => { visibile = false; orig.hide(); };
    LP.mostra(); await pausa(1500);
    assert.strictEqual(visibile, false, "visibile in una cartella senza PHP");
    fs.writeFileSync(path.join(wf, "pagina.php"), "<?php echo 1; ?>");
    LP.mostra(); await pausa(1500);
    assert.strictEqual(visibile, true, "nascosto con un file .php");
    fs.unlinkSync(path.join(wf, "pagina.php"));
    LP.barra.show = orig.show; LP.barra.hide = orig.hide; LP.mostra();
  });
  // ---------- F5 e Shift+F5 coi socket ----------
  const SK = require(path.join(est.extensionPath, "socket.js"));
  await prova("F5 dei socket solo dove c'è un server: altrove resta al debugger", async () => {
    const d = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "f5-"));
    fs.writeFileSync(path.join(d, "Ciao.java"), "public class Ciao { public static void main(String[] a) { System.out.println(1); } }");
    assert.deepStrictEqual(SK._trova(d), { server: undefined, client: undefined });
    fs.writeFileSync(path.join(d, "Server.java"), "import java.net.*; public class Server { public static void main(String[] a) throws Exception { new ServerSocket(5000); } }");
    fs.writeFileSync(path.join(d, "Client.java"), "import java.net.*; public class Client { public static void main(String[] a) throws Exception { new Socket(\"localhost\", 5000); } }");
    const t = SK._trova(d);
    assert(t.server.endsWith("Server.java") && t.client.endsWith("Client.java"));
    for (const k of est.packageJSON.contributes.keybindings.filter(k => k.key === "f5"))
      assert(/scarpa\.javaAperto/.test(k.when) && /!inDebugMode/.test(k.when), "F5 senza condizione: " + k.when);
  });
  await prova("Shift+F5 chiude solo i terminali Server e Client, non quelli dello studente", async () => {
    const studente = vscode.window.createTerminal({ name: "Studente" });
    const finti = ["Server", "Client"].map(n => vscode.window.createTerminal({ name: n }));
    await pausa(1500);
    await vscode.commands.executeCommand("scarpa.socketFerma", {});
    await pausa(2500);
    const nomi = vscode.window.terminals.map(t => t.name);
    assert(nomi.includes("Studente"), "chiuso anche il terminale dello studente: " + JSON.stringify(nomi));
    assert(!nomi.includes("Server") && !nomi.includes("Client"), "Server/Client ancora aperti: " + JSON.stringify(nomi));
    studente.dispose(); finti.forEach(t => t.dispose());
  });
  // ---------- nuovo progetto ----------
  let radice;
  await prova("nuovo progetto: struttura src/bin/lib e impostazioni Java", async () => {
    const r = await P.fineProgetto({ nome: "Progetto Prova", cartellaMadre: lavoro, separate: true, moduleInfo: false });
    assert(!r.errore, r.errore);
    radice = r.radice;
    for (const n of ["src", "bin", "lib", ".vscode/settings.json"]) assert(fs.existsSync(path.join(radice, n)), "manca " + n);
    const s = JSON.parse(fs.readFileSync(path.join(radice, ".vscode/settings.json"), "utf8"));
    assert.deepStrictEqual(s["java.project.sourcePaths"], ["src"]);
  });
  await prova("nuovo progetto: rifiuta una cartella già piena", async () => {
    fs.writeFileSync(path.join(radice, "src", "x.txt"), "x");
    const r = await P.fineProgetto({ nome: "Progetto Prova", cartellaMadre: lavoro, separate: true });
    assert(r.errore, "doveva dare errore");
  });
  await prova("nuovo progetto: module-info e struttura senza src", async () => {
    const r = await P.fineProgetto({ nome: "Modulare", cartellaMadre: lavoro, separate: false, moduleInfo: true, nomeModulo: "it.scarpa.mod" });
    assert(!r.errore, r.errore);
    assert(/module it\.scarpa\.mod/.test(fs.readFileSync(path.join(r.radice, "module-info.java"), "utf8")));
  });
  await prova("posizione predefinita: «Imposta come predefinita» viene ricordata", async () => {
    const madre = path.join(lavoro, "AltraCartella");
    const r = await P.fineProgetto({ nome: "P2", cartellaMadre: madre, separate: true, rendiPredefinita: true });
    assert(!r.errore, r.errore);
    assert.strictEqual(P.cartellaProgetti(), madre);
  });

  // ---------- package dal punto in cui si clicca ----------
  await prova("contesto: cartella src/it/scarpa -> package it.scarpa", async () => {
    const d = path.join(radice, "src", "it", "scarpa"); fs.mkdirSync(d, { recursive: true });
    const c = P.contesto(vscode.Uri.file(d));
    assert.strictEqual(c.pkg, "it.scarpa"); assert.strictEqual(path.resolve(c.src).toLowerCase(), path.resolve(radice, "src").toLowerCase());
  });
  await prova("contesto: nodo della vista Java Projects (uri come testo)", async () => {
    const d = path.join(radice, "src", "it", "scarpa");
    assert.strictEqual(P.contesto({ uri: vscode.Uri.file(d).toString() }).pkg, "it.scarpa");
  });
  await prova("contesto: clic su un file .java -> package della sua cartella", async () => {
    const f = path.join(radice, "src", "it", "scarpa", "Tmp.java"); fs.writeFileSync(f, "");
    assert.strictEqual(P.contesto(vscode.Uri.file(f)).pkg, "it.scarpa"); fs.unlinkSync(f);
  });

  // ---------- nuove classi ----------
  const src = path.join(radice, "src");
  const base = { src, visibilita: "public", interfacce: [], commenti: false };
  await prova("nuova classe con main, interfaccia, enum, record, classe astratta", async () => {
    for (const [m, tipo] of [
      [{ ...base, pkg: "it.scarpa", nome: "Main", superclasse: "java.lang.Object", main: true, costruttori: true }, "classe"],
      [{ ...base, pkg: "it.scarpa.zoo", nome: "Animale", abstract: true, superclasse: "java.lang.Object", interfacce: ["java.io.Serializable"], costruttori: true, commenti: true }, "classe"],
      [{ ...base, pkg: "it.scarpa.zoo", nome: "Cane", final: true, superclasse: "it.scarpa.zoo.Animale", costruttori: true }, "classe"],
      [{ ...base, pkg: "it.scarpa.zoo", nome: "Parlante", interfacce: ["java.lang.Runnable"] }, "interfaccia"],
      [{ ...base, pkg: "it.scarpa", nome: "Colore", main: true }, "enum"],
      [{ ...base, pkg: "it.scarpa", nome: "Punto" }, "record"],
    ]) { const r = P.fineTipo(m, tipo, "prova"); assert(!r.errore, m.nome + ": " + r.errore); }
  });
  await prova("nuova classe: rifiuta doppioni, nomi non validi e parole riservate", async () => {
    assert(P.fineTipo({ ...base, pkg: "it.scarpa", nome: "Main" }, "classe").errore, "doppione accettato");
    assert(P.fineTipo({ ...base, pkg: "it.scarpa", nome: "class" }, "classe").errore, "parola riservata accettata");
    assert(P.fineTipo({ ...base, pkg: "it.1scarpa", nome: "X" }, "classe").errore, "package non valido accettato");
    assert(P.fineTipo({ ...base, pkg: "", nome: "2X" }, "classe").errore, "nome non valido accettato");
  });
  await prova("le classi generate compilano e il Run (java-esegui) le esegue col package", async () => {
    fs.writeFileSync(path.join(src, "it", "scarpa", "Main.java"),
      "package it.scarpa;\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println(\"funziona \" + new it.scarpa.zoo.Cane().getClass().getName());\n    }\n}\n");
    const r = cp.spawnSync("cmd", ["/c", "java-esegui", path.join(src, "it", "scarpa", "Main.java")], { encoding: "utf8", env: process.env, timeout: 120000 });
    assert.strictEqual(r.status, 0, (r.stdout || "") + (r.stderr || ""));
    assert(/funziona it\.scarpa\.zoo\.Cane/.test(r.stdout), r.stdout);
  });

  // ---------- importa ----------
  await prova("importa: zip con un progetto Eclipse dentro", async () => {
    const ecl = path.join(lavoro, "esporta", "VecchioEclipse");
    fs.mkdirSync(path.join(ecl, "src", "a"), { recursive: true });
    fs.writeFileSync(path.join(ecl, ".project"), "<projectDescription><name>VecchioEclipse</name></projectDescription>");
    fs.writeFileSync(path.join(ecl, ".classpath"), "<classpath/>");
    fs.writeFileSync(path.join(ecl, "src", "a", "A.java"), "package a; public class A {}");
    const zip = path.join(lavoro, "esportato.zip");
    const t = cp.spawnSync("tar", ["-a", "-cf", zip, "-C", path.join(lavoro, "esporta"), "VecchioEclipse"], { encoding: "utf8" });
    assert.strictEqual(t.status, 0, t.stderr);
    const dove = W.estraiZip(zip, path.join(lavoro, "importati"));
    const prog = W.progettiIn(dove);
    assert.strictEqual(prog.length, 1); assert.strictEqual(path.basename(prog[0]), "VecchioEclipse");
    assert.strictEqual(W.preparaProgetto(prog[0]), false, "un progetto Eclipse non va toccato");
  });
  await prova("importa: cartella con progetto semplice (solo src) riceve le impostazioni", async () => {
    const s = path.join(lavoro, "semplice"); fs.mkdirSync(path.join(s, "src"), { recursive: true });
    assert.deepStrictEqual(W.progettiIn(s), [s]);
    assert.strictEqual(W.preparaProgetto(s), true);
    assert(fs.existsSync(path.join(s, ".vscode", "settings.json")));
  });
  await prova("importa: nome già usato -> «(2)»", async () => {
    fs.mkdirSync(path.join(lavoro, "X"), { recursive: true });
    assert.strictEqual(path.basename(W.nomeLibero(lavoro, "X")), "X (2)");
  });

  // ---------- file di Office ----------
  const campioni = path.join(__dirname, "campioni");   // file di esempio nel repository
  for (const [file, atteso] of [["dispensa.docx", "cweijan.officeViewer"], ["slide.pptx", "cweijan.officeViewer"], ["voti.xlsx", "gc-excelviewer-excel-editor"]]) {
    await prova(`${file} si apre con ${atteso}`, async () => {
      const f = path.join(campioni, file);
      assert(fs.existsSync(f), "manca il file di prova " + f);
      await vscode.commands.executeCommand("vscode.open", vscode.Uri.file(f));
      await pausa(2500);
      const t = schede().find(t => t.label === file);
      assert(t, "scheda non aperta: " + JSON.stringify(schede().map(t => t.label)));
      assert(t.input && t.input.viewType === atteso, "aperto con " + (t.input && t.input.viewType));
    });
  }
  await prova("Markdown, CSV e SVG restano testo modificabile", async () => {
    const a = vscode.workspace.getConfiguration("workbench").get("editorAssociations");
    for (const e of ["*.md", "*.csv", "*.svg"]) assert.strictEqual(a[e], "default", e);
  });
  await chiudiSchede();
  // ---------- le finestre si aprono davvero ----------
  for (const [cmd, titolo, arg] of [
    ["scarpa.nuovoProgetto", "Nuovo progetto Java"], ["scarpa.nuovaClasse", "Nuova classe Java", vscode.Uri.file(src)],
    ["scarpa.nuovaClasseAstratta", "Nuova classe Java", vscode.Uri.file(src)], ["scarpa.nuovaInterfaccia", "Nuova interfaccia Java", vscode.Uri.file(src)],
    ["scarpa.nuovoEnum", "Nuovo enum Java", vscode.Uri.file(src)], ["scarpa.nuovoRecord", "Nuovo record Java", vscode.Uri.file(src)],
  ]) {
    await prova(`la finestra «${titolo}» si apre (${cmd})`, async () => {
      await chiudiSchede();
      await vscode.commands.executeCommand(cmd, arg);
      await pausa(800);
      const t = schede().map(t => t.label);
      assert(t.some(l => l.toLowerCase() === titolo.toLowerCase()), "schede aperte: " + JSON.stringify(t));
    });
  }
  await chiudiSchede();

  await prova("Java segnala gli errori nel codice (supporto Java di Red Hat)", async () => {
    const ws = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const d = path.join(ws, "src"); fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, "ConErrore.java");
    fs.writeFileSync(f, "public class ConErrore {\n    public static void main(String[] args) {\n        int x = \"testo\";\n    }\n}\n");
    const doc = await vscode.workspace.openTextDocument(f); await vscode.window.showTextDocument(doc);
    const ok = await (async () => { const fine = Date.now() + 180000; while (Date.now() < fine) {
      if (vscode.languages.getDiagnostics(doc.uri).some(x => x.severity === vscode.DiagnosticSeverity.Error)) return true; await pausa(1000); } return false; })();
    const diag = vscode.languages.getDiagnostics(doc.uri).map(x => x.message);
    await chiudiSchede(); fs.rmSync(d, { recursive: true, force: true });
    assert(ok, "nessun errore segnalato in 3 minuti: " + JSON.stringify(diag));
  });
  // la prova del debugger Java (F5 fuori dai socket) è in solo-debug.js: nel giro completo la disturbano i file delle prove prima
  await prova("C: clangd (dentro l'app) segnala gli errori senza scaricare niente", async () => {
    const ws = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const f = path.join(ws, "errore.c");
    fs.writeFileSync(f, "#include <stdio.h>\nint main(void) {\n    int x = \"testo\";\n    printf(\"%d\\n\", y);\n    return 0;\n}\n");
    const doc = await vscode.workspace.openTextDocument(f); await vscode.window.showTextDocument(doc);
    const fine = Date.now() + 90000; let diag = [];
    while (Date.now() < fine) { diag = vscode.languages.getDiagnostics(doc.uri); if (diag.some(d => d.severity === vscode.DiagnosticSeverity.Error)) break; await pausa(1000); }
    await chiudiSchede(); fs.rmSync(f, { force: true });
    assert(diag.some(d => d.severity === vscode.DiagnosticSeverity.Error && /undeclared|y/.test(d.message)), "clangd non segnala: " + JSON.stringify(diag.map(d => d.message)));
    assert(!diag.some(d => /stdio\.h.*not found/.test(d.message)), "clangd non trova stdio.h: " + JSON.stringify(diag.map(d => d.message)));
  });
  await prova("C: «Formatta documento» funziona (clang-format dentro l'app)", async () => {
    const ws = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const f = path.join(ws, "brutto.c");
    fs.writeFileSync(f, "int main(void){int a=1;if(a){return   a;}return 0;}\n");
    const doc = await vscode.workspace.openTextDocument(f); await vscode.window.showTextDocument(doc);
    const prima = doc.getText(); let dopo = prima;
    const fine = Date.now() + 30000;
    while (Date.now() < fine && dopo === prima) { await vscode.commands.executeCommand("editor.action.formatDocument"); await pausa(1500); dopo = doc.getText(); }
    await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor").then(() => {}, () => {});
    await chiudiSchede(); fs.rmSync(f, { force: true });
    assert(dopo !== prima && dopo.split("\n").length > 3, "non formattato: " + JSON.stringify(dopo));
  });
  // «FINE» dice che il giro è arrivato in fondo: senza, collaudo.ps1 lo dà per interrotto (es. finestra ricaricata)
  fs.writeFileSync(path.join(__dirname, "risultati.txt"), esiti.join("\n") + "\nFINE\n");
  if (esiti.some(e => e.startsWith("ERR"))) throw new Error("collaudo con errori");
};
