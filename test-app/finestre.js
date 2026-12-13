// Collaudo delle finestre VERE (webview) dentro l'app: questo file apre le procedure guidate e aspetta;
// guida-finestre.js (fuori dall'app, via Chrome DevTools Protocol) compila i campi e preme Fine/Invio.
const vscode = require("vscode");
const fs = require("fs");
const os = require("os");
const path = require("path");

const esiti = [];
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function aspetta(cond, ms) { const fine = Date.now() + ms; while (Date.now() < fine) { if (cond()) return true; await pausa(300); } return false; }
function segna(nome, ok, extra) { esiti.push((ok ? "OK   " : "ERR  ") + nome + (extra ? " -> " + extra : "")); }

exports.run = async function () {
  const est = vscode.extensions.getExtension("scarpastudio.scarpa-prof");
  if (!est.isActive) await est.activate();
  const P = require(path.join(est.extensionPath, "java-wizard.js"))._prova;
  const lavoro = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "finestre-ssc-"));
  const fase = path.join(__dirname, "fase.txt");
  const dichiara = f => fs.writeFileSync(fase, f);

  // progetto di partenza e cartella predefinita dentro la cartella di lavoro
  const r = await P.fineProgetto({ nome: "Base", cartellaMadre: lavoro, separate: true, rendiPredefinita: true });
  const src = path.join(r.radice, "src");
  fs.mkdirSync(path.join(src, "it", "scarpa"), { recursive: true });

  // 1) Nuova classe dal tasto destro su src/it/scarpa: la guida scrive "Persona", spunta main e preme Fine
  dichiara("classe");
  await vscode.commands.executeCommand("scarpa.nuovaClasse", vscode.Uri.file(path.join(src, "it", "scarpa")));
  const f1 = path.join(src, "it", "scarpa", "Persona.java");
  const c1 = await aspetta(() => fs.existsSync(f1), 60000);
  segna("finestra vera Nuova classe: Fine crea it/scarpa/Persona.java", c1);
  if (c1) {
    const testo = fs.readFileSync(f1, "utf8");
    segna("Persona.java ha package e main", /^package it\.scarpa;/.test(testo) && /static void main/.test(testo), testo.split("\n")[0]);
    await aspetta(() => vscode.window.activeTextEditor && /Persona\.java$/.test(vscode.window.activeTextEditor.document.fileName), 5000);
    segna("la classe nuova si apre nell'editor", !!(vscode.window.activeTextEditor && /Persona\.java$/.test(vscode.window.activeTextEditor.document.fileName)));
  }

  // 2) Nuova interfaccia confermata con INVIO
  dichiara("invio");
  await vscode.commands.executeCommand("scarpa.nuovaInterfaccia", vscode.Uri.file(path.join(src, "it", "scarpa")));
  const f2 = path.join(src, "it", "scarpa", "Saluta.java");
  segna("finestra vera: Invio nel campo Nome = Fine", await aspetta(() => fs.existsSync(f2), 60000));

  // 3) doppione: la finestra deve mostrare l'errore e restare aperta (la guida legge il messaggio)
  dichiara("doppione");
  await vscode.commands.executeCommand("scarpa.nuovaClasse", vscode.Uri.file(path.join(src, "it", "scarpa")));
  const esito3 = path.join(__dirname, "doppione.txt");
  const ok3 = await aspetta(() => fs.existsSync(esito3), 60000);
  const msg3 = ok3 ? fs.readFileSync(esito3, "utf8") : "";
  segna("finestra vera: un doppione mostra l'errore", /esiste già/.test(msg3), msg3);
  for (const t of vscode.window.tabGroups.all.flatMap(g => g.tabs)) await vscode.window.tabGroups.close(t).catch(() => {});

  // 4) Nuovo progetto: la guida scrive il nome e preme Fine (posizione predefinita = cartella di lavoro)
  dichiara("progetto");
  await vscode.commands.executeCommand("scarpa.nuovoProgetto");
  const ok4 = await aspetta(() => fs.existsSync(path.join(lavoro, "ProgettoUI", "src")), 60000);
  segna("finestra vera Nuovo progetto: Fine crea ProgettoUI con src", ok4);

  dichiara("fine");
  fs.writeFileSync(path.join(__dirname, "risultati-finestre.txt"), esiti.join("\n") + "\n");
};
