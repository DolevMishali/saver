package io.github.dolevmishali.saver;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

/**
 * Looks at one photo: where the products are, what kind of fruit or vegetable, and what the packages say.
 * Three small models, all on the phone. No Android classes here, so the same code is measured on a computer.
 */
final class Sight implements AutoCloseable {
    /** What the three model files hold, as bytes, and the reader's letters, one per line. */
    interface Files {
        byte[] get(String name) throws java.io.IOException;
    }

    private static final int EYE = 416, PACK = 26, FIND = 1280, LINE = 48, MAX_LINES = 60, BATCH = 8;
    private static final float[] MEAN = {.485f, .456f, .406f}, STD = {.229f, .224f, .225f};
    private final OrtEnvironment env = OrtEnvironment.getEnvironment();
    private final OrtSession eye, finder, reader;
    private final String[] letters;

    Sight(Files files, int threads) throws OrtException, java.io.IOException {
        try (OrtSession.SessionOptions o = new OrtSession.SessionOptions()) {
            o.setIntraOpNumThreads(threads);
            o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
            eye = env.createSession(files.get("products.onnx"), o);
            finder = env.createSession(files.get("lines.onnx"), o);
            reader = env.createSession(files.get("letters.onnx"), o);
        }
        String[] l = new String(files.get("letters.txt"), java.nio.charset.StandardCharsets.UTF_8).split("\n");
        letters = Arrays.copyOf(l, l.length + 1);
        letters[l.length] = " ";
    }

    @Override
    public void close() {
        try {
            eye.close();
            finder.close();
            reader.close();
        } catch (OrtException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---- the photo ----

    static final class Photo {
        final int w, h;
        final int[] px;

        Photo(int w, int h, int[] px) {
            this.w = w;
            this.h = h;
            this.px = px;
        }

        /** Average of the photo over a tw x th grid, as R, G, B planes 0..255. */
        float[] shrink(int tw, int th) {
            float[] out = new float[3 * tw * th];
            float sx = (float) w / tw, sy = (float) h / th;
            int n = tw * th;
            for (int y = 0; y < th; y++) {
                for (int x = 0; x < tw; x++) {
                    float r = 0, g = 0, b = 0;
                    int c = 0;
                    if (sx > 1.01f || sy > 1.01f) {
                        int x1 = Math.max((int) (x * sx) + 1, Math.min(w, Math.round((x + 1) * sx))), y1 = Math.max((int) (y * sy) + 1, Math.min(h, Math.round((y + 1) * sy)));
                        for (int j = (int) (y * sy); j < y1; j++) {
                            for (int i = (int) (x * sx); i < x1; i++) {
                                int p = px[j * w + i];
                                r += p >> 16 & 255;
                                g += p >> 8 & 255;
                                b += p & 255;
                                c++;
                            }
                        }
                        out[y * tw + x] = r / c;
                        out[n + y * tw + x] = g / c;
                        out[2 * n + y * tw + x] = b / c;
                    } else {
                        sample((x + .5f) * sx - .5f, (y + .5f) * sy - .5f, out, y * tw + x, n, 1);
                    }
                }
            }
            return out;
        }

        /** Adds the interpolated colour at (x, y), times k, into three planes. */
        void sample(float x, float y, float[] out, int at, int plane, float k) {
            x = Math.max(0, Math.min(w - 1, x));
            y = Math.max(0, Math.min(h - 1, y));
            int x0 = (int) x, y0 = (int) y, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
            float fx = x - x0, fy = y - y0;
            int a = px[y0 * w + x0], b = px[y0 * w + x1], c = px[y1 * w + x0], d = px[y1 * w + x1];
            float ka = (1 - fx) * (1 - fy) * k, kb = fx * (1 - fy) * k, kc = (1 - fx) * fy * k, kd = fx * fy * k;
            for (int i = 0, s = 16; i < 3; i++, s -= 8) out[at + i * plane] += (a >> s & 255) * ka + (b >> s & 255) * kb + (c >> s & 255) * kc + (d >> s & 255) * kd;
        }
    }

    volatile boolean stop; // set from outside when nobody waits for the answer any more

    private float[] run(OrtSession s, float[] in, long... shape) throws OrtException {
        if (stop) throw new IllegalStateException("stopped");
        try (OnnxTensor t = OnnxTensor.createTensor(env, FloatBuffer.wrap(in), shape); OrtSession.Result r = s.run(Collections.singletonMap(s.getInputNames().iterator().next(), t))) {
            FloatBuffer b = ((OnnxTensor) r.get(0)).getFloatBuffer();
            float[] out = new float[b.remaining()];
            b.get(out);
            return out;
        }
    }

    // ---- products ----

    static final class Seen {
        int kind;
        float score;
        float[] box; // x0, y0, x1, y1 in 0..1
    }

    List<Seen> products(Photo p) throws OrtException {
        float k = (float) EYE / Math.max(p.w, p.h);
        int nw = Math.max(1, Math.round(p.w * k)), nh = Math.max(1, Math.round(p.h * k)), n = EYE * EYE;
        float[] small = p.shrink(nw, nh), in = new float[3 * n];
        for (int c = 0; c < 3; c++) {
            Arrays.fill(in, c * n, (c + 1) * n, (114 / 255f - MEAN[c]) / STD[c]);
            for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++) in[c * n + y * EYE + x] = (small[c * nw * nh + y * nw + x] / 255f - MEAN[c]) / STD[c];
        }
        float[] o = run(eye, in, 1, 3, EYE, EYE);
        int size = 5 + PACK + 1;
        List<Seen> all = new ArrayList<>();
        for (int i = 0; i + size <= o.length; i += size) {
            if (o[i + 4] < .15f) continue;
            int best = 0;
            for (int c = 1; c <= PACK; c++) if (o[i + 5 + c] > o[i + 5 + best]) best = c;
            float s = o[i + 4] * o[i + 5 + best];
            if (s < .2f) continue;
            Seen d = new Seen();
            d.kind = best;
            d.score = s;
            d.box = new float[] {clamp((o[i] - o[i + 2] / 2) / nw), clamp((o[i + 1] - o[i + 3] / 2) / nh), clamp((o[i] + o[i + 2] / 2) / nw), clamp((o[i + 1] + o[i + 3] / 2) / nh)};
            all.add(d);
        }
        all.sort((a, b) -> Float.compare(b.score, a.score));
        List<Seen> out = new ArrayList<>();
        for (Seen d : all) {
            boolean twin = false;
            for (Seen e : out) if (iou(d.box, e.box) > (e.kind == d.kind ? .5f : .75f)) twin = true;
            if (!twin && out.size() < 60) out.add(d);
        }
        return out;
    }

    private static float clamp(float v) {
        return Math.max(0, Math.min(1, v));
    }

    private static float iou(float[] a, float[] b) {
        float w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (w <= 0 || h <= 0) return 0;
        return w * h / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - w * h);
    }

    // ---- where there is writing ----

    /** A tilted rectangle around one line of writing, corners in photo pixels: the first two are the upper edge. */
    static final class Strip {
        float[] x = new float[4], y = new float[4];
        String text = "", amount = "";
        float sure, amountSure;

        Strip part(float a, float b) {
            a = Math.max(0, a);
            b = Math.min(1, b);
            Strip s = new Strip();
            for (int i = 0; i < 4; i += 3) {
                int j = i == 0 ? 1 : 2; // left and right corner of the upper, then the lower edge
                s.x[i] = x[i] + a * (x[j] - x[i]);
                s.y[i] = y[i] + a * (y[j] - y[i]);
                s.x[j] = x[i] + b * (x[j] - x[i]);
                s.y[j] = y[i] + b * (y[j] - y[i]);
            }
            return s;
        }

        float across() {
            return (float) Math.hypot(x[1] - x[0], y[1] - y[0]);
        }

        float down() {
            return (float) Math.hypot(x[3] - x[0], y[3] - y[0]);
        }

        boolean tall() {
            return down() > 1.5f * across();
        }

        /** The same rectangle read after turning the photo k quarter turns anticlockwise. */
        Strip turned(int k) {
            Strip s = new Strip();
            for (int i = 0; i < 4; i++) {
                s.x[i] = x[(i + k) % 4];
                s.y[i] = y[(i + k) % 4];
            }
            return s;
        }
    }

    List<Strip> strips(Photo p) throws OrtException {
        float k = Math.min(1.5f, (float) FIND / Math.max(p.w, p.h));
        int w = Math.max(32, Math.round(p.w * k / 32) * 32), h = Math.max(32, Math.round(p.h * k / 32) * 32), n = w * h;
        float[] in = p.shrink(w, h);
        float[] swap = new float[in.length]; // this model takes B, G, R
        for (int c = 0; c < 3; c++) for (int i = 0; i < n; i++) swap[c * n + i] = (in[(2 - c) * n + i] / 255f - MEAN[c]) / STD[c];
        float[] heat = run(finder, swap, 1, 3, h, w);
        List<Strip> out = new ArrayList<>();
        boolean[] done = new boolean[n];
        int[] stack = new int[n];
        for (int s = 0; s < n; s++) {
            if (done[s] || heat[s] <= .3f) continue;
            int top = 0, count = 0;
            float sum = 0;
            stack[top++] = s;
            done[s] = true;
            List<int[]> edge = new ArrayList<>();
            while (top > 0) {
                int i = stack[--top], x = i % w, y = i / w;
                sum += heat[i];
                count++;
                boolean rim = false;
                for (int dy = -1; dy <= 1; dy++) {
                    for (int dx = -1; dx <= 1; dx++) {
                        int a = x + dx, b = y + dy, j = b * w + a;
                        if (a < 0 || b < 0 || a >= w || b >= h || heat[j] <= .3f) rim = true;
                        else if (!done[j]) {
                            done[j] = true;
                            stack[top++] = j;
                        }
                    }
                }
                if (rim) edge.add(new int[] {x, y});
            }
            if (count < 12 || sum / count < .5f) continue;
            Strip r = around(edge);
            if (r == null) continue;
            for (int i = 0; i < 4; i++) {
                r.x[i] *= (float) p.w / w;
                r.y[i] *= (float) p.h / h;
            }
            if (Math.min(r.across(), r.down()) >= 7) out.add(r);
        }
        out.sort((a, b) -> Double.compare(weight(b), weight(a)));
        return out.size() > MAX_LINES ? new ArrayList<>(out.subList(0, MAX_LINES)) : out;
    }

    private static double weight(Strip s) {
        return Math.min(s.across(), s.down()) * Math.sqrt(Math.max(s.across(), s.down()));
    }

    /** The smallest tilted rectangle around the points, grown the way the model was trained to need. */
    private static Strip around(List<int[]> pts) {
        pts.sort((a, b) -> a[0] != b[0] ? a[0] - b[0] : a[1] - b[1]);
        int n = pts.size(), m = 0;
        if (n < 4) return null;
        int[][] hull = new int[2 * n][];
        for (int pass = 0; pass < 2; pass++) {
            int start = m;
            for (int q = 0; q < n; q++) {
                int[] c = pts.get(pass == 0 ? q : n - 1 - q);
                while (m >= start + 2 && (long) (hull[m - 1][0] - hull[m - 2][0]) * (c[1] - hull[m - 2][1]) - (long) (hull[m - 1][1] - hull[m - 2][1]) * (c[0] - hull[m - 2][0]) <= 0) m--;
                hull[m++] = c;
            }
            m--;
        }
        double best = Double.MAX_VALUE, bu0 = 0, bu1 = 0, bv0 = 0, bv1 = 0, bx = 1, by = 0;
        for (int i = 0; i < m; i++) {
            double dx = hull[(i + 1) % m][0] - hull[i][0], dy = hull[(i + 1) % m][1] - hull[i][1], l = Math.hypot(dx, dy);
            if (l == 0) continue;
            dx /= l;
            dy /= l;
            double u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
            for (int j = 0; j < m; j++) {
                double u = hull[j][0] * dx + hull[j][1] * dy, v = -hull[j][0] * dy + hull[j][1] * dx;
                u0 = Math.min(u0, u);
                u1 = Math.max(u1, u);
                v0 = Math.min(v0, v);
                v1 = Math.max(v1, v);
            }
            if ((u1 - u0) * (v1 - v0) < best) {
                best = (u1 - u0) * (v1 - v0);
                bu0 = u0;
                bu1 = u1;
                bv0 = v0;
                bv1 = v1;
                bx = dx;
                by = dy;
            }
        }
        double w = bu1 - bu0, h = bv1 - bv0;
        if (Math.min(w, h) < 2) return null;
        double g = w * h * 1.6 / (2 * (w + h));
        bu0 -= g;
        bu1 += g;
        bv0 -= g;
        bv1 += g;
        // The upper edge is the one whose direction is closest to left-to-right.
        while (bx < Math.abs(by) - 1e-9 || bx < 0) {
            double u0 = bu0, u1 = bu1, x = bx; // quarter turn of the axes
            bu0 = bv0;
            bu1 = bv1;
            bv0 = -u1;
            bv1 = -u0;
            bx = -by;
            by = x;
        }
        double[] u = {bu0, bu1, bu1, bu0}, v = {bv0, bv0, bv1, bv1};
        Strip s = new Strip();
        for (int i = 0; i < 4; i++) {
            s.x[i] = (float) (u[i] * bx - v[i] * by);
            s.y[i] = (float) (u[i] * by + v[i] * bx);
        }
        return s;
    }

    // ---- reading ----

    private void read(Photo p, List<Strip> all) throws OrtException {
        TreeMap<Integer, List<Strip>> wide = new TreeMap<>(); // same width together, so nothing is padded much
        for (Strip s : all) wide.computeIfAbsent(Math.max(32, Math.min(960, (int) Math.ceil(LINE * s.across() / s.down() / 16) * 16)), x -> new ArrayList<>()).add(s);
        for (java.util.Map.Entry<Integer, List<Strip>> e : wide.entrySet()) {
            int w = e.getKey(), n = LINE * w;
            List<Strip> list = e.getValue();
            for (int from = 0; from < list.size(); from += BATCH) {
                List<Strip> part = list.subList(from, Math.min(list.size(), from + BATCH));
                float[] in = new float[part.size() * 3 * n];
                Arrays.fill(in, 1f); // white margin
                for (int b = 0; b < part.size(); b++) cut(p, part.get(b), in, b * 3 * n, w);
                float[] out = run(reader, in, part.size(), 3, LINE, w);
                int classes = letters.length + 1, steps = out.length / part.size() / classes;
                for (int b = 0; b < part.size(); b++) spell(part.get(b), out, b * steps * classes, steps, classes);
            }
        }
    }

    private static void cut(Photo p, Strip s, float[] in, int at, int width) {
        int w = Math.max(1, Math.min(width, Math.round(LINE * s.across() / s.down())));
        float ux = (s.x[1] - s.x[0]) / w, uy = (s.y[1] - s.y[0]) / w, vx = (s.x[3] - s.x[0]) / LINE, vy = (s.y[3] - s.y[0]) / LINE;
        int k = Math.max(1, Math.min(6, (int) Math.ceil(s.down() / LINE - .25f))), n = LINE * width; // k x k samples per point when the photo is larger than needed
        float[] one = new float[3];
        for (int y = 0; y < LINE; y++) {
            for (int x = 0; x < w; x++) {
                Arrays.fill(one, 0);
                for (int j = 0; j < k; j++) {
                    for (int i = 0; i < k; i++) {
                        float a = x + (i + .5f) / k, b = y + (j + .5f) / k;
                        p.sample(s.x[0] + a * ux + b * vx - .5f, s.y[0] + a * uy + b * vy - .5f, one, 0, 1, 1f / (k * k));
                    }
                }
                for (int c = 0; c < 3; c++) in[at + c * n + y * width + x] = one[2 - c] / 127.5f - 1; // B, G, R
            }
        }
    }

    private void spell(Strip s, float[] o, int at, int steps, int classes) {
        StringBuilder text = new StringBuilder();
        float sum = 0;
        int n = 0, last = -1;
        for (int t = 0; t < steps; t++) {
            int best = 0, row = at + t * classes;
            for (int c = 1; c < classes; c++) if (o[row + c] > o[row + best]) best = c;
            if (best != 0 && best != last) {
                text.append(letters[best - 1]);
                sum += o[row + best];
                n++;
            }
            last = best;
        }
        s.text = text.toString().trim();
        s.sure = n == 0 ? 0 : sum / n;
    }

    /** Reads every strip, after deciding which way up the photo is. Returns the quarter turns. */
    private int readAll(Photo p, List<Strip> all, List<Strip> out) throws OrtException {
        if (all.isEmpty()) return 0;
        double tall = 0, flat = 0;
        for (Strip s : all) {
            if (s.tall()) tall += s.across() * s.down();
            else flat += s.across() * s.down();
        }
        boolean side = tall > flat;
        List<Strip> some = new ArrayList<>();
        for (Strip s : all) if (s.tall() == side && some.size() < 8) some.add(s);
        int a = side ? 1 : 0, turn = vote(p, some, a) * (side ? 1 : 1.3) >= vote(p, some, a + 2) ? a : a + 2;
        for (Strip s : all) if (s.tall() == side || Math.min(s.across(), s.down()) * 1.5 > Math.max(s.across(), s.down())) out.add(s.turned(turn));
        read(p, out);
        numbers(p, out);
        return turn;
    }

    /**
     * The reader tends to drop digits that stand inside a Hebrew line ("250 gram"), but reads a number alone well. So lines
     * that talk about an amount are cut at the spaces and read again word by word, from the right.
     */
    private void numbers(Photo p, List<Strip> all) throws OrtException {
        List<List<Strip>> cut = new ArrayList<>();
        List<Strip> from = new ArrayList<>(), words = new ArrayList<>();
        for (Strip s : all) {
            if (s.across() < 1.5f * s.down() || !AMOUNT.matcher(s.text).find()) continue;
            List<Strip> parts = split(p, s);
            if (parts.size() < 2 || parts.size() > 8) continue;
            from.add(s);
            cut.add(parts);
            words.addAll(parts);
        }
        if (words.isEmpty()) return;
        read(p, words);
        for (int i = 0; i < from.size(); i++) {
            StringBuilder t = new StringBuilder();
            float least = 1;
            boolean digit = false;
            for (int k = cut.get(i).size() - 1; k >= 0; k--) {
                Strip w = cut.get(i).get(k);
                if (w.text.isEmpty()) continue;
                t.append(t.length() == 0 ? "" : " ").append(w.text);
                boolean n = w.text.matches(".*\\d.*");
                digit |= n;
                if (n) least = Math.min(least, w.sure);
            }
            if (digit) from.get(i).amount = t.toString();
            from.get(i).amountSure = least;
        }
    }

    private static final java.util.regex.Pattern AMOUNT = java.util.regex.Pattern.compile("\\d|%|גרם|גר'|ג'$|מ\"ל|מל$|ליטר|ק\"ג|קילו|תכולה|משקל|שומן|נטו|יחידות");

    /** The words of a line, from the left, by the empty columns between them. */
    private static List<Strip> split(Photo p, Strip s) {
        int w = Math.max(8, Math.round(LINE * s.across() / s.down()));
        float[] in = new float[3 * LINE * w];
        cut(p, s, in, 0, w);
        float[] ink = new float[w];
        for (int x = 0; x < w; x++) {
            float lo = 9, hi = -9;
            for (int y = 7; y < LINE - 7; y++) {
                float v = in[y * w + x] + in[LINE * w + y * w + x] + in[2 * LINE * w + y * w + x];
                lo = Math.min(lo, v);
                hi = Math.max(hi, v);
            }
            ink[x] = hi - lo;
        }
        float[] sorted = ink.clone();
        Arrays.sort(sorted);
        List<Strip> out = new ArrayList<>();
        for (float part = .3f; part < .7f && out.size() < 2; part += .12f) out = split(s, ink, sorted[(int) (w * .85)] * part); // a busy background hides the spaces
        return out;
    }

    private static List<Strip> split(Strip s, float[] ink, float top) {
        int w = ink.length;
        List<Strip> out = new ArrayList<>();
        int start = -1, quiet = 0;
        for (int x = 0; x <= w; x++) {
            boolean dark = x < w && ink[x] > top;
            if (dark) {
                if (start < 0) start = x;
                quiet = 0;
            } else if (start >= 0 && (++quiet >= 7 || x == w)) {
                int end = x - quiet + 1;
                if (end - start >= 5) out.add(s.part((start - 4f) / w, (end + 4f) / w));
                start = -1;
            }
        }
        return out;
    }

    private double vote(Photo p, List<Strip> some, int turn) throws OrtException {
        List<Strip> t = new ArrayList<>();
        for (Strip s : some) t.add(s.turned(turn));
        read(p, t);
        double v = 0;
        for (Strip s : t) if (s.sure > .5) v += s.sure * s.sure * s.text.length() * Math.sqrt(s.down());
        return v;
    }

    /** Everything, as JSON for core/scan.js. Places are 0..1 of the photo after `turn` quarter turns anticlockwise. */
    String look(Photo p) throws OrtException {
        long t0 = System.nanoTime();
        List<Seen> items = products(p);
        long t1 = System.nanoTime();
        List<Strip> all = strips(p), texts = new ArrayList<>();
        long t2 = System.nanoTime();
        int turn = readAll(p, all, texts);
        long t3 = System.nanoTime();
        StringBuilder j = new StringBuilder("{\"turn\":").append(turn).append(",\"ms\":[").append((t1 - t0) / 1000000).append(',').append((t2 - t1) / 1000000).append(',').append((t3 - t2) / 1000000).append("],\"items\":[");
        for (int i = 0; i < items.size(); i++) {
            Seen d = items.get(i);
            float[] a = spin(d.box[0], d.box[1], turn), b = spin(d.box[2], d.box[3], turn);
            j.append(i == 0 ? "" : ",").append(String.format(Locale.ROOT, "{\"k\":%d,\"s\":%.3f,\"b\":[%.4f,%.4f,%.4f,%.4f]}", d.kind, d.score, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])));
        }
        j.append("],\"texts\":[");
        float w = turn % 2 == 0 ? p.w : p.h, h = turn % 2 == 0 ? p.h : p.w;
        boolean first = true;
        for (Strip s : texts) {
            if (s.text.isEmpty()) continue;
            float[] c = spin((s.x[0] + s.x[2]) / 2 / p.w, (s.y[0] + s.y[2]) / 2 / p.h, turn);
            j.append(first ? "" : ",").append("{\"t\":").append(quote(s.text)).append(String.format(Locale.ROOT, ",\"c\":%.3f,\"x\":%.4f,\"y\":%.4f,\"w\":%.4f,\"h\":%.4f}", s.sure, c[0], c[1], s.across() / w, s.down() / h));
            if (!s.amount.isEmpty()) j.insert(j.length() - 1, String.format(Locale.ROOT, ",\"n\":%s,\"nc\":%.3f", quote(s.amount), s.amountSure));
            first = false;
        }
        return j.append("]}").toString();
    }

    private static float[] spin(float x, float y, int turn) {
        return turn == 1 ? new float[] {y, 1 - x} : turn == 2 ? new float[] {1 - x, 1 - y} : turn == 3 ? new float[] {1 - y, x} : new float[] {x, y};
    }

    private static String quote(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\');
            if (c >= ' ') b.append(c);
        }
        return b.append('"').toString();
    }
}
