// Genera le finestre come le vede l'app, con un finto acquireVsCodeApi che salva i messaggi in window.__msgs
const w = require("../scarpa-prof/java-wizard.js"); const fs = require("fs"); const path = require("path");
const out = process.argv[2], src = process.argv[3]; const pannelli = [];
const vscode = { window: { createWebviewPanel: (id, titolo) => { const p = { titolo, webview: { html: "", onDidReceiveMessage() {}, postMessage() {} }, dispose() {} }; pannelli.push(p); return p; },
  activeTextEditor: null, showErrorMessage() {} }, workspace: { workspaceFolders: [], getWorkspaceFolder: () => null, findFiles: async () => [], onDidChangeWorkspaceFolders: () => ({ dispose() {} }),
    createFileSystemWatcher: () => ({ onDidCreate: () => ({}), onDidDelete: () => ({}), dispose() {} }) },
  commands: { registerCommand: (id, f) => ({ id, f }), executeCommand: async () => {} }, Uri: { file: x => ({ fsPath: x }), parse: x => ({ fsPath: x }) }, ViewColumn: { Active: 1 } };
const ctx = { subscriptions: [], globalState: { get: () => undefined, update: async () => {} } };
w.attiva(vscode, ctx);
(async () => {
  for (const c of ctx.subscriptions) if (/nuovoProgetto|nuovaClasse$|nuovaInterfaccia/.test(c.id)) await c.f({ fsPath: src });
  pannelli.forEach((p, i) => {
    const nonce = p.webview.html.match(/nonce-([A-Za-z0-9]+)/)[1];
    const finto = `<script nonce="${nonce}">window.__msgs=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.__msgs.push(m)});</script>`;
    const html = p.webview.html.replace("</head>", "<style>:root{--vscode-font-family:Segoe UI;--vscode-foreground:#ccc;--vscode-editor-background:#1e1e1e;--vscode-input-background:#3c3c3c;--vscode-input-foreground:#ddd;--vscode-button-background:#0e639c;--vscode-button-foreground:#fff;--vscode-button-secondaryBackground:#3a3d41;--vscode-button-secondaryForeground:#fff;--vscode-panel-border:#444;--vscode-sideBar-background:#252526;--vscode-errorForeground:#f48771}</style>" + finto + "</head>");
    fs.writeFileSync(path.join(out, `pagina${i}.html`), html); console.log(`pagina${i}.html`, p.titolo);
  });
})();
