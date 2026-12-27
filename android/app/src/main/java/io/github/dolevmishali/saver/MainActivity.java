package io.github.dolevmishali.saver;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Two WebViews: ours (list, products, loader) and the store's site, shown only for sign-in and checkout. */
public class MainActivity extends Activity {
    private static final String APP = "https://app.saver.invalid/";
    private static final String SHOP = "https://www.shufersal.co.il/online/";
    private static final int GREEN = Color.rgb(18, 82, 59);
    private WebView ui, shop;
    private LinearLayout shopPane;
    private TextView title;
    private boolean shopShown;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(GREEN);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            }
            return in;
        });
        shop = web();
        ui = web();
        shopPane = new LinearLayout(this);
        shopPane.setOrientation(LinearLayout.VERTICAL);
        shopPane.addView(bar(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        shopPane.addView(shop, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        // The store stays laid out underneath our screen, so it keeps working in the background.
        root.addView(shopPane);
        root.addView(ui);
        setContentView(root);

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
                recreate();
                return true;
            }
        });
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
                recreate();
                return true;
            }
        });
        ui.addJavascriptInterface(new Bridge(), "SaverNative");
        ui.loadUrl(APP);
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
        bar.setBackgroundColor(GREEN);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Button back = new Button(this);
        back.setText("חזרה לרשימה");
        back.setAllCaps(false);
        back.setTextSize(17);
        back.setTextColor(Color.WHITE);
        back.setBackgroundColor(Color.TRANSPARENT);
        back.setOnClickListener(v -> closeShop());
        title = new TextView(this);
        title.setTextColor(Color.WHITE);
        title.setTextSize(17);
        title.setGravity(Gravity.CENTER);
        bar.addView(back);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        return bar;
    }

    private void open(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (RuntimeException ignored) {
            // no app can handle it
        }
    }

    private void hideShop() {
        shopShown = false;
        ui.bringToFront();
        ui.requestFocus();
        CookieManager.getInstance().flush();
    }

    private void closeShop() {
        hideShop();
        ui.evaluateJavascript("__saverClosed();document.dispatchEvent(new Event('visibilitychange'))", null);
    }

    @Override
    public void onBackPressed() {
        if (shopShown) closeShop();
        else ui.evaluateJavascript("__saverBack()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush(); // stay signed in
    }

    @Override
    protected void onDestroy() {
        ui.destroy();
        shop.destroy();
        super.onDestroy();
    }

    private class Bridge {
        @JavascriptInterface
        public void eval(int id, String js) {
            runOnUiThread(() -> shop.evaluateJavascript(js, r -> ui.evaluateJavascript("__saver(" + id + "," + r + ")", null)));
        }

        @JavascriptInterface
        public void load(String url) {
            if (url.startsWith(SHOP)) runOnUiThread(() -> shop.loadUrl(url));
        }

        @JavascriptInterface
        public void show(String text) {
            runOnUiThread(() -> {
                shopShown = true;
                title.setText(text);
                shopPane.bringToFront();
                shop.requestFocus();
            });
        }

        @JavascriptInterface
        public void hide() {
            runOnUiThread(MainActivity.this::hideShop);
        }
    }
}
