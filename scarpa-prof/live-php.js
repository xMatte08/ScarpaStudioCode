// «Live PHP»: le pagine PHP le esegue il server vero (Apache della scuola o di casa); ScarpaStudioCode fa
// da tramite su http://127.0.0.1:<porta> e aggiunge alla pagina un pezzettino che:
//   - quando salvi un CSS, cambia lo stile al volo SENZA ricaricare (i campi del form restano);
//   - quando salvi PHP/HTML/JS, ricarica la pagina.
// Prima di avvisare il browser aspetta che il server abbia davvero il file nuovo (cartelle di rete, Nextcloud).
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cp = require("child_process");

const ESTENSIONI = new Set([".php", ".html", ".htm", ".css", ".js", ".inc", ".json", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".txt", ".xml"]);
const STATICI = new Set([".css", ".js", ".html", ".htm", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".txt", ".json", ".xml"]);
const MAX_FILE = 4000;          // cartella locale: controllo veloce di riserva
const MAX_FILE_RETE = 600;      // cartella di rete: pochi file, controllo lento (il server è di tutti)

// ---------- cartella locale -> indirizzo sul server (puro, provabile) ----------
// \\server\utente\public_html\progetto  ->  http://server/~utente/progetto/
function indirizzoDa(percorso, unitaDiRete = {}) {
  let p = percorso.replace(/\//g, "\\");
  const m0 = /^([a-zA-Z]):(\\.*)?$/.exec(p);
  if (m0 && unitaDiRete[m0[1].toUpperCase()]) p = unitaDiRete[m0[1].toUpperCase()].replace(/\\$/, "") + (m0[2] || "");
  const m = /^\\\\([^\\]+)\\([^\\]+)\\public_html(\\.*)?$/i.exec(p);
  if (!m) return null;
  const resto = (m[3] || "").split("\\").filter(Boolean).map(encodeURIComponent).join("/");
  return `http://${m[1]}/~${m[2]}/${resto ? resto + "/" : ""}`;
}
// unità di rete collegate (Z: -> \\server\utente), lette da "net use"
function unitaDiRete() {
  const u = {};
  try {
    const r = cp.spawnSync("net", ["use"], { encoding: "utf8", timeout: 4000, windowsHide: true });
    for (const riga of (r.stdout || "").split(/\r?\n/)) {
      const m = /\b([A-Z]):\s+(\\\\\S+)/.exec(riga);
      if (m) u[m[1]] = m[2];
    }
  } catch { }
  return u;
}

// ---------- il pezzettino iniettato nella pagina ----------
function scriptCliente(base) {
  return `<script>(()=>{const es=new EventSource("/__scarpa_live/eventi");
es.addEventListener("css",e=>{const f=JSON.parse(e.data);let tocc=0;
 document.querySelectorAll('link[rel~="stylesheet"]').forEach(l=>{const u=new URL(l.href,location.href);
  if(!f.length||f.some(x=>u.pathname.endsWith(x))){u.searchParams.set("_live",Date.now());const n=l.cloneNode();n.href=u.href;
   n.onload=()=>l.remove();n.onerror=()=>l.remove();l.after(n);tocc++;}});
 if(!tocc)location.reload();});
es.addEventListener("ricarica",()=>location.reload());
console.log("ScarpaStudioCode Live PHP attivo");})();</script>`;
}

// ---------- server tramite ----------
class LivePhp {
  constructor(opz) {
    this.cartella = opz.cartella;            // cartella locale del progetto
    this.base = new URL(opz.indirizzo);      // http://server/~utente/progetto/
    this.porta = opz.porta || 0;
    this.log = opz.log || (() => { });
    this.ritardoPhp = opz.ritardoPhp;        // se non dato: 400 ms sulle cartelle di rete, altrimenti stimato
    // cartella di rete (\\server\... o unità collegata) = il file è sul server appena salvato;
    // cartella locale sincronizzata (Nextcloud, OneDrive...) = arriva sul server dopo qualche secondo
    this.diRete = opz.diRete ?? /^\\\\/.test(this.cartella);
    this.latenza = null;                     // ultima attesa misurata sui file statici (ms)
    this.clienti = new Set();
    this.stato = new Map();                  // file -> mtime
    this.timer = null;
  }
  get origine() { return `http://127.0.0.1:${this.porta}`; }
  urlLocale(rel) { return this.origine + this.base.pathname + rel.split(path.sep).map(encodeURIComponent).join("/"); }
  urlServer(rel) { return new URL(rel.split(path.sep).map(encodeURIComponent).join("/"), this.base).href; }

  avvia() {
    return new Promise((ok, ko) => {
      this.srv = http.createServer((q, r) => this.gestisci(q, r));
      this.srv.on("error", ko);
      this.srv.listen(this.porta, "127.0.0.1", () => { this.porta = this.srv.address().port; this.fotografa();
        // il segnale vero è il salvataggio (notifica); il giro sui file serve solo per le modifiche fatte da fuori
        this.timer = setInterval(() => this.controlla(), this.diRete ? 5000 : 700); ok(this); });
    });
  }
  ferma() {
    clearInterval(this.timer);
    for (const c of this.clienti) { try { c.end(); } catch { } }
    this.clienti.clear();
    return new Promise(r => this.srv ? this.srv.close(() => r()) : r());
  }

  gestisci(q, r) {
    if (q.url.startsWith("/__scarpa_live/eventi")) {
      r.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
      r.write(": ciao\n\n"); this.clienti.add(r); q.on("close", () => this.clienti.delete(r)); return;
    }
    const dest = new URL(q.url, this.base.origin);
    const mod = dest.protocol === "https:" ? https : http;
    const intest = { ...q.headers, host: dest.host };
    delete intest["accept-encoding"];                 // niente gzip: l'HTML va modificato
    if (intest.origin) intest.origin = this.base.origin;
    if (intest.referer) intest.referer = intest.referer.replace(this.origine, this.base.origin);
    const p = mod.request(dest, { method: q.method, headers: intest }, s => {
      const h = { ...s.headers };
      if (h.location) h.location = h.location.replace(this.base.origin, this.origine);
      if (h["set-cookie"]) h["set-cookie"] = [].concat(h["set-cookie"]).map(c => c.replace(/;\s*domain=[^;]*/i, "").replace(/;\s*secure/i, ""));
      h["cache-control"] = "no-store";
      const html = /text\/html/i.test(h["content-type"] || "");
      if (!html) { r.writeHead(s.statusCode, h); s.pipe(r); return; }
      const pezzi = []; s.on("data", d => pezzi.push(d)); s.on("end", () => {
        let t = Buffer.concat(pezzi).toString("utf8");
        const sc = scriptCliente(this.base.pathname);
        t = /<\/body>/i.test(t) ? t.replace(/<\/body>(?![\s\S]*<\/body>)/i, sc + "</body>") : t + sc;
        const b = Buffer.from(t, "utf8"); delete h["content-length"]; delete h["transfer-encoding"]; h["content-length"] = b.length;
        r.writeHead(s.statusCode, h); r.end(b);
      });
    });
    p.on("error", e => { r.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" }); r.end("Live PHP: il server " + this.base.origin + " non risponde (" + e.message + ")"); });
    q.pipe(p);
  }

  // ---------- controllo dei file (a giro: sulle cartelle di rete gli avvisi di Windows non arrivano) ----------
  elenco() {
    const out = []; const giu = d => {
      let voci; try { voci = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const v of voci) {
        if (out.length >= (this.diRete ? MAX_FILE_RETE : MAX_FILE)) return;
        if (v.name.startsWith(".") || v.name === "node_modules" || v.name === "vendor") continue;
        const f = path.join(d, v.name);
        if (v.isDirectory()) giu(f); else if (ESTENSIONI.has(path.extname(v.name).toLowerCase())) out.push(f);
      }
    }; giu(this.cartella); return out;
  }
  fotografa() { this.stato.clear(); for (const f of this.elenco()) { try { this.stato.set(f, fs.statSync(f).mtimeMs); } catch { } } }
  async controlla() {
    if (this.occupato) return; this.occupato = true;
    try {
      const cambiati = [];
      const ora = new Map();
      for (const f of this.elenco()) { let m; try { m = fs.statSync(f).mtimeMs; } catch { continue; } ora.set(f, m); if (this.stato.get(f) !== m) cambiati.push(f); }
      const tolti = [...this.stato.keys()].filter(f => !ora.has(f));
      this.stato = ora;
      if (!cambiati.length && !tolti.length) return;
      const rel = cambiati.map(f => path.relative(this.cartella, f));
      await this.aspettaServer(cambiati, rel);
      const soloCss = !tolti.length && rel.every(f => path.extname(f).toLowerCase() === ".css");
      if (soloCss) this.manda("css", rel.map(f => "/" + f.split(path.sep).map(encodeURIComponent).join("/")));
      else this.manda("ricarica", {});
      this.log(`${soloCss ? "CSS aggiornato" : "pagina ricaricata"}: ${rel.join(", ") || "file tolti"}`);
    } finally { this.occupato = false; }
  }
  // finché il server non dà il file nuovo, non si avvisa il browser (max 10 s)
  async aspettaServer(file, rel) {
    const statici = file.map((f, i) => [f, rel[i]]).filter(([f]) => STATICI.has(path.extname(f).toLowerCase()));
    const t0 = Date.now(), fine = t0 + 15000;
    for (const [f, r] of statici) {
      let atteso; try { atteso = hash(fs.readFileSync(f)); } catch { continue; }
      while (Date.now() < fine) {
        const ricevuto = await scarica(this.urlServer(r) + "?_live=" + Date.now()).catch(() => null);
        if (ricevuto && hash(ricevuto) === atteso) break;
        await new Promise(x => setTimeout(x, 300));
      }
    }
    if (statici.length) this.latenza = Date.now() - t0;
    if (statici.length < file.length) {      // c'è del PHP: non si può confrontare, si aspetta
      const attesa = this.ritardoPhp ?? (this.diRete ? 400 : Math.max(2500, Math.round((this.latenza ?? 4000) * 1.6)));
      await new Promise(r => setTimeout(r, Math.max(0, attesa - (Date.now() - t0))));
    }
  }
  // salvataggio da ScarpaStudioCode: si sa subito quale file è cambiato, senza cercarlo sul server
  async notifica(file) {
    if (!file || path.relative(this.cartella, file).startsWith("..") || !ESTENSIONI.has(path.extname(file).toLowerCase())) return;
    while (this.occupato) await new Promise(r => setTimeout(r, 50));
    this.occupato = true;
    try {
      let m; try { m = fs.statSync(file).mtimeMs; } catch { return; }
      if (this.stato.get(file) === m) return;     // l'ha già visto il giro sui file: niente doppio avviso
      this.stato.set(file, m);
      const rel = [path.relative(this.cartella, file)];
      await this.aspettaServer([file], rel);
      if (path.extname(file).toLowerCase() === ".css") this.manda("css", rel.map(f => "/" + f.split(path.sep).map(encodeURIComponent).join("/")));
      else this.manda("ricarica", {});
      this.log(`salvato ${rel[0]}`);
    } finally { this.occupato = false; }
  }
  manda(evento, dati) { const m = `event: ${evento}\ndata: ${JSON.stringify(dati)}\n\n`; for (const c of this.clienti) { try { c.write(m); } catch { } } }
}

function hash(b) { return crypto.createHash("sha1").update(b).digest("hex"); }
function scarica(url) {
  return new Promise((ok, ko) => {
    const mod = url.startsWith("https:") ? https : http;
    mod.get(url, { headers: { "Cache-Control": "no-cache" } }, s => { const p = []; s.on("data", d => p.push(d)); s.on("end", () => s.statusCode < 400 ? ok(Buffer.concat(p)) : ko(new Error(s.statusCode))); }).on("error", ko);
  });
}

// ---------- integrazione con ScarpaStudioCode ----------
function attiva(vscode, ctx, log) {
  let attivo = null;
  const barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 101);
  barra.command = "scarpa.livePhp";
  function mostra() {
    if (attivo) { barra.text = `$(circle-filled) Live PHP :${attivo.porta}`; barra.tooltip = `Live PHP attivo su ${attivo.base.href}\nClic per fermarlo`; barra.show(); return; }
    barra.text = "$(broadcast) Live PHP"; barra.tooltip = "Apri la pagina dal server vero (Apache) con aggiornamento automatico";
    // solo dove ci sono file .php (non nei progetti Java o C)
    if (!(vscode.workspace.workspaceFolders || []).length) { barra.hide(); return; }
    vscode.workspace.findFiles("**/*.php", "**/{node_modules,vendor,.git}/**", 1)
      .then(f => { if (attivo) return; if (f.length) barra.show(); else barra.hide(); }, () => barra.hide());
  }
  mostra();
  const php = vscode.workspace.createFileSystemWatcher("**/*.php", false, true, false);
  ctx.subscriptions.push(php, php.onDidCreate(mostra), php.onDidDelete(mostra));
  ctx.subscriptions.push(barra, vscode.workspace.onDidChangeWorkspaceFolders(mostra), { dispose: () => attivo && attivo.ferma() },
    vscode.workspace.onDidSaveTextDocument(d => { if (attivo && d.uri.scheme === "file") attivo.notifica(d.uri.fsPath); }));

  async function indirizzo(cartella) {
    const salvati = ctx.globalState.get("livePhp.indirizzi") || {};
    const auto = indirizzoDa(cartella, unitaDiRete());
    if (auto) return auto;
    if (salvati[cartella]) return salvati[cartella];
    const v = await vscode.window.showInputBox({
      title: "Live PHP: indirizzo della cartella sul server",
      prompt: `Che indirizzo ha questa cartella nel browser?  (${cartella})`,
      placeHolder: "es. http://server/~utente/progetto/", ignoreFocusOut: true,
      validateInput: s => /^https?:\/\/[^/]+\/.*/.test(s.trim()) ? null : "Scrivi l'indirizzo completo, con http://"
    });
    if (!v) return null;
    const ind = v.trim().endsWith("/") ? v.trim() : v.trim() + "/";
    salvati[cartella] = ind; await ctx.globalState.update("livePhp.indirizzi", salvati);
    return ind;
  }

  async function avvia(fileDaAprire) {
    const wf = (vscode.workspace.workspaceFolders || [])[0];
    if (!wf) return vscode.window.showWarningMessage("Live PHP: apri prima la cartella del progetto (File > Open Folder).");
    const ed = vscode.window.activeTextEditor;
    const dove = fileDaAprire || (ed && ed.document.uri.scheme === "file" ? ed.document.uri.fsPath : null);
    const cartWs = (dove && vscode.workspace.getWorkspaceFolder(vscode.Uri.file(dove))) || wf;
    const cartella = cartWs.uri.fsPath;
    const ind = await indirizzo(cartella);
    if (!ind) return;
    const reti = unitaDiRete();
    const diRete = /^\\\\/.test(cartella) || !!reti[cartella.slice(0, 1).toUpperCase()];
    attivo = new LivePhp({ cartella, indirizzo: ind, diRete, log: t => log.info("Live PHP: " + t) });
    try { await attivo.avvia(); } catch (e) { attivo = null; return vscode.window.showErrorMessage("Live PHP non parte: " + e.message); }
    mostra();
    const rel = dove && /\.(php|html?)$/i.test(dove) && !path.relative(cartella, dove).startsWith("..") ? path.relative(cartella, dove) : "";
    const url = rel ? attivo.urlLocale(rel) : attivo.origine + attivo.base.pathname;
    log.info(`Live PHP avviato: ${url} -> ${ind}`);
    vscode.env.openExternal(vscode.Uri.parse(url));
    return attivo;
  }
  async function ferma() { if (attivo) { await attivo.ferma(); attivo = null; mostra(); } }

  ctx.subscriptions.push(
    vscode.commands.registerCommand("scarpa.livePhp", async u => attivo ? ferma() : avvia(u && u.fsPath)),
    vscode.commands.registerCommand("scarpa.livePhpIndirizzo", async () => {
      const wf = (vscode.workspace.workspaceFolders || [])[0]; if (!wf) return;
      const s = ctx.globalState.get("livePhp.indirizzi") || {}; delete s[wf.uri.fsPath]; await ctx.globalState.update("livePhp.indirizzi", s);
      await ferma(); avvia();
    })
  );
  module.exports._prova = { avvia, ferma, stato: () => attivo, barra, mostra };
}

module.exports = { attiva, indirizzoDa, LivePhp, scriptCliente };
