BEGIN { R = "\033[1;31m"; G = "\033[1;33m"; V = "\033[32m"; Z = "\033[0m" }
/: (error|errore):/                 { print R $0 Z; next }
/: (warning|avvertenza|avviso):/    { print G $0 Z; next }
/^[0-9]+ (error|errors|errore|errori)$/ { print R $0 Z; next }
/^[0-9]+ (warning|warnings|avvertenza|avvertenze|avvisi)$/ { print G $0 Z; next }
/^ *\^ *$/                          { print V $0 Z; next }
                                    { print }
