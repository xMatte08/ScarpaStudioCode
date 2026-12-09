// Avvia il Live PHP fuori dall'app, per provarlo col browser: node prova-live.js <cartella> <indirizzo> <porta>
const { LivePhp } = require("../scarpa-prof/live-php.js");
const [cartella, indirizzo, porta] = process.argv.slice(2);
new LivePhp({ cartella, indirizzo, porta: Number(porta), log: t => console.log(new Date().toISOString().slice(11, 19), t) })
  .avvia().then(l => console.log("pronto su", l.origine + l.base.pathname));
setTimeout(() => process.exit(0), 15 * 60 * 1000);   // si spegne da solo dopo 15 minuti
