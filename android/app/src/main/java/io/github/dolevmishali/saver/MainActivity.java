package io.github.dolevmishali.saver;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONException;
import org.json.JSONObject;

/** Our screen (list, products, loader) above one WebView per store. A store is shown only for sign-in and checkout. */
public class MainActivity extends Activity {
    private static final String APP = "https://app.saver.invalid/";
    private static final Map<String, String> SITES = new HashMap<>();
    static {
        SITES.put("shufersal", "https://www.shufersal.co.il/");
        SITES.put("ramilevy", "https://www.rami-levy.co.il/");
    }
    private static final int MIC = 7;
    private static final int MAX_PAGE = 4_000_000;
    private static final int SUN = Color.rgb(255, 223, 82), INK = Color.rgb(33, 24, 67);
    private final Map<String, WebView> shops = new HashMap<>();
    private WebView ui;
    private FrameLayout root, shopHolder;
    private String userAgent, shared;
    private LinearLayout shopPane;
    private TextView title;
    private boolean shopShown;
    private Voice voice;
    private Camera camera;
    private boolean resumed;
    private int micAsk; // the screen's question that waits for the permission answer

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Faults.watch(this);
        root = new FrameLayout(this);
        paintEdges();
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            }
            return in;
        });
        voice = new Voice(this, e -> ui.evaluateJavascript("__saverVoice(" + e + ")", null), this::keepAwake);
        camera = new Camera(this, this::answer);
        ui = web();
        ui.setBackgroundColor(SUN); // no white flash between the system splash and ours
        userAgent = ui.getSettings().getUserAgentString();
        shared = sharedText(getIntent());
        shopHolder = new FrameLayout(this);
        shopPane = new LinearLayout(this);
        shopPane.setOrientation(LinearLayout.VERTICAL);
        shopPane.addView(bar(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        shopPane.addView(shopHolder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        // Stores stay laid out underneath our screen, so they keep working in the background.
        root.addView(shopPane);
        root.addView(ui);
        setContentView(root);

        ui.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!r.getUrl().toString().startsWith(APP)) return null;
                if (!"/".equals(r.getUrl().getPath())) return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
                try {
                    return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                } catch (IOException e) {
                    throw new IllegalStateException(e);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // our screen never navigates, so the bridge is never exposed to another site
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                return rendererGone(null, d);
            }
        });
        ui.addJavascriptInterface(new Bridge(), "SaverNative");
        ui.loadUrl(APP);
    }

    private WebView shop(String id) {
        WebView known = shops.get(id);
        if (known != null) return known;
        WebView shop = web();
        CookieManager.getInstance().setAcceptThirdPartyCookies(shop, true); // payment frames
        shop.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String s = r.getUrl().getScheme();
                if ("https".equals(s) || "http".equals(s)) return false;
                if (shopShown && ("tel".equals(s) || "mailto".equals(s))) open(r.getUrl());
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                return rendererGone(id, d);
            }

            // Only the page itself, not its pictures and ads. The store's own text and address stay out.
            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                if (r.isForMainFrame()) fault("page", id, "http", "status", e.getStatusCode());
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                int code = e.getErrorCode();
                fault("page", id, code == ERROR_HOST_LOOKUP ? "dns" : code == ERROR_TIMEOUT ? "timeout" : code == ERROR_FAILED_SSL_HANDSHAKE ? "ssl" : "net", "code", code);
            }

            @Override
            public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
                fault("page", id, "ssl", "code", e.getPrimaryError());
                super.onReceivedSslError(v, h, e); // refuses the page
            }
        });
        shops.put(id, shop);
        shopHolder.addView(shop, 0);
        return shop;
    }

    /** Tells the fault log on our screen about something only Android sees. */
    private void fault(String step, String shop, String kind, String name, int value) {
        try {
            ui.evaluateJavascript("__saverFault(" + JSONObject.quote(step) + "," + new JSONObject().put("store", shop).put("kind", kind).put(name, value) + ")", null);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A browser window died. Our screen may be the one, so the note goes to a file and is read after the restart. */
    private boolean rendererGone(String shop, RenderProcessGoneDetail d) {
        try {
            Faults.note(this, new JSONObject().put("kind", "renderer").put("store", shop).put("crashed", d.didCrash()));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        recreate();
        return true;
    }

    private static String sharedText(Intent i) {
        return i != null && Intent.ACTION_SEND.equals(i.getAction()) ? i.getStringExtra(Intent.EXTRA_TEXT) : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String text = sharedText(i);
        if (text == null) return;
        shared = text;
        if (shopShown) closeShop();
        ui.evaluateJavascript("__saverShared()", null);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView web() {
        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        w.setWebChromeClient(new WebChromeClient());
        return w;
    }

    private View bar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setBackgroundColor(INK);
        bar.setPadding(dp(16), dp(10), dp(16), dp(12));
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Button back = new Button(this);
        back.setText("חזרה לרשימה");
        back.setAllCaps(false);
        back.setTextSize(17);
        back.setTextColor(INK);
        back.setTypeface(Typeface.DEFAULT_BOLD);
        back.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable pill = new GradientDrawable();
        pill.setColor(SUN);
        pill.setCornerRadius(dp(16));
        back.setBackground(pill);
        back.setStateListAnimator(null);
        back.setOnClickListener(v -> closeShop());
        title = new TextView(this);
        title.setTextColor(Color.WHITE);
        title.setTextSize(17);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        bar.addView(back, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(48)));
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        return bar;
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }

    /** Colours behind the system bars: yellow above our screen, purple below it and around a store. */
    @SuppressWarnings("deprecation")
    private void paintEdges() {
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, shopShown ? new int[] {INK, INK} : new int[] {SUN, SUN, INK, INK}));
        getWindow().getDecorView().setSystemUiVisibility(shopShown ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        getWindow().setStatusBarColor(shopShown ? INK : SUN);
        getWindow().setNavigationBarColor(INK);
    }

    private void open(Uri uri) {
        open(new Intent(Intent.ACTION_VIEW, uri));
    }

    private void open(Intent i) {
        try {
            startActivity(i);
        } catch (RuntimeException ignored) {
            // no app can handle it
        }
    }

    private void hideShop() {
        shopShown = false;
        paintEdges();
        ui.bringToFront();
        ui.requestFocus();
        CookieManager.getInstance().flush();
    }

    /** Android has no "delete this site's cookies", so each one is replaced with an expired one, for every scope it may have been set with. */
    private static void forgetCookies(String site) {
        CookieManager jar = CookieManager.getInstance();
        String host = Uri.parse(site).getHost(), base = host.substring(host.indexOf('.')); // www.store.co.il -> .store.co.il
        for (String path : new String[] {"/", "/online", "/online/he", "/he", "/api"}) {
            String all = jar.getCookie(site.substring(0, site.length() - 1) + path);
            if (all == null) continue;
            for (String c : all.split(";")) {
                String gone = c.split("=", 2)[0].trim() + "=; Max-Age=0; Secure; Path=" + path;
                jar.setCookie(site, gone);
                jar.setCookie(site, gone + "; Domain=" + host);
                jar.setCookie(site, gone + "; Domain=" + base);
            }
        }
        jar.flush();
    }

    private void closeShop() {
        hideShop();
        ui.evaluateJavascript("__saverClosed()", null);
    }

    @Override
    public void onBackPressed() {
        if (shopShown) closeShop();
        else ui.evaluateJavascript("__saverBack()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    /** Looking in the fridge takes longer than the screen's timeout, and a dark screen would stop the recording. */
    private void keepAwake(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private boolean micAllowed() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code != MIC || micAsk == 0) return;
        // Without a rationale to show, Android has probably stopped asking, and only the settings screen helps.
        String said = micAllowed() ? "granted" : results.length > 0 && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO) ? "blocked" : "denied";
        answer(micAsk, JSONObject.quote(said));
        micAsk = 0;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        camera.result(code, result, data);
    }

    private void answer(int id, Object value) {
        ui.evaluateJavascript("__saver(" + id + "," + value + ")", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
    }

    @Override
    protected void onPause() {
        super.onPause();
        resumed = false;
        voice.leave("left"); // never listen while another screen is in front
        CookieManager.getInstance().flush(); // stay signed in
    }

    @Override
    protected void onDestroy() {
        voice.destroy();
        camera.destroy();
        ui.destroy();
        for (WebView w : shops.values()) w.destroy();
        super.onDestroy();
    }

    private static final class Refused extends IOException {
        final int status;

        Refused(int status) {
            super("status " + status);
            this.status = status;
        }
    }

    /** Downloads a recipe page the user asked for. Public https addresses only. */
    private String download(String address) throws IOException {
        URL url = new URL(address.replaceFirst("(?i)^http:", "https:"));
        for (int hop = 0; hop < 6; hop++) {
            if (!"https".equalsIgnoreCase(url.getProtocol())) throw new IOException("not https");
            for (InetAddress a : InetAddress.getAllByName(url.getHost())) {
                if (a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isAnyLocalAddress()) throw new IOException("private address");
            }
            HttpURLConnection c = (HttpURLConnection) url.openConnection();
            try {
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(12000);
                c.setReadTimeout(12000);
                c.setRequestProperty("User-Agent", userAgent);
                c.setRequestProperty("Accept", "text/html");
                c.setRequestProperty("Accept-Language", "he-IL,he;q=0.9,en;q=0.7");
                int code = c.getResponseCode();
                String next = c.getHeaderField("Location");
                if (code >= 300 && code < 400 && next != null) {
                    url = new URL(url, next.replaceFirst("(?i)^http:", "https:"));
                    continue;
                }
                if (code != 200) throw new Refused(code);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[16384];
                    for (int n; (n = in.read(buf)) > 0 && out.size() < MAX_PAGE; ) out.write(buf, 0, n);
                }
                return new String(out.toByteArray(), charset(c.getContentType(), out.toByteArray()));
            } finally {
                c.disconnect();
            }
        }
        throw new IOException("too many redirects");
    }

    private static Charset charset(String type, byte[] page) {
        String start = new String(page, 0, Math.min(page.length, 2048), StandardCharsets.ISO_8859_1);
        Matcher m = Pattern.compile("(?i)charset=[\"']?([\\w-]+)").matcher(type + " " + start);
        try {
            return m.find() ? Charset.forName(m.group(1)) : StandardCharsets.UTF_8;
        } catch (IllegalArgumentException e) {
            return StandardCharsets.UTF_8;
        }
    }

    /** Reachable only from our own screen, which never leaves its address. */
    private class Bridge {
        @JavascriptInterface
        public String device() {
            return Faults.device(MainActivity.this).toString();
        }

        /** Crashes since the last start, each returned once. */
        @JavascriptInterface
        public String crashes() {
            return Faults.take(MainActivity.this).toString();
        }

        /** Opens Android's share window with the text the user has just read. The user picks where it goes, or closes it. */
        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> MainActivity.this.open(Faults.share(MainActivity.this, text)));
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> Faults.copy(MainActivity.this, text));
        }

        @JavascriptInterface
        public void voiceInfo(int id, String lang) {
            runOnUiThread(() -> voice.info(lang, r -> {
                try {
                    r.put("allowed", micAllowed());
                } catch (JSONException e) {
                    throw new IllegalStateException(e);
                }
                answer(id, r);
            }));
        }

        /** Asks for the microphone. Called only from the recording screen, after it explained why. */
        @JavascriptInterface
        public void voiceAllow(int id) {
            runOnUiThread(() -> {
                if (micAllowed()) {
                    answer(id, "\"granted\"");
                    return;
                }
                if (micAsk != 0) answer(micAsk, "\"denied\"");
                micAsk = id;
                requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MIC);
            });
        }

        @JavascriptInterface
        public void voiceStart(int turn, String lang, boolean onDevice) {
            runOnUiThread(() -> {
                voice.start(turn, lang, onDevice);
                if (!resumed) voice.leave("left"); // the screen went away while the request was on its way
            });
        }

        @JavascriptInterface
        public void voiceStop(int turn) {
            runOnUiThread(() -> voice.stop(turn));
        }

        @JavascriptInterface
        public void voiceCancel(int turn) {
            runOnUiThread(() -> voice.cancel(turn));
        }

        /** This app's page in the phone's settings, where a refused microphone can be turned on. */
        @JavascriptInterface
        public void appSettings() {
            runOnUiThread(() -> MainActivity.this.open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))));
        }

        /** Takes or picks one photo. Answers {preview} or {error: cancel | none | read}. */
        @JavascriptInterface
        public void photo(int id, boolean fromCamera) {
            runOnUiThread(() -> camera.ask(id, fromCamera));
        }

        @JavascriptInterface
        public void photoWaiting(int id) {
            camera.waiting(id);
        }

        @JavascriptInterface
        public void photoLook(int id) {
            camera.look(id);
        }

        @JavascriptInterface
        public void photoDrop() {
            runOnUiThread(camera::drop);
        }

        @JavascriptInterface
        public void eval(String shop, int id, String js) {
            if (SITES.containsKey(shop)) runOnUiThread(() -> shop(shop).evaluateJavascript(js, r -> ui.evaluateJavascript("__saver(" + id + "," + r + ")", null)));
        }

        @JavascriptInterface
        public void load(String shop, String url) {
            String site = SITES.get(shop);
            if (site != null && url.startsWith(site)) runOnUiThread(() -> shop(shop).loadUrl(url));
        }

        @JavascriptInterface
        public void show(String shop, String text) {
            if (!SITES.containsKey(shop)) return;
            runOnUiThread(() -> {
                shopShown = true;
                paintEdges();
                title.setText(text);
                shop(shop).bringToFront();
                shopPane.bringToFront();
                shop(shop).requestFocus();
            });
        }

        @JavascriptInterface
        public void hide() {
            runOnUiThread(MainActivity.this::hideShop);
        }

        /** Forgets the store's sign-in on this device: its cookies and its site storage. The other store is untouched. */
        @JavascriptInterface
        public void signOut(String shop) {
            String site = SITES.get(shop);
            if (site == null) return;
            runOnUiThread(() -> {
                WebView old = shops.remove(shop);
                if (old != null) {
                    shopHolder.removeView(old);
                    old.destroy(); // otherwise the open page writes its session back
                }
                forgetCookies(site);
                WebStorage.getInstance().deleteOrigin(site.substring(0, site.length() - 1));
            });
        }

        @JavascriptInterface
        public void fetchPage(int id, String url) {
            new Thread(() -> {
                JSONObject r = new JSONObject();
                try {
                    try {
                        r.put("html", download(url));
                    } catch (IOException | RuntimeException e) {
                        r.put("error", String.valueOf(e.getMessage())).put("type", e.getClass().getSimpleName());
                        if (e instanceof Refused) r.put("status", ((Refused) e).status);
                    }
                } catch (JSONException e) {
                    throw new IllegalStateException(e);
                }
                runOnUiThread(() -> ui.evaluateJavascript("__saver(" + id + "," + r + ")", null));
            }).start();
        }

        @JavascriptInterface
        public String shared() {
            String s = shared;
            shared = null;
            return s;
        }
    }
}
