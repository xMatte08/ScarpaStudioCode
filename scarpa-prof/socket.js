// F5 sui file Java: esercizi coi socket. Server e client si riconoscono dal codice, non dal nome:
//   server = classe con main che usa "new ServerSocket(", client = classe con main che usa "new Socket(".
// F5 ferma quelli vecchi, chiude i terminali e la barra laterale, poi apre due terminali affiancati e puliti:
// a sinistra il server, a destra il client (che parte quando il server è in ascolto). Shift+F5 ferma tutto.
// In una cartella senza server, F5 avvia il file aperto come il pulsante Run.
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

exports.attiva = (vscode, ctx) => {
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

  ctx.subscriptions.push(
    vscode.commands.registerCommand("scarpa.socketAvvia", async () => {
      const ed = vscode.window.activeTextEditor;
      if (!ed || !ed.document.fileName.endsWith(".java")) return;
      await ed.document.save();
      cartella = vscode.workspace.getWorkspaceFolder(ed.document.uri) || vscode.TaskScope.Workspace;
      const { server, client } = trova(path.dirname(ed.document.fileName));
      await ferma();
      await vscode.commands.executeCommand("workbench.action.terminal.killAll");
      await vscode.commands.executeCommand("workbench.action.closeSidebar");
      if (!server || !client) { await compito("Programma", "cmd", ["/c", "java-esegui", ed.document.fileName], false); return; }
      await compito("Server", "cmd", ["/c", "java-esegui", server], true);
      await compito("Client", "powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
        path.join(ctx.extensionPath, "socket-client.ps1"), path.basename(server, ".java"), client], false);
    }),
    vscode.commands.registerCommand("scarpa.socketFerma", ferma)
  );
};
