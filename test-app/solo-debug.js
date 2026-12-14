// Rifà solo la prova del debugger Java (lanciata da collaudo-installer.ps1 -Prova solo-debug.js).
const vscode = require("vscode");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const esiti = [];
async function prova(nome, f) {
  try { await f(); esiti.push("OK   " + nome); }
  catch (e) { esiti.push("ERR  " + nome + " -> " + (e && (e.stack || e.message) || e).toString().split("\n").slice(0, 3).join(" | ")); }
  fs.writeFileSync(path.join(__dirname, "risultati.txt"), esiti.join("\n") + "\n");
}
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function chiudiSchede() { for (const t of vscode.window.tabGroups.all.flatMap(g => g.tabs)) await vscode.window.tabGroups.close(t).catch(() => {}); }
exports.run = async function () {
  await prova("F5 fuori dai socket: il debugger Java parte e si ferma al punto di interruzione", async () => {
    const ws = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const d = path.join(ws, "debug"); fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, "Conta.java");
    fs.writeFileSync(f, "public class Conta {\n    public static void main(String[] args) {\n        int somma = 0;\n        for (int i = 1; i <= 3; i++) {\n            somma += i;\n        }\n        System.out.println(somma);\n    }\n}\n");
    const doc = await vscode.workspace.openTextDocument(f); await vscode.window.showTextDocument(doc);
    const bp = new vscode.SourceBreakpoint(new vscode.Location(doc.uri, new vscode.Position(4, 0)));
    vscode.debug.addBreakpoints([bp]);
    let fermo = null, sessione = null; const eventi = [];
    const d1 = vscode.debug.registerDebugAdapterTrackerFactory("*", { createDebugAdapterTracker: () => ({
      onDidSendMessage: m => { if (m.type === "event") eventi.push(m.event + (m.body && m.body.reason ? ":" + m.body.reason : "")); if (m.type === "event" && m.event === "stopped") fermo = m.body && m.body.reason; } }) });
    const d2 = vscode.debug.onDidStartDebugSession(x => { sessione = x; });
    try {
      // quello che fa F5 quando la scorciatoia dei socket non vale: il comando del debugger
      const fine = Date.now() + 180000;
      while (!sessione && Date.now() < fine) { await vscode.commands.executeCommand("workbench.action.debug.start").then(() => {}, () => {}); await pausa(5000); }
      while (!fermo && Date.now() < fine) await pausa(1000);
      assert(sessione, "il debugger non è partito");
      assert.strictEqual(fermo, "breakpoint", "non si è fermato: " + JSON.stringify({ conf: sessione.configuration, eventi: eventi.slice(0, 30) }));
      assert.strictEqual(sessione.type, "java");
    } finally {
      d1.dispose(); d2.dispose();
      if (vscode.debug.activeDebugSession) await vscode.debug.stopDebugging();
      vscode.debug.removeBreakpoints([bp]);
      await pausa(1500); await chiudiSchede(); fs.rmSync(d, { recursive: true, force: true });
    }
  });
  fs.writeFileSync(path.join(__dirname, "risultati.txt"), esiti.join("\n") + "\nFINE\n");
};
