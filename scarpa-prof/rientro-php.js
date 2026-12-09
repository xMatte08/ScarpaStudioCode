// Rientro del PHP: le regole di serie conoscono solo "if: ... endif;", non le graffe né i tag HTML,
// quindi Alt+frecce e incolla non sistemano il rientro. Qui si aggiungono.
const VUOTI = "area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr";
exports.attiva = (vscode, ctx) => {
  ctx.subscriptions.push(vscode.languages.setLanguageConfiguration("php", {
    indentationRules: {
      increaseIndentPattern: new RegExp(
        "^((?!//).)*(\\{[^}\"'`]*|\\([^)\"'`]*|\\[[^\\]\"'`]*)$" +                        // { ( [ aperte a fine riga
        "|((else\\s?)?if|else|for(each)?|while|switch|case).*:\\s*((/[/*].*|)?$|\\?>)" +  // if: ... endif;
        "|<(?!(?:" + VUOTI + ")\\b)([-_.A-Za-z0-9]+)(?=\\s|>)\\b[^>]*>(?!.*</\\8>)\\s*$" + // <div> aperto
        "|<\\?php\\s*$"                                                                    // <?php da solo
      ),
      decreaseIndentPattern: new RegExp(
        "^\\s*(\\}|\\]|\\)|\\?>|</[-_.A-Za-z0-9]+\\b[^>]*>|else:|end(if|for(each)?|while|switch);)"
      )
    }
  }));
};
