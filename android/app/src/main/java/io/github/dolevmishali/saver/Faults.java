package io.github.dolevmishali.saver;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What only Android knows, for the fault log in core/log.js: the device, and why the app ended last time.
 * A crash is written to a private file as it happens and read at the next start. It holds class names and line numbers,
 * never an exception's message, which may quote a page or an address. Nothing here sends anything.
 */
final class Faults {
    private static final int MAX_FILE = 20_000;
    private static boolean watching;

    private Faults() {}

    private static File file(Context c) {
        return new File(c.getFilesDir(), "crash.txt");
    }

    /** Records a crash and then lets Android handle it as usual. */
    static synchronized void watch(Context context) {
        if (watching) return;
        watching = true;
        Context app = context.getApplicationContext();
        Thread.UncaughtExceptionHandler before = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, e) -> {
            try {
                Throwable root = e;
                for (int i = 0; root.getCause() != null && i < 8; i++) root = root.getCause();
                note(app, new JSONObject().put("kind", "crash").put("name", root.getClass().getSimpleName()).put("where", frames(root)));
            } catch (JSONException | RuntimeException ignored) {
                // the crash itself matters more
            }
            if (before != null) before.uncaughtException(thread, e);
        });
    }

    /** The top frame, wherever it is, and then only our own code: "MainActivity.shop:141". */
    private static JSONArray frames(Throwable e) {
        JSONArray out = new JSONArray();
        String ours = Faults.class.getPackage().getName();
        StackTraceElement[] all = e.getStackTrace();
        for (int i = 0; i < all.length && out.length() < 6; i++) {
            StackTraceElement f = all[i];
            if (i > 0 && !f.getClassName().startsWith(ours)) continue;
            String type = f.getClassName().substring(f.getClassName().lastIndexOf('.') + 1);
            out.put(type + "." + f.getMethodName() + ":" + Math.max(0, f.getLineNumber()));
        }
        return out;
    }

    /** One line per event. Also used when a browser window's process dies, which the app survives. */
    static synchronized void note(Context c, JSONObject event) {
        File f = file(c);
        if (f.length() > MAX_FILE) return;
        try (FileOutputStream out = new FileOutputStream(f, true)) {
            out.write((event.put("at", System.currentTimeMillis()) + "\n").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | JSONException ignored) {
            // no room to write: the log simply misses this one
        }
    }

    /** What ended the app since the last call. Each event is returned once, and the log sorts them by time. */
    static synchronized JSONArray take(Context c) {
        JSONArray out = new JSONArray();
        File f = file(c);
        try {
            if (f.exists()) for (String line : Files.readAllLines(f.toPath(), StandardCharsets.UTF_8)) if (!line.isEmpty()) out.put(new JSONObject(line));
        } catch (IOException | JSONException ignored) {
            // a half-written line: keep what was read
        }
        f.delete();
        if (Build.VERSION.SDK_INT >= 30) exits(c, out);
        return out;
    }

    /** From Android 11 the system remembers how the app ended, including what our own handler can't see. */
    private static void exits(Context c, JSONArray out) {
        SharedPreferences seen = c.getSharedPreferences("faults", Context.MODE_PRIVATE);
        long last = seen.getLong("exits", 0), newest = last;
        try {
            // Before the first call, only what happened since this version was installed.
            if (last == 0) newest = last = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime;
            for (ApplicationExitInfo x : c.getSystemService(ActivityManager.class).getHistoricalProcessExitReasons(c.getPackageName(), 0, 10)) {
                if (x.getTimestamp() <= last) break; // newest first
                newest = Math.max(newest, x.getTimestamp());
                String kind = kind(x);
                if (kind != null) out.put(new JSONObject().put("kind", kind).put("at", x.getTimestamp()).put("memoryMb", x.getPss() / 1024));
            }
        } catch (PackageManager.NameNotFoundException | JSONException | RuntimeException ignored) {
            // the system's record is a bonus
        }
        seen.edit().putLong("exits", newest).apply();
    }

    private static String kind(ApplicationExitInfo x) {
        boolean inUse = x.getImportance() <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE;
        switch (x.getReason()) {
            case ApplicationExitInfo.REASON_CRASH_NATIVE:
                return "native";
            case ApplicationExitInfo.REASON_ANR:
                return "stuck";
            case ApplicationExitInfo.REASON_LOW_MEMORY:
                return inUse ? "memory" : null; // closing an app in the background is ordinary
            default:
                return null; // REASON_CRASH is already in our own file, and the rest are ordinary
        }
    }

    /** For the top of a report. Nothing that identifies the phone or its owner. */
    static JSONObject device(Context c) {
        JSONObject r = new JSONObject();
        try {
            r.put("maker", Build.MANUFACTURER).put("model", Build.MODEL).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT);
            PackageInfo web = WebView.getCurrentWebViewPackage();
            if (web != null) r.put("webview", "WebView " + web.versionName);
            r.put("build", c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode);
        } catch (JSONException | PackageManager.NameNotFoundException | RuntimeException ignored) {
            // a shorter report
        }
        return r;
    }

    /** Android's own share window. Saver also accepts shared text, so it is left out of the choices. */
    static Intent share(Context c, String text) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, "דיווח על תקלה ב-Saver").putExtra(Intent.EXTRA_TEXT, text);
        return Intent.createChooser(send, "לאן לשתף את הדיווח").putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] {new ComponentName(c, MainActivity.class)});
    }

    static void copy(Context c, String text) {
        c.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Saver", text));
    }
}
