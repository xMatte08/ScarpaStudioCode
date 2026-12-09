// Guida le finestre vere di ScarpaStudioCode via Chrome DevTools Protocol (l'app parte con --remote-debugging-port).
// Legge la fase da fase.txt (la scrive finestre.js dentro l'app) e agisce sul webview aperto.
const fs = require("fs");
const path = require("path");
const PORTA = process.argv[2] || "9333";
const fase = () => { try { return fs.readFileSync(path.join(__dirname, "fase.txt"), "utf8"); } catch { return ""; } };
const pausa = ms => new Promise(r => setTimeout(r, ms));
let id = 0;

async function valuta(wsUrl, espressione) {
  return new Promise(res => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => { try { ws.close(); } catch {} res(null); }, 4000);
    ws.onopen = () => ws.send(JSON.stringify({ id: ++id, method: "Runtime.evaluate", params: { expression: espressione, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.result) { clearTimeout(t); ws.close(); res(m.result.result && m.result.result.value); } };
    ws.onerror = () => { clearTimeout(t); res(null); };
  });
}

// cerca il documento della finestra (anche dentro gli iframe dello stesso origine) e esegue un'azione
const trova = `(() => { const docs=[document]; for (let i=0;i<docs.length;i++){ for (const f of docs[i].querySelectorAll('iframe')) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch {} } }
  return docs.find(d => d.getElementById && d.getElementById('fine') && d.getElementById('msg')); })()`;
const AZIONI = {
  classe: `(() => { const d=${trova}; if(!d || !/Classe Java/.test(d.querySelector('h1').textContent)) return 'no';
    const w=d.defaultView, ev=(el,t)=>el.dispatchEvent(new w.Event(t,{bubbles:true}));
    d.getElementById('nome').value='Persona'; ev(d.getElementById('nome'),'input'); d.getElementById('main').checked=true;
    d.getElementById('fine').click(); return 'fatto:' + d.getElementById('pkg').value; })()`,
  invio: `(() => { const d=${trova}; if(!d || !/Interfaccia Java/.test(d.querySelector('h1').textContent)) return 'no';
    const w=d.defaultView, n=d.getElementById('nome'); n.focus(); n.value='Saluta'; n.dispatchEvent(new w.Event('input',{bubbles:true}));
    n.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})); return 'fatto'; })()`,
  doppione: `(() => { const d=${trova}; if(!d || !/Classe Java/.test(d.querySelector('h1').textContent)) return 'no';
    const w=d.defaultView, n=d.getElementById('nome'); n.value='Persona'; n.dispatchEvent(new w.Event('input',{bubbles:true}));
    d.getElementById('fine').click(); return new Promise(r=>setTimeout(()=>r('msg:'+d.getElementById('msg').textContent),1500)); })()`,
  progetto: `(() => { const d=${trova}; if(!d || !/progetto Java/.test(d.querySelector('h1').textContent)) return 'no';
    const w=d.defaultView, n=d.getElementById('nome'); n.value='ProgettoUI'; n.dispatchEvent(new w.Event('input',{bubbles:true}));
    d.getElementById('fine').click(); return 'fatto:' + d.getElementById('madre').value; })()`,
};

(async () => {
  const fatte = new Set(); const fine = Date.now() + 240000;
  while (Date.now() < fine) {
    const f = fase();
    if (f === "fine") break;
    if (AZIONI[f] && !fatte.has(f)) {
      let bersagli = [];
      try { bersagli = await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json(); } catch {}
      for (const b of bersagli.filter(b => b.webSocketDebuggerUrl)) {
        const v = await valuta(b.webSocketDebuggerUrl, AZIONI[f].replace(/return new Promise/, "return new Promise"));
        let r = v;
        if (r && typeof r === "object" && r.then) r = await r;
        if (r && r !== "no") {
          console.log(f, "->", r, "(" + b.type + ")");
          if (f === "doppione") fs.writeFileSync(path.join(__dirname, "doppione.txt"), String(r));
          fatte.add(f); break;
        }
      }
    }
    await pausa(700);
  }
})();
