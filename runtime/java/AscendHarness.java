// CODE//ASCEND — trusted Java harness (Phase 4, ADR 0014).
//
// Started by the extension in single-file source mode:
//   java [flags] AscendHarness.java --spec spec.json --out result.json
// It compiles the learner's .java files of the mission folder IN MEMORY (javax.tools, needs a JDK),
// loads them in their own class loader and runs the declarative tests of the spec by reflection.
// Spec and result have the same shape as the Python and Node harnesses (src/core/execution/harnessTypes.ts).
// No dependencies: JSON reading and writing are implemented below. Requires Java 17+.

import java.io.*;
import java.lang.reflect.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.*;
import javax.tools.*;

public class AscendHarness {
    static final int HARNESS_VERSION = 1;
    static final long DEFAULT_TEST_TIMEOUT_MS = 4000;
    static final PrintStream REAL_OUT = System.out;
    static final InputStream REAL_IN = System.in;

    public static void main(String[] args) {
        // Same output on every machine: String.format("%.1f"), toUpperCase() etc. must not follow the OS language
        // (a German system would print "2,5"); the expected outputs of the course come from real runs.
        Locale.setDefault(Locale.ROOT);
        String specPath = null;
        String outPath = null;
        for (int i = 0; i + 1 < args.length; i += 2) {
            if (args[i].equals("--spec")) specPath = args[i + 1];
            if (args[i].equals("--out")) outPath = args[i + 1];
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("version", HARNESS_VERSION);
        result.put("java", System.getProperty("java.version"));
        result.put("status", "ok");
        result.put("complete", false);
        result.put("tests", new ArrayList<Object>());
        result.put("quality", new ArrayList<Object>());
        result.put("bonus", new ArrayList<Object>());
        result.put("currentTest", null);
        if (specPath == null || outPath == null) {
            System.err.println("usage: AscendHarness --spec <spec.json> --out <result.json>");
            System.exit(2);
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> spec = (Map<String, Object>) Json.parse(Files.readString(Path.of(specPath), StandardCharsets.UTF_8));
            Harness harness = new Harness(spec, result, outPath);
            String mode = String.valueOf(spec.getOrDefault("mode", "tests"));
            if (mode.equals("run")) harness.runProgram();
            else if (mode.equals("mutation")) {
                result.put("status", "harness-error");
                result.put("harnessError", "Test-writing missions are not available for Java yet.");
            } else harness.runTests();
        } catch (Throwable t) {
            result.put("status", "harness-error");
            StringWriter sw = new StringWriter();
            t.printStackTrace(new PrintWriter(sw));
            result.put("harnessError", sw.toString());
        }
        result.put("complete", true);
        result.put("currentTest", null);
        writeResult(outPath, result);
        System.setOut(REAL_OUT);
        // learner threads that never ended (endless loops in tests) must not keep the JVM alive
        Runtime.getRuntime().halt(0);
    }

    // ------------------------------------------------------------------------------------------ result file

    static void writeResult(String outPath, Map<String, Object> result) {
        Path target = Path.of(outPath);
        Path tmp = Path.of(outPath + ".tmp");
        String json = Json.write(result);
        for (int attempt = 0; attempt < 10; attempt++) {
            try {
                Files.writeString(tmp, json, StandardCharsets.UTF_8);
                Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                return;
            } catch (IOException e) {
                // Windows: a scanner or sync client may hold the file for a moment — retry, then write directly
                try {
                    Thread.sleep(25L * (attempt + 1));
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
            }
        }
        try {
            Files.writeString(target, json, StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // nothing more we can do; the extension reports a missing result
        }
    }

    // ------------------------------------------------------------------------------------------ harness

    static final class Harness {
        final Map<String, Object> spec;
        final Map<String, Object> result;
        final String outPath;
        final Path solution;
        final int outputLimit;
        final List<Source> sources = new ArrayList<>();
        Source main;

        Harness(Map<String, Object> spec, Map<String, Object> result, String outPath) throws IOException {
            this.spec = spec;
            this.result = result;
            this.outPath = outPath;
            this.solution = Path.of(String.valueOf(spec.get("solution"))).toAbsolutePath();
            Object limits = spec.get("limits");
            int limit = 20000;
            if (limits instanceof Map<?, ?> m && m.get("outputChars") instanceof Number n) limit = n.intValue();
            this.outputLimit = limit;
            loadSources();
        }

        /** The main file first, then every other .java file directly in the mission folder. */
        void loadSources() throws IOException {
            main = new Source(solution, Files.readString(solution, StandardCharsets.UTF_8));
            sources.add(main);
            Path dir = solution.getParent();
            List<Path> siblings = new ArrayList<>();
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(dir, "*.java")) {
                for (Path p : stream) if (!p.toAbsolutePath().equals(solution)) siblings.add(p);
            }
            Collections.sort(siblings);
            for (Path p : siblings) sources.add(new Source(p, Files.readString(p, StandardCharsets.UTF_8)));
        }

        // -------------------------------------------------------------------------------- compile

        /** Compiles the sources (plus optional extra methods in the main type). Returns null and sets a syntax error on failure. */
        Compiled compile(List<String> extraMainMembers, boolean reportSyntax) {
            JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
            if (compiler == null) throw new IllegalStateException("This Java runtime has no compiler (jdk.compiler). Install a JDK 17 or newer.");
            DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
            MemoryFileManager files = new MemoryFileManager(compiler.getStandardFileManager(diagnostics, Locale.ROOT, StandardCharsets.UTF_8));
            List<JavaFileObject> units = new ArrayList<>();
            for (Source s : sources) {
                String code = s == main && extraMainMembers != null && !extraMainMembers.isEmpty() ? s.withMembers(extraMainMembers) : s.code;
                units.add(new SourceFile(s.unitName(), code, s));
            }
            List<String> options = List.of("-g", "-proc:none", "-Xlint:none", "-encoding", "UTF-8", "-nowarn");
            boolean ok = compiler.getTask(null, files, diagnostics, options, null, units).call();
            if (!ok) {
                if (reportSyntax) result.put("syntax", describeCompileError(diagnostics));
                return null;
            }
            return new Compiled(new MemoryClassLoader(files.classes), main.typeName());
        }

        Map<String, Object> describeCompileError(DiagnosticCollector<JavaFileObject> diagnostics) {
            Diagnostic<? extends JavaFileObject> first = null;
            for (Diagnostic<? extends JavaFileObject> d : diagnostics.getDiagnostics()) {
                if (d.getKind() == Diagnostic.Kind.ERROR) {
                    first = d;
                    break;
                }
            }
            Map<String, Object> syntax = new LinkedHashMap<>();
            syntax.put("type", "CompileError");
            if (first == null) {
                syntax.put("message", "The code does not compile.");
                syntax.put("line", null);
                syntax.put("column", null);
                syntax.put("text", "");
                return syntax;
            }
            String message = first.getMessage(Locale.ROOT).split("\\R")[0];
            Source source = first.getSource() instanceof SourceFile sf ? sf.source : main;
            long line = first.getLineNumber();
            if (source == main) {
                syntax.put("message", message);
                syntax.put("line", line > 0 ? line : null);
                syntax.put("column", first.getColumnNumber() > 0 ? first.getColumnNumber() : null);
                syntax.put("text", line > 0 ? source.line((int) line) : "");
            } else {
                // errors in other files name the file; editor diagnostics belong to the main file only
                syntax.put("message", source.path.getFileName() + (line > 0 ? " line " + line : "") + ": " + message);
                syntax.put("line", null);
                syntax.put("column", null);
                syntax.put("text", "");
            }
            return syntax;
        }

        // -------------------------------------------------------------------------------- modes

        void runTests() {
            Compiled compiled = compile(null, true);
            if (compiled == null) {
                result.put("status", "syntax-error");
                return;
            }
            Class<?> mainClass;
            try {
                mainClass = compiled.mainClass();
            } catch (Throwable initFailed) {
                mainClass = null; // every test reports the initializer error itself
            }
            List<Object> quality = new ArrayList<>();
            for (Object rule : list(spec.get("quality"))) quality.add(Rules.check(asMap(rule), main, mainClass));
            result.put("quality", quality);
            List<Object> bonus = new ArrayList<>();
            for (Object b : list(spec.get("bonus"))) {
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", asMap(b).get("id"));
                entry.putAll(Rules.check(asMap(asMap(b).get("rule")), main, mainClass));
                bonus.add(entry);
            }
            result.put("bonus", bonus);

            // expression tests: all helper methods compiled together once; per test only when that fails
            List<Map<String, Object>> tests = new ArrayList<>();
            for (Object t : list(spec.get("tests"))) tests.add(asMap(t));
            List<String> members = new ArrayList<>();
            for (int i = 0; i < tests.size(); i++) {
                String member = Expressions.member(tests.get(i), i);
                if (member != null) members.add(member);
            }
            Compiled withExpressions = members.isEmpty() ? compiled : compile(members, false);

            @SuppressWarnings("unchecked")
            List<Object> out = (List<Object>) result.get("tests");
            writeResult(outPath, result);
            for (int i = 0; i < tests.size(); i++) {
                Map<String, Object> test = tests.get(i);
                result.put("currentTest", test.get("id"));
                writeResult(outPath, result);
                Compiled target = compiled;
                String exprError = null;
                if (Expressions.member(test, i) != null) {
                    if (withExpressions != null) target = withExpressions;
                    else {
                        target = compile(List.of(Expressions.member(test, i)), false);
                        if (target == null) exprError = "The test expression does not compile against your code — check the names and types it uses.";
                    }
                }
                Map<String, Object> entry = exprError != null ? Tests.failure(test, exprError) : Tests.run(this, target, test, i);
                out.add(entry);
                result.put("currentTest", null);
                writeResult(outPath, result);
                if ("timeout".equals(entry.get("status"))) {
                    // a runaway thread may still hold the CPU: the remaining tests are not run
                    for (int j = i + 1; j < tests.size(); j++) out.add(Tests.notRun(tests.get(j)));
                    return;
                }
            }
        }

        void runProgram() {
            Compiled compiled = compile(null, true);
            if (compiled == null) {
                result.put("status", "syntax-error");
                return;
            }
            String stdin = String.valueOf(spec.getOrDefault("stdin", ""));
            long seconds = 8;
            if (spec.get("limits") instanceof Map<?, ?> m && m.get("wallSeconds") instanceof Number n) seconds = Math.max(1, n.longValue() - 2);
            Map<String, Object> run = new LinkedHashMap<>();
            run.put("error", null);
            Capture capture = new Capture(outputLimit);
            long started = System.nanoTime();
            Outcome outcome;
            try {
                outcome = Tests.invokeMain(compiled.mainClass(), stdin, capture, seconds * 1000);
            } catch (Throwable initFailed) {
                outcome = new Outcome(null, Tests.unwrap(initFailed), false);
            }
            run.put("durationMs", (System.nanoTime() - started) / 1_000_000.0);
            run.put("stdout", capture.text());
            run.put("outputTruncated", capture.truncated);
            if (outcome.timedOut) {
                run.put("timedOut", true);
                String msg = "Stopped after " + seconds + " s — possible endless loop.";
                run.put("error", errorMap("Timeout", msg, null, msg));
            } else if (outcome.error instanceof MissingFunction missing) {
                run.put("error", errorMap("MissingMain", missing.getMessage(), null, missing.getMessage()));
            } else if (outcome.error != null) {
                run.put("error", describe(outcome.error));
            }
            result.put("run", run);
        }

        Map<String, Object> describe(Throwable error) {
            if (error instanceof OutputLimitExceeded) return errorMap("OutputLimitExceeded", error.getMessage(), null, error.getMessage());
            Set<String> files = new HashSet<>();
            for (Source s : sources) files.add(s.path.getFileName().toString());
            Integer line = null;
            StringBuilder trace = new StringBuilder();
            trace.append(error.getClass().getSimpleName()).append(error.getMessage() != null ? ": " + error.getMessage() : "").append('\n');
            for (StackTraceElement frame : error.getStackTrace()) {
                if (frame.getFileName() == null || !files.contains(frame.getFileName())) continue;
                if (frame.getMethodName().startsWith("__ascend_expr_")) continue;
                if (line == null && frame.getFileName().equals(main.path.getFileName().toString())) line = frame.getLineNumber();
                trace.append("  at ").append(frame.getClassName()).append('.').append(frame.getMethodName()).append(" (").append(frame.getFileName()).append(", line ").append(frame.getLineNumber()).append(")\n");
            }
            return errorMap(error.getClass().getSimpleName(), String.valueOf(error.getMessage()), line, trace.toString().trim());
        }
    }

    static Map<String, Object> errorMap(String type, String message, Integer line, String traceback) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("message", message);
        m.put("line", line);
        m.put("traceback", traceback);
        return m;
    }

    // ------------------------------------------------------------------------------------------ sources

    static final class Source {
        static final Pattern TYPE = Pattern.compile("(?m)^\\s*(?:public\\s+)?(?:(?:final|abstract|sealed|non-sealed|static|strictfp)\\s+)*(?:class|interface|enum|record)\\s+([A-Za-z_$][\\w$]*)");
        static final Pattern PUBLIC_TYPE = Pattern.compile("(?m)^\\s*public\\s+(?:(?:final|abstract|sealed|non-sealed|strictfp)\\s+)*(?:class|interface|enum|record)\\s+([A-Za-z_$][\\w$]*)");
        final Path path;
        final String code;

        Source(Path path, String code) {
            this.path = path;
            this.code = code;
        }

        /** The type the file is about: its public top-level type, else the first top-level type, else the file name. */
        String typeName() {
            String stripped = Text.stripCommentsAndStrings(code);
            Matcher pub = PUBLIC_TYPE.matcher(stripped);
            if (pub.find()) return pub.group(1);
            Matcher any = TYPE.matcher(stripped);
            if (any.find()) return any.group(1);
            String file = path.getFileName().toString();
            return file.endsWith(".java") ? file.substring(0, file.length() - 5) : file;
        }

        /** javac requires a public type to live in a unit of the same name — independent of the file name on disk. */
        String unitName() {
            return typeName() + ".java";
        }

        String line(int number) {
            String[] lines = code.split("\\R", -1);
            return number >= 1 && number <= lines.length ? lines[number - 1] : "";
        }

        /** The source with extra members inserted before the closing brace of the main type (lines before stay put). */
        String withMembers(List<String> members) {
            int close = Text.closingBraceOfType(code, typeName());
            if (close < 0) return code;
            StringBuilder sb = new StringBuilder(code.substring(0, close));
            for (String m : members) sb.append('\n').append(m);
            sb.append('\n').append(code.substring(close));
            return sb.toString();
        }
    }

    static final class SourceFile extends SimpleJavaFileObject {
        final String code;
        final Source source;

        SourceFile(String unitName, String code, Source source) {
            super(URI.create("string:///" + unitName), Kind.SOURCE);
            this.code = code;
            this.source = source;
        }

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return code;
        }
    }

    static final class ClassFile extends SimpleJavaFileObject {
        final ByteArrayOutputStream bytes = new ByteArrayOutputStream();

        ClassFile(String name) {
            super(URI.create("bytes:///" + name.replace('.', '/') + ".class"), Kind.CLASS);
        }

        @Override
        public OutputStream openOutputStream() {
            return bytes;
        }
    }

    static final class MemoryFileManager extends ForwardingJavaFileManager<StandardJavaFileManager> {
        final Map<String, ClassFile> classes = new HashMap<>();

        MemoryFileManager(StandardJavaFileManager fileManager) {
            super(fileManager);
        }

        @Override
        public JavaFileObject getJavaFileForOutput(Location location, String className, JavaFileObject.Kind kind, FileObject sibling) {
            ClassFile file = new ClassFile(className);
            classes.put(className, file);
            return file;
        }
    }

    /** Loads only the learner's compiled classes; the harness itself is not visible to learner code. */
    static final class MemoryClassLoader extends ClassLoader {
        final Map<String, ClassFile> classes;

        MemoryClassLoader(Map<String, ClassFile> classes) {
            super(ClassLoader.getPlatformClassLoader());
            this.classes = classes;
        }

        @Override
        protected Class<?> findClass(String name) throws ClassNotFoundException {
            ClassFile file = classes.get(name);
            if (file == null) throw new ClassNotFoundException(name);
            byte[] b = file.bytes.toByteArray();
            return defineClass(name, b, 0, b.length);
        }
    }

    record Compiled(MemoryClassLoader loader, String mainName) {
        Class<?> mainClass() {
            try {
                return Class.forName(mainName, true, loader);
            } catch (ClassNotFoundException e) {
                throw new IllegalStateException("main class " + mainName + " was not compiled", e);
            } catch (ExceptionInInitializerError e) {
                // a static initializer failed: surface it on the first test
                throw e;
            }
        }
    }

    // ------------------------------------------------------------------------------------------ text helpers

    static final class Text {
        /** Replaces comments and string/char/text-block contents with spaces (keeps offsets and lines). */
        static String stripCommentsAndStrings(String code) {
            char[] out = code.toCharArray();
            int i = 0;
            int n = out.length;
            while (i < n) {
                char c = code.charAt(i);
                if (c == '/' && i + 1 < n && code.charAt(i + 1) == '/') {
                    while (i < n && code.charAt(i) != '\n') out[i++] = ' ';
                } else if (c == '/' && i + 1 < n && code.charAt(i + 1) == '*') {
                    int end = code.indexOf("*/", i + 2);
                    end = end < 0 ? n : end + 2;
                    for (; i < end; i++) if (out[i] != '\n') out[i] = ' ';
                } else if (c == '"' && code.startsWith("\"\"\"", i)) {
                    int end = code.indexOf("\"\"\"", i + 3);
                    end = end < 0 ? n : end + 3;
                    for (int k = i + 3; k < end - 3; k++) if (out[k] != '\n') out[k] = ' ';
                    i = end;
                } else if (c == '"' || c == '\'') {
                    int k = i + 1;
                    while (k < n && code.charAt(k) != c && code.charAt(k) != '\n') {
                        if (code.charAt(k) == '\\') {
                            out[k] = ' ';
                            k++;
                        }
                        if (k < n) out[k] = ' ';
                        k++;
                    }
                    i = k + 1;
                } else i++;
            }
            return new String(out);
        }

        /** Index of the brace that closes the body of `type`, or -1. */
        static int closingBraceOfType(String code, String type) {
            String stripped = stripCommentsAndStrings(code);
            Matcher m = Pattern.compile("\\b(?:class|interface|enum|record)\\s+" + Pattern.quote(type) + "\\b").matcher(stripped);
            if (!m.find()) return -1;
            int open = stripped.indexOf('{', m.end());
            if (open < 0) return -1;
            int depth = 0;
            for (int i = open; i < stripped.length(); i++) {
                char c = stripped.charAt(i);
                if (c == '{') depth++;
                else if (c == '}' && --depth == 0) return i;
            }
            return -1;
        }

        static String normalizeText(String text) {
            String[] lines = text.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
            List<String> kept = new ArrayList<>();
            for (String l : lines) kept.add(l.replaceAll("\\s+$", ""));
            while (!kept.isEmpty() && kept.get(kept.size() - 1).isEmpty()) kept.remove(kept.size() - 1);
            return String.join("\n", kept);
        }
    }

    // ------------------------------------------------------------------------------------------ expression tests

    static final class Expressions {
        /** A static helper method for an expr (or raises+expr) test, inserted into the main type; null for other kinds. */
        static String member(Map<String, Object> test, int index) {
            String kind = String.valueOf(test.get("kind"));
            Object expr = test.get("expr");
            if (expr == null || !(kind.equals("expr") || (kind.equals("raises") && test.get("function") == null))) return null;
            String setup = test.get("setup") == null ? "" : String.valueOf(test.get("setup"));
            return "static Object __ascend_expr_" + index + "() throws Throwable { " + setup + "\nreturn (Object) (" + expr + "\n); }";
        }
    }

    // ------------------------------------------------------------------------------------------ running tests

    static final class OutputLimitExceeded extends RuntimeException {
        OutputLimitExceeded(int limit) {
            super("Output limit of " + limit + " characters exceeded.");
        }
    }

    /** Captures System.out text up to the limit; far beyond it, the run is stopped. */
    static final class Capture extends OutputStream {
        final int limit;
        final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        boolean truncated;

        Capture(int limit) {
            this.limit = limit;
        }

        @Override
        public void write(int b) {
            if (bytes.size() >= limit * 4) {
                truncated = true;
                throw new OutputLimitExceeded(limit);
            }
            bytes.write(b);
        }

        String text() {
            String s = bytes.toString(StandardCharsets.UTF_8);
            if (s.length() > limit) {
                truncated = true;
                return s.substring(0, limit);
            }
            return s;
        }
    }

    record Outcome(Object value, Throwable error, boolean timedOut) {}

    /** Like Callable, but learner code may throw any Throwable. */
    @FunctionalInterface
    interface Body {
        Object run() throws Throwable;
    }

    static final class Tests {
        static Map<String, Object> notRun(Map<String, Object> test) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("id", test.get("id"));
            r.put("status", "not-run");
            r.put("message", "Not run: an earlier test did not finish in time.");
            return r;
        }

        static Map<String, Object> failure(Map<String, Object> test, String message) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("id", test.get("id"));
            r.put("status", "error");
            r.put("call", describeCall(test));
            r.put("message", message);
            return r;
        }

        static String describeCall(Map<String, Object> test) {
            String kind = String.valueOf(test.get("kind"));
            if (test.get("function") != null) {
                List<String> parts = new ArrayList<>();
                for (Object a : list(test.get("args"))) parts.add(Values.shortRepr(a, 120));
                return test.get("function") + "(" + String.join(", ", parts) + ")";
            }
            if (kind.equals("stdout")) return "java Main" + (test.get("stdin") != null && !String.valueOf(test.get("stdin")).isEmpty() ? "  (input: " + Values.shortRepr(test.get("stdin"), 120) + ")" : "");
            String setup = test.get("setup") == null ? "" : String.valueOf(test.get("setup")).trim() + "\n";
            return setup + test.getOrDefault("expr", "");
        }

        static long timeoutOf(Map<String, Object> test) {
            if (test.get("timeoutMs") instanceof Number n) return Math.max(n.longValue(), 500);
            long max = test.get("maxMs") instanceof Number n ? n.longValue() * 3 : 0;
            return Math.max(DEFAULT_TEST_TIMEOUT_MS, max);
        }

        /** Runs `body` on its own thread with System.out captured; reports value, error or timeout. */
        static Outcome guarded(Body body, Capture capture, String stdin, long timeoutMs) {
            AtomicReference<Object> value = new AtomicReference<>();
            AtomicReference<Throwable> error = new AtomicReference<>();
            PrintStream printer = new PrintStream(capture, true, StandardCharsets.UTF_8);
            Thread worker = new Thread(() -> {
                try {
                    value.set(body.run());
                } catch (Throwable t) {
                    error.set(unwrap(t));
                }
            }, "ascend-test");
            worker.setDaemon(true);
            System.setOut(printer);
            System.setIn(new ByteArrayInputStream(stdin.getBytes(StandardCharsets.UTF_8)));
            try {
                worker.start();
                worker.join(timeoutMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                printer.flush();
                System.setOut(REAL_OUT);
                System.setIn(REAL_IN);
            }
            if (worker.isAlive()) return new Outcome(null, null, true);
            return new Outcome(value.get(), error.get(), false);
        }

        static Throwable unwrap(Throwable t) {
            while ((t instanceof InvocationTargetException || t instanceof ExceptionInInitializerError) && t.getCause() != null) t = t.getCause();
            return t;
        }

        static Outcome invokeMain(Class<?> mainClass, String stdin, Capture capture, long timeoutMs) {
            Method main;
            try {
                main = mainClass.getDeclaredMethod("main", String[].class);
            } catch (NoSuchMethodException e) {
                return new Outcome(null, new MissingFunction("No `public static void main(String[] args)` in class " + mainClass.getSimpleName() + " — the program needs one to run."), false);
            }
            main.setAccessible(true);
            return guarded(() -> {
                try {
                    main.invoke(null, (Object) new String[0]);
                } catch (InvocationTargetException e) {
                    throw e.getCause();
                }
                return null;
            }, capture, stdin, timeoutMs);
        }

        static Map<String, Object> run(Harness h, Compiled compiled, Map<String, Object> test, int index) {
            String kind = String.valueOf(test.get("kind"));
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("id", test.get("id"));
            r.put("status", "failed");
            r.put("call", describeCall(test));
            String mode = test.get("compare") != null ? String.valueOf(test.get("compare")) : kind.equals("stdout") ? "text" : "exact";
            double tolerance = test.get("tolerance") instanceof Number n ? n.doubleValue() : 1e-6;
            Capture capture = new Capture(h.outputLimit);
            String stdin = test.get("stdin") == null ? "" : String.valueOf(test.get("stdin"));
            long timeout = timeoutOf(test);
            long started = System.nanoTime();
            Class<?> mainClass;
            try {
                mainClass = compiled.mainClass();
            } catch (Throwable t) {
                Throwable cause = unwrap(t);
                r.put("status", "error");
                r.put("error", h.describe(cause));
                r.put("message", cause.getClass().getSimpleName() + ": " + cause.getMessage());
                return r;
            }
            Outcome outcome;
            switch (kind) {
                case "stdout" -> outcome = invokeMain(mainClass, stdin, capture, timeout);
                case "call", "expr", "raises" -> outcome = guarded(() -> evaluate(mainClass, test, index), capture, stdin, timeout);
                default -> {
                    r.put("status", "error");
                    r.put("message", "Unknown test kind " + kind + ".");
                    return r;
                }
            }
            r.put("durationMs", Math.round((System.nanoTime() - started) / 10_000.0) / 100.0);
            String printed = capture.text();
            if (!printed.isEmpty() && !kind.equals("stdout")) r.put("stdout", printed);
            if (capture.truncated) r.put("outputTruncated", true);
            if (outcome.timedOut) {
                r.put("status", "timeout");
                r.put("message", "Stopped after " + timeout + " ms — possible endless loop.");
                return r;
            }
            if (outcome.error instanceof MissingFunction mf) {
                r.put("status", "failed");
                r.put("message", mf.getMessage());
                return r;
            }
            if (outcome.error instanceof OutputLimitExceeded ol) {
                r.put("status", "error");
                r.put("message", ol.getMessage());
                return r;
            }
            switch (kind) {
                case "stdout" -> {
                    String expected = String.valueOf(test.getOrDefault("expected", ""));
                    r.put("actual", printed);
                    r.put("expected", expected);
                    if (outcome.error != null) return withError(h, r, outcome.error);
                    boolean ok = Text.normalizeText(printed).equals(Text.normalizeText(expected));
                    r.put("status", ok ? "passed" : "failed");
                    if (!ok) r.put("message", "Printed output differs from the expected output.");
                }
                case "raises" -> {
                    String expected = String.valueOf(test.getOrDefault("exception", "Exception"));
                    r.put("expected", "throws " + expected);
                    if (outcome.error == null) {
                        r.put("actual", "returned " + Values.shortRepr(Values.toJson(outcome.value), 200));
                        r.put("message", "Expected " + expected + " to be thrown, but nothing was thrown.");
                    } else {
                        r.put("actual", "threw " + outcome.error.getClass().getSimpleName() + ": " + outcome.error.getMessage());
                        if (Values.isA(outcome.error, expected)) r.put("status", "passed");
                        else r.put("message", "Expected " + expected + ", but " + outcome.error.getClass().getSimpleName() + " was thrown.");
                    }
                }
                default -> {
                    if (outcome.error != null) return withError(h, r, outcome.error);
                    Object actual = Values.toJson(outcome.value);
                    Object expected = test.get("expected");
                    r.put("actual", Values.shortRepr(actual, 200));
                    r.put("expected", Values.shortRepr(expected, 200));
                    boolean ok = Values.matches(outcome.value, actual, expected, mode, tolerance);
                    r.put("status", ok ? "passed" : "failed");
                    if (!ok) r.put("message", "Returned value differs from the expected value.");
                }
            }
            if (test.get("maxMs") instanceof Number max && "passed".equals(r.get("status")) && ((Number) r.get("durationMs")).doubleValue() > max.doubleValue()) {
                r.put("status", "failed");
                r.put("slow", true);
                r.put("message", "Correct, but too slow: " + Math.round(((Number) r.get("durationMs")).doubleValue()) + " ms (limit " + max.longValue() + " ms).");
            }
            return r;
        }

        static Map<String, Object> withError(Harness h, Map<String, Object> r, Throwable error) {
            Map<String, Object> described = h.describe(error);
            r.put("status", "error");
            r.put("error", described);
            r.put("message", described.get("type") + ": " + described.get("message"));
            return r;
        }

        static Object evaluate(Class<?> mainClass, Map<String, Object> test, int index) throws Throwable {
            if (test.get("function") != null) return Calls.invoke(mainClass, String.valueOf(test.get("function")), list(test.get("args")));
            Method helper = mainClass.getDeclaredMethod("__ascend_expr_" + index);
            helper.setAccessible(true);
            try {
                return helper.invoke(null);
            } catch (InvocationTargetException e) {
                throw e.getCause();
            }
        }
    }

    static final class MissingFunction extends RuntimeException {
        MissingFunction(String message) {
            super(message);
        }
    }

    // ------------------------------------------------------------------------------------------ calls by reflection

    static final class Calls {
        static Object invoke(Class<?> owner, String name, List<Object> args) throws Throwable {
            List<Method> candidates = new ArrayList<>();
            for (Method m : owner.getDeclaredMethods()) {
                if (m.getName().equals(name) && Modifier.isStatic(m.getModifiers()) && m.getParameterCount() == args.size() && !m.isSynthetic()) candidates.add(m);
            }
            if (candidates.isEmpty()) {
                boolean any = Arrays.stream(owner.getDeclaredMethods()).anyMatch(m -> m.getName().equals(name));
                throw new MissingFunction(any
                        ? "`" + name + "` exists, but not as a static method with " + args.size() + " parameter(s)."
                        : "Method `" + name + "` not found. Declare it as `static` in class " + owner.getSimpleName() + " and spell it exactly `" + name + "`.");
            }
            IllegalArgumentException last = null;
            for (Method m : candidates) {
                Object[] converted;
                try {
                    converted = new Object[args.size()];
                    Type[] types = m.getGenericParameterTypes();
                    for (int i = 0; i < args.size(); i++) converted[i] = Values.convert(args.get(i), types[i]);
                } catch (IllegalArgumentException e) {
                    last = e;
                    continue;
                }
                m.setAccessible(true);
                try {
                    return m.invoke(null, converted);
                } catch (InvocationTargetException e) {
                    throw e.getCause();
                }
            }
            throw new MissingFunction("`" + name + "` cannot take these arguments: " + (last != null ? last.getMessage() : "type mismatch") + ".");
        }
    }

    // ------------------------------------------------------------------------------------------ values

    static final class Values {
        /** JSON value → a Java value of the parameter type (generics included). */
        static Object convert(Object json, Type type) {
            Class<?> raw = rawClass(type);
            if (json == null) {
                if (raw.isPrimitive()) throw new IllegalArgumentException("null for a " + raw.getSimpleName() + " parameter");
                return null;
            }
            if (raw == int.class || raw == Integer.class) return (int) integral(json, Integer.MIN_VALUE, Integer.MAX_VALUE, raw);
            if (raw == long.class || raw == Long.class) return integral(json, Long.MIN_VALUE, Long.MAX_VALUE, raw);
            if (raw == short.class || raw == Short.class) return (short) integral(json, Short.MIN_VALUE, Short.MAX_VALUE, raw);
            if (raw == byte.class || raw == Byte.class) return (byte) integral(json, Byte.MIN_VALUE, Byte.MAX_VALUE, raw);
            if (raw == double.class || raw == Double.class) return number(json, raw).doubleValue();
            if (raw == float.class || raw == Float.class) return number(json, raw).floatValue();
            if (raw == boolean.class || raw == Boolean.class) {
                if (json instanceof Boolean b) return b;
                throw new IllegalArgumentException(shortRepr(json, 40) + " is not a boolean");
            }
            if (raw == char.class || raw == Character.class) {
                if (json instanceof String s && s.length() == 1) return s.charAt(0);
                throw new IllegalArgumentException(shortRepr(json, 40) + " is not a single character");
            }
            if (raw == String.class || raw == CharSequence.class) {
                if (json instanceof String s) return s;
                throw new IllegalArgumentException(shortRepr(json, 40) + " is not a String");
            }
            if (raw.isEnum() && json instanceof String s) {
                for (Object constant : raw.getEnumConstants()) if (((Enum<?>) constant).name().equals(s)) return constant;
                throw new IllegalArgumentException("no " + raw.getSimpleName() + "." + s);
            }
            if (raw.isArray() && json instanceof List<?> items) {
                Class<?> component = raw.getComponentType();
                Type componentType = type instanceof GenericArrayType g ? g.getGenericComponentType() : component;
                Object array = Array.newInstance(component, items.size());
                for (int i = 0; i < items.size(); i++) Array.set(array, i, convert(items.get(i), componentType));
                return array;
            }
            if ((Collection.class.isAssignableFrom(raw) || raw == Iterable.class) && json instanceof List<?> items) {
                Type element = typeArgument(type, 0);
                Collection<Object> out = Set.class.isAssignableFrom(raw) ? new LinkedHashSet<>() : new ArrayList<>();
                for (Object item : items) out.add(convert(item, element));
                return out;
            }
            if (Map.class.isAssignableFrom(raw) && json instanceof Map<?, ?> entries) {
                Type keyType = typeArgument(type, 0);
                Type valueType = typeArgument(type, 1);
                Map<Object, Object> out = new LinkedHashMap<>();
                for (Map.Entry<?, ?> e : entries.entrySet()) out.put(convertKey(String.valueOf(e.getKey()), keyType), convert(e.getValue(), valueType));
                return out;
            }
            if (raw.isRecord() && json instanceof Map<?, ?> fields) {
                RecordComponent[] components = raw.getRecordComponents();
                Object[] values = new Object[components.length];
                Class<?>[] types = new Class<?>[components.length];
                for (int i = 0; i < components.length; i++) {
                    types[i] = components[i].getType();
                    if (!fields.containsKey(components[i].getName())) throw new IllegalArgumentException("missing field " + components[i].getName() + " for " + raw.getSimpleName());
                    values[i] = convert(fields.get(components[i].getName()), components[i].getGenericType());
                }
                try {
                    Constructor<?> c = raw.getDeclaredConstructor(types);
                    c.setAccessible(true);
                    return c.newInstance(values);
                } catch (InvocationTargetException e) {
                    throw new IllegalArgumentException("the " + raw.getSimpleName() + " constructor rejected the value: " + e.getCause());
                } catch (ReflectiveOperationException e) {
                    throw new IllegalArgumentException("cannot build a " + raw.getSimpleName() + ": " + e);
                }
            }
            if (raw == Object.class) return natural(json);
            throw new IllegalArgumentException(shortRepr(json, 40) + " cannot be passed as " + raw.getSimpleName());
        }

        static Object convertKey(String key, Type type) {
            Class<?> raw = rawClass(type);
            if (raw == Integer.class) return Integer.parseInt(key);
            if (raw == Long.class) return Long.parseLong(key);
            return key;
        }

        /** JSON value → natural Java value for Object parameters: Integer where it fits, ArrayList, LinkedHashMap. */
        static Object natural(Object json) {
            if (json instanceof Long l && l >= Integer.MIN_VALUE && l <= Integer.MAX_VALUE) return l.intValue();
            if (json instanceof List<?> items) {
                List<Object> out = new ArrayList<>();
                for (Object item : items) out.add(natural(item));
                return out;
            }
            if (json instanceof Map<?, ?> entries) {
                Map<String, Object> out = new LinkedHashMap<>();
                for (Map.Entry<?, ?> e : entries.entrySet()) out.put(String.valueOf(e.getKey()), natural(e.getValue()));
                return out;
            }
            return json;
        }

        static Class<?> rawClass(Type type) {
            if (type instanceof Class<?> c) return c;
            if (type instanceof ParameterizedType p) return (Class<?>) p.getRawType();
            if (type instanceof GenericArrayType g) return Array.newInstance(rawClass(g.getGenericComponentType()), 0).getClass();
            if (type instanceof WildcardType w) return rawClass(w.getUpperBounds()[0]);
            if (type instanceof TypeVariable<?> v) return rawClass(v.getBounds()[0]);
            return Object.class;
        }

        static Type typeArgument(Type type, int index) {
            if (type instanceof ParameterizedType p && p.getActualTypeArguments().length > index) return p.getActualTypeArguments()[index];
            return Object.class;
        }

        static long integral(Object json, long min, long max, Class<?> raw) {
            Number n = number(json, raw);
            double d = n.doubleValue();
            if (n instanceof Double && d != Math.rint(d)) throw new IllegalArgumentException(json + " is not a whole number");
            long l = n.longValue();
            if (l < min || l > max) throw new IllegalArgumentException(json + " does not fit into " + raw.getSimpleName());
            return l;
        }

        static Number number(Object json, Class<?> raw) {
            if (json instanceof Number n) return n;
            throw new IllegalArgumentException(shortRepr(json, 40) + " is not a number for " + raw.getSimpleName());
        }

        /** A Java result → JSON-like data, compared the way the other harnesses compare. */
        static Object toJson(Object value) {
            return toJson(value, Collections.newSetFromMap(new IdentityHashMap<>()));
        }

        static Object toJson(Object value, Set<Object> seen) {
            if (value == null || value instanceof Boolean || value instanceof String) return value;
            if (value instanceof Character c) return String.valueOf(c);
            if (value instanceof Byte || value instanceof Short || value instanceof Integer || value instanceof Long) return ((Number) value).longValue();
            if (value instanceof Float || value instanceof Double) return ((Number) value).doubleValue();
            if (value instanceof java.math.BigInteger b) return b.longValue();
            if (value instanceof java.math.BigDecimal b) return b.doubleValue();
            if (value instanceof CharSequence cs) return cs.toString();
            if (value instanceof Enum<?> e) return e.name();
            if (value instanceof Optional<?> o) return o.isPresent() ? toJson(o.get(), seen) : null;
            if (!seen.add(value)) return "[Circular]";
            try {
                if (value.getClass().isArray()) {
                    List<Object> out = new ArrayList<>();
                    for (int i = 0; i < Array.getLength(value); i++) out.add(toJson(Array.get(value, i), seen));
                    return out;
                }
                if (value instanceof Set<?> set) {
                    List<Object> out = new ArrayList<>();
                    for (Object item : set) out.add(toJson(item, seen));
                    out.sort(Comparator.comparing(Json::canonical));
                    return out;
                }
                if (value instanceof Iterable<?> items) {
                    List<Object> out = new ArrayList<>();
                    for (Object item : items) out.add(toJson(item, seen));
                    return out;
                }
                if (value instanceof Map<?, ?> map) {
                    Map<String, Object> out = new LinkedHashMap<>();
                    for (Map.Entry<?, ?> e : map.entrySet()) out.put(String.valueOf(e.getKey()), toJson(e.getValue(), seen));
                    return out;
                }
                if (value.getClass().isRecord()) {
                    Map<String, Object> out = new LinkedHashMap<>();
                    for (RecordComponent c : value.getClass().getRecordComponents()) {
                        try {
                            Method accessor = c.getAccessor();
                            accessor.setAccessible(true);
                            out.put(c.getName(), toJson(accessor.invoke(value), seen));
                        } catch (ReflectiveOperationException e) {
                            out.put(c.getName(), "<unreadable>");
                        }
                    }
                    return out;
                }
                return value.toString();
            } finally {
                seen.remove(value);
            }
        }

        static boolean matches(Object rawValue, Object actual, Object expected, String mode, double tolerance) {
            switch (mode) {
                case "approx":
                    return approx(actual, expected, tolerance);
                case "unordered":
                    if (actual instanceof List<?> a && expected instanceof List<?> e) {
                        List<String> left = new ArrayList<>();
                        for (Object o : a) left.add(Json.canonical(o));
                        List<String> right = new ArrayList<>();
                        for (Object o : e) right.add(Json.canonical(o));
                        Collections.sort(left);
                        Collections.sort(right);
                        return left.equals(right);
                    }
                    return strict(actual, expected);
                case "text":
                    return rawValue instanceof CharSequence && expected instanceof String s && Text.normalizeText(rawValue.toString()).equals(Text.normalizeText(s));
                default:
                    return strict(actual, expected);
            }
        }

        static boolean strict(Object actual, Object expected) {
            if (expected == null) return actual == null;
            if (expected instanceof Boolean || actual instanceof Boolean) return expected.equals(actual);
            if (expected instanceof Number e && actual instanceof Number a) {
                if (e instanceof Long && a instanceof Long) return e.longValue() == a.longValue();
                return e.doubleValue() == a.doubleValue() || (Double.isNaN(e.doubleValue()) && Double.isNaN(a.doubleValue()));
            }
            if (expected instanceof List<?> e) {
                if (!(actual instanceof List<?> a) || a.size() != e.size()) return false;
                for (int i = 0; i < e.size(); i++) if (!strict(a.get(i), e.get(i))) return false;
                return true;
            }
            if (expected instanceof Map<?, ?> e) {
                if (!(actual instanceof Map<?, ?> a) || !a.keySet().equals(e.keySet())) return false;
                for (Object k : e.keySet()) if (!strict(a.get(k), e.get(k))) return false;
                return true;
            }
            return expected.equals(actual);
        }

        static boolean approx(Object actual, Object expected, double tolerance) {
            if (expected instanceof Boolean || actual instanceof Boolean) return strict(actual, expected);
            if (expected instanceof Number e && actual instanceof Number a) {
                double x = a.doubleValue();
                double y = e.doubleValue();
                return Math.abs(x - y) <= Math.max(tolerance, tolerance * Math.max(Math.abs(x), Math.abs(y)));
            }
            if (expected instanceof List<?> e) {
                if (!(actual instanceof List<?> a) || a.size() != e.size()) return false;
                for (int i = 0; i < e.size(); i++) if (!approx(a.get(i), e.get(i), tolerance)) return false;
                return true;
            }
            if (expected instanceof Map<?, ?> e) {
                if (!(actual instanceof Map<?, ?> a) || !a.keySet().equals(e.keySet())) return false;
                for (Object k : e.keySet()) if (!approx(a.get(k), e.get(k), tolerance)) return false;
                return true;
            }
            return strict(actual, expected);
        }

        static boolean isA(Throwable error, String name) {
            for (Class<?> c = error.getClass(); c != null; c = c.getSuperclass()) if (c.getSimpleName().equals(name) || c.getName().equals(name)) return true;
            return false;
        }

        static String shortRepr(Object value, int max) {
            String s = value instanceof String str ? Json.quote(str) : Json.write(value);
            return s.length() > max ? s.substring(0, max - 1) + "…" : s;
        }
    }

    // ------------------------------------------------------------------------------------------ quality rules

    static final class Rules {
        static Map<String, Object> check(Map<String, Object> rule, Source main, Class<?> mainClass) {
            String id = String.valueOf(rule.get("rule"));
            String name = String.valueOf(rule.get("name"));
            boolean passed;
            Integer line = null;
            String message;
            switch (id) {
                case "require-function" -> {
                    passed = mainClass != null && Arrays.stream(mainClass.getDeclaredMethods()).anyMatch(m -> m.getName().equals(name));
                    message = passed ? "Method `" + name + "` is defined." : "Define a method `" + name + "`.";
                }
                case "forbid-call", "require-call" -> {
                    Matcher m = Pattern.compile("(?<![\\w$])" + Pattern.quote(name) + "\\s*\\(").matcher(Text.stripCommentsAndStrings(main.code));
                    boolean found = false;
                    while (m.find()) {
                        // a declaration `int name(` is not a call
                        String before = Text.stripCommentsAndStrings(main.code).substring(Math.max(0, m.start() - 40), m.start());
                        if (before.matches("(?s).*\\b(?:void|int|long|double|float|boolean|char|byte|short|String|[A-Z][\\w<>\\[\\],\\s]*)\\s+$")) continue;
                        found = true;
                        line = 1 + (int) main.code.substring(0, m.start()).chars().filter(c -> c == '\n').count();
                        break;
                    }
                    passed = id.equals("forbid-call") ? !found : found;
                    message = id.equals("forbid-call") ? (passed ? "`" + name + "()` is not called." : "Do not call `" + name + "()`.") : (passed ? "`" + name + "()` is called." : "Call `" + name + "()`.");
                    if (passed) line = null;
                }
                default -> {
                    passed = false;
                    message = "Rule `" + id + "` is not available for Java.";
                }
            }
            if (rule.get("message") != null && !passed) message = String.valueOf(rule.get("message"));
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("rule", id);
            out.put("passed", passed);
            out.put("line", line);
            out.put("message", message);
            return out;
        }
    }

    // ------------------------------------------------------------------------------------------ JSON

    static List<Object> list(Object value) {
        if (value instanceof List<?> l) return new ArrayList<>(l);
        return new ArrayList<>();
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> m) return (Map<String, Object>) m;
        return new LinkedHashMap<>();
    }

    static final class Json {
        final String text;
        int pos;

        private Json(String text) {
            this.text = text;
        }

        static Object parse(String text) {
            Json p = new Json(text);
            p.skip();
            Object value = p.value();
            p.skip();
            if (p.pos != text.length()) throw new IllegalArgumentException("trailing characters in JSON at " + p.pos);
            return value;
        }

        void skip() {
            while (pos < text.length() && Character.isWhitespace(text.charAt(pos))) pos++;
        }

        Object value() {
            if (pos >= text.length()) throw new IllegalArgumentException("unexpected end of JSON");
            char c = text.charAt(pos);
            switch (c) {
                case '{': {
                    pos++;
                    Map<String, Object> map = new LinkedHashMap<>();
                    skip();
                    if (text.charAt(pos) == '}') {
                        pos++;
                        return map;
                    }
                    while (true) {
                        skip();
                        String key = string();
                        skip();
                        expect(':');
                        skip();
                        map.put(key, value());
                        skip();
                        if (text.charAt(pos) == ',') {
                            pos++;
                            continue;
                        }
                        expect('}');
                        return map;
                    }
                }
                case '[': {
                    pos++;
                    List<Object> items = new ArrayList<>();
                    skip();
                    if (text.charAt(pos) == ']') {
                        pos++;
                        return items;
                    }
                    while (true) {
                        skip();
                        items.add(value());
                        skip();
                        if (text.charAt(pos) == ',') {
                            pos++;
                            continue;
                        }
                        expect(']');
                        return items;
                    }
                }
                case '"':
                    return string();
                case 't':
                    literal("true");
                    return Boolean.TRUE;
                case 'f':
                    literal("false");
                    return Boolean.FALSE;
                case 'n':
                    literal("null");
                    return null;
                default:
                    return number();
            }
        }

        void expect(char c) {
            if (pos >= text.length() || text.charAt(pos) != c) throw new IllegalArgumentException("expected '" + c + "' in JSON at " + pos);
            pos++;
        }

        void literal(String word) {
            if (!text.startsWith(word, pos)) throw new IllegalArgumentException("invalid JSON at " + pos);
            pos += word.length();
        }

        String string() {
            expect('"');
            StringBuilder sb = new StringBuilder();
            while (true) {
                char c = text.charAt(pos++);
                if (c == '"') return sb.toString();
                if (c != '\\') {
                    sb.append(c);
                    continue;
                }
                char e = text.charAt(pos++);
                switch (e) {
                    case 'n' -> sb.append('\n');
                    case 't' -> sb.append('\t');
                    case 'r' -> sb.append('\r');
                    case 'b' -> sb.append('\b');
                    case 'f' -> sb.append('\f');
                    case 'u' -> {
                        sb.append((char) Integer.parseInt(text.substring(pos, pos + 4), 16));
                        pos += 4;
                    }
                    default -> sb.append(e);
                }
            }
        }

        Object number() {
            int start = pos;
            while (pos < text.length() && "+-0123456789.eE".indexOf(text.charAt(pos)) >= 0) pos++;
            String raw = text.substring(start, pos);
            if (raw.isEmpty()) throw new IllegalArgumentException("invalid JSON at " + start);
            if (raw.contains(".") || raw.contains("e") || raw.contains("E")) return Double.parseDouble(raw);
            try {
                return Long.parseLong(raw);
            } catch (NumberFormatException tooBig) {
                return Double.parseDouble(raw);
            }
        }

        static String quote(String s) {
            StringBuilder sb = new StringBuilder("\"");
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                switch (c) {
                    case '"' -> sb.append("\\\"");
                    case '\\' -> sb.append("\\\\");
                    case '\n' -> sb.append("\\n");
                    case '\r' -> sb.append("\\r");
                    case '\t' -> sb.append("\\t");
                    default -> {
                        if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                        else sb.append(c);
                    }
                }
            }
            return sb.append('"').toString();
        }

        static String write(Object value) {
            if (value == null) return "null";
            if (value instanceof String s) return quote(s);
            if (value instanceof Boolean || value instanceof Long || value instanceof Integer) return value.toString();
            if (value instanceof Number n) {
                double d = n.doubleValue();
                if (Double.isNaN(d) || Double.isInfinite(d)) return "null";
                if (d == Math.rint(d) && Math.abs(d) < 1e15) return String.valueOf((long) d) + ".0";
                return String.valueOf(d);
            }
            if (value instanceof Map<?, ?> m) {
                StringJoiner j = new StringJoiner(", ", "{", "}");
                for (Map.Entry<?, ?> e : m.entrySet()) j.add(quote(String.valueOf(e.getKey())) + ": " + write(e.getValue()));
                return j.toString();
            }
            if (value instanceof Collection<?> c) {
                StringJoiner j = new StringJoiner(", ", "[", "]");
                for (Object o : c) j.add(write(o));
                return j.toString();
            }
            return quote(String.valueOf(value));
        }

        /** Sorted-key JSON for comparisons (sets, unordered lists). */
        static String canonical(Object value) {
            if (value instanceof Map<?, ?> m) {
                TreeMap<String, Object> sorted = new TreeMap<>();
                for (Map.Entry<?, ?> e : m.entrySet()) sorted.put(String.valueOf(e.getKey()), e.getValue());
                StringJoiner j = new StringJoiner(",", "{", "}");
                for (Map.Entry<String, Object> e : sorted.entrySet()) j.add(quote(e.getKey()) + ":" + canonical(e.getValue()));
                return j.toString();
            }
            if (value instanceof List<?> l) {
                StringJoiner j = new StringJoiner(",", "[", "]");
                for (Object o : l) j.add(canonical(o));
                return j.toString();
            }
            return write(value);
        }
    }
}
