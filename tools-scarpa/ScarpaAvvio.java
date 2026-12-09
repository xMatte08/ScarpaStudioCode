// Avviatore di java-esegui: lancia il main del programma e colora solo gli errori (System.err).
//   rosso  = l'eccezione e i messaggi di errore
//   giallo = le righe "at ..." del codice dello studente (dove guardare)
//   grigio = le righe "at ..." interne di Java
// Input e output normali non passano di qui: restano come sono.
import java.io.*;
import java.lang.reflect.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class ScarpaAvvio {
    static final byte[] FINE = "\u001b[0m".getBytes(StandardCharsets.US_ASCII);

    static class Colora extends OutputStream {
        final OutputStream giu;
        final ByteArrayOutputStream riga = new ByteArrayOutputStream();
        Colora(OutputStream giu) { this.giu = giu; }

        @Override public synchronized void write(int b) throws IOException {
            riga.write(b);
            if (b == '\n') scrivi();
        }
        @Override public synchronized void write(byte[] b, int off, int len) throws IOException {
            for (int i = off; i < off + len; i++) write(b[i]);
        }
        // la riga si colora tutta insieme: le metà senza "a capo" aspettano la fine della riga
        @Override public synchronized void flush() throws IOException { giu.flush(); }
        @Override public synchronized void close() throws IOException { scrivi(); giu.flush(); }

        synchronized void scrivi() throws IOException {
            if (riga.size() == 0) return;
            byte[] b = riga.toByteArray();
            riga.reset();
            String t = new String(b, StandardCharsets.UTF_8);
            String colore;
            if (t.startsWith("\tat ")) {
                String f = t.substring(4);
                // le righe dell'avviatore non sono del programma: non si mostrano
                if (f.startsWith("ScarpaAvvio.") || f.contains("jdk.internal.reflect.") || f.contains("java.lang.reflect.Method.invoke")) return;
                boolean java = f.contains("/") || f.startsWith("java.") || f.startsWith("javax.")
                        || f.startsWith("jdk.") || f.startsWith("sun.") || f.startsWith("com.sun.");
                colore = java ? "\u001b[90m" : "\u001b[33m";
            } else if (t.startsWith("\t... ")) {
                colore = "\u001b[90m";
            } else {
                colore = "\u001b[31m";
            }
            int fine = b.length;
            while (fine > 0 && (b[fine - 1] == '\n' || b[fine - 1] == '\r')) fine--;
            giu.write(colore.getBytes(StandardCharsets.US_ASCII));
            giu.write(b, 0, fine);
            giu.write(FINE);
            giu.write(b, fine, b.length - fine);
            giu.flush();
        }
    }

    public static void main(String[] args) throws Exception {
        Colora c = new Colora(new FileOutputStream(FileDescriptor.err));
        System.setErr(new PrintStream(c, true, "UTF-8"));
        Runtime.getRuntime().addShutdownHook(new Thread(() -> { try { c.close(); } catch (IOException e) { } }));

        Method main = Class.forName(args[0]).getMethod("main", String[].class);
        main.setAccessible(true);   // anche se la classe non è public
        try {
            main.invoke(null, (Object) Arrays.copyOfRange(args, 1, args.length));
        } catch (InvocationTargetException e) {
            Throwable t = e.getCause();
            // via le righe dell'avviatore e della riflessione: lo studente vede la stessa traccia di "java Main"
            List<StackTraceElement> righe = new ArrayList<>();
            for (StackTraceElement s : t.getStackTrace()) {
                String k = s.getClassName();
                if (k.startsWith("jdk.internal.reflect.") || k.startsWith("java.lang.reflect.") || k.equals("ScarpaAvvio")) break;
                righe.add(s);
            }
            t.setStackTrace(righe.toArray(new StackTraceElement[0]));
            System.err.print("Exception in thread \"main\" ");
            t.printStackTrace();
            System.exit(1);
        }
    }
}
