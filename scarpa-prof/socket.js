// F5 sui file Java: esercizi coi socket. Server e client si riconoscono dal codice, non dal nome:
//   server = classe con main che usa "new ServerSocket(", client = classe con main che usa "new Socket(".
// F5 vale SOLO se nella cartella del file aperto c'è un server (e un client): negli altri casi F5 resta al debugger,
// con i punti di interruzione. F5 ferma server e client vecchi, chiude i loro terminali (non quelli dello studente) e la
// barra laterale (Shift+F5 la riapre), poi apre due terminali affiancati e puliti: a sinistra il server, a destra il
// client (che parte quando il server è in ascolto). Shift+F5 ferma tutto.
const fs = require("fs");
const path = require("path");

function trova(dir) {
  const conMain = fs.readdirSync(dir).filter(f => f.endsWith(".java"))
    .map(f => ({ file: path.join(dir, f), testo: fs.readFileSync(path.join(dir, f), "utf8") }))
    .filter(x => /static\s+void\s+main\s*\(/.test(x.testo));
  const server = conMain.find(x => /new\s+ServerSocket\s*\(/.test(x.testo));
  const client = conMain.find(x => x !== server && /new\s+Socket\s*\(/.test(x.testo));
  return { server: server && server.file, client: client && client.file };
}

exports._trova = trova;
exports.attiva = (vscode, ctx) => {
  // solo i terminali aperti da noi: «Server», «Client», «Programma»; quelli dello studente restano
  const nostri = () => vscode.window.terminals.filter(t => /^(Task - )?(Server|Client|Programma)$/.test(t.name));
  const chiudiNostri = async () => {
    const tutti = nostri();
    const chiusi = tutti.map(t => new Promise(ok => {
      const d = vscode.window.onDidCloseTerminal(c => { if (c === t) { d.dispose(); ok(); } });
      setTimeout(ok, 2000);
    }));
    tutti.forEach(t => t.dispose());
    await Promise.all(chiusi);
  };
  const ferma = async () => {
    const vecchie = vscode.tasks.taskExecutions.filter(e => e.task.source === "ScarpaStudioCode");
    const finite = vecchie.map(e => new Promise(ok => {
      const d = vscode.tasks.onDidEndTask(f => { if (f.execution === e) { d.dispose(); ok(); } });
      setTimeout(ok, 3000);
    }));
    vecchie.forEach(e => e.terminate());
    await Promise.all(finite);
  };

  let cartella = vscode.TaskScope.Workspace;
  const compito = (nome, comando, args, primo) => {
    const t = new vscode.Task({ type: "scarpa-socket", nome }, cartella, nome, "ScarpaStudioCode",
      new vscode.ProcessExecution(comando, args), []);
    t.isBackground = true;
    t.presentationOptions = {
      group: "socket", panel: vscode.TaskPanelKind.Dedicated, clear: true, echo: false,
      showReuseMessage: false, reveal: vscode.TaskRevealKind.Always, focus: !primo
    };
    return vscode.tasks.executeTask(t);
  };

  // contesti per le scorciatoie, validi ovunque sia il cursore (codice, terminale, Explorer):
  //   scarpa.javaAperto  = l'ultimo file aperto nell'editor è Java e la sua cartella ha un server e un client -> F5
  // Shift+F5 vale ovunque nella finestra (fuori dal debug): ferma, chiude i nostri terminali, riapre la barra.
  const segna = (k, v) => vscode.commands.executeCommand("setContext", k, v);
  const javaAperto = ed => {
    if (!ed || ed.document.uri.scheme !== "file") return;
    let socket = false;
    if (ed.document.fileName.endsWith(".java")) {
      try { const t = trova(path.dirname(ed.document.fileName)); socket = !!(t.server && t.client); } catch { }
    }
    segna("scarpa.javaAperto", socket);
  };
  javaAperto(vscode.window.activeTextEditor);
  ctx.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(javaAperto),
    // il server può comparire mentre lo studente scrive: si ricontrolla a ogni salvataggio
    vscode.workspace.onDidSaveTextDocument(d => { const ed = vscode.window.activeTextEditor; if (ed && ed.document === d) javaAperto(ed); }));

  ctx.subscriptions.push(
    // barraAperta arriva dalla scorciatoia (contesto sideBarVisible)
    vscode.commands.registerCommand("scarpa.socketAvvia", async (a = {}) => {
      const ed = vscode.window.activeTextEditor;
      if (!ed || !ed.document.fileName.endsWith(".java")) return;
      await ed.document.save();
      cartella = vscode.workspace.getWorkspaceFolder(ed.document.uri) || vscode.TaskScope.Workspace;
      const { server, client } = trova(path.dirname(ed.document.fileName));
      if (!server || !client) return;   // niente socket qui: F5 è del debugger (la scorciatoia non arriva neanche)
      await ferma();
      await chiudiNostri();
      if (a.barraAperta) await vscode.commands.executeCommand("workbench.action.closeSidebar");
      const esegui = (attendi, file) => ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
        path.join(ctx.extensionPath, "socket-client.ps1"), attendi, file];
      await compito("Server", "powershell", esegui("nessuno", server), true);
      await compito("Client", "powershell", esegui(path.basename(server, ".java"), client), false);
    }),
    // funziona ovunque, anche col cursore nel terminale (commandsToSkipShell): il tasto non va al programma.
    // Non dipende da cosa è successo prima: se la barra laterale è chiusa, la riapre sempre (l'ultima vista, di solito l'Explorer).
    vscode.commands.registerCommand("scarpa.socketFerma", async (a = {}) => {
      await ferma();
      await chiudiNostri();   // chiuso l'ultimo, il pannello sparisce
      if (a.barraAperta === false) await vscode.commands.executeCommand("workbench.action.toggleSidebarVisibility");
    })
  );
};
