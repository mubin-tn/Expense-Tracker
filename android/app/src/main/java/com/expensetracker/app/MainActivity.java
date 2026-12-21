package com.expensetracker.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.LinearLayout;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebBackForwardList;
import android.webkit.WebHistoryItem;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full-screen WebView around the deployed Expense Tracker site. */
public class MainActivity extends Activity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int navy = Color.parseColor("#173d73");
        int page = Color.parseColor("#edf1f6");
        getWindow().setStatusBarColor(navy);
        getWindow().setNavigationBarColor(page);

        webView = new WebView(this);
        webView.setBackgroundColor(page);

        // Android 15+ draws the app under the status bar and the navigation buttons.
        // Spacers the size of those bars (and of the keyboard) keep the page clear of them.
        View topSpace = new View(this);
        topSpace.setBackgroundColor(navy);
        View bottomSpace = new View(this);
        bottomSpace.setBackgroundColor(page);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(page);
        root.addView(topSpace, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0));
        root.addView(webView, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(bottomSpace, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0));
        setContentView(root);

        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
                topSpace.getLayoutParams().height = bars.top;
                bottomSpace.getLayoutParams().height = Math.max(bars.bottom, keyboard.bottom);
                root.setPadding(bars.left, 0, bars.right, 0);
                topSpace.requestLayout();
                bottomSpace.requestLayout();
                return WindowInsets.CONSUMED;
            });
            // White status bar icons on navy; dark navigation buttons on the light page colour.
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                    WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else if (Build.VERSION.SDK_INT >= 26) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }

        // Lets chrome://inspect on a computer look inside the app (debug builds only).
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);   // localStorage (Quran settings, cached data)
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // Follow the phone's font size, but not so far that pages lose their layout.
        settings.setTextZoom(Math.min(settings.getTextZoom(), 115));

        // Keep the sign-in cookie between launches.
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        final String appHost = Uri.parse(BuildConfig.START_URL).getHost();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (appHost != null && appHost.equals(uri.getHost())) return false;
                // Other sites (e.g. Quran Foundation credit link) open in the browser.
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                view.loadData(
                    "<html><body style='font-family:sans-serif;text-align:center;padding:40px;color:#34435a;background:#edf1f6'>"
                        + "<h2 style='color:#173d73'>No connection</h2><p>Check your internet and try again.</p>"
                        + "<button onclick='location.href=\"" + BuildConfig.START_URL + "\"' "
                        + "style='padding:12px 20px;border:0;border-radius:7px;background:#173d73;color:white;font-size:16px'>Retry</button>"
                        + "</body></html>",
                    "text/html", "UTF-8");
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                CookieManager.getInstance().flush();
            }

            // Android may kill the page's renderer to free memory (or it crashes). The
            // WebView is then dead and would stay blank: start the screen afresh.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                String lastUrl = view.getUrl();
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                webView = null;
                Intent restart = getIntent();
                if (lastUrl != null && lastUrl.startsWith("http")) restart.putExtra(EXTRA_URL, lastUrl);
                finish();
                startActivity(restart);
                overridePendingTransition(0, 0);
                return true;
            }
        });

        // Coming back after Android closed the app: restoreState brings back the history
        // but often not the page itself (a blank screen), so load the last page again.
        String startUrl = getIntent().getStringExtra(EXTRA_URL);
        if (startUrl == null || !startUrl.startsWith("http")) startUrl = BuildConfig.START_URL;
        if (savedInstanceState != null) {
            WebBackForwardList history = webView.restoreState(savedInstanceState);
            WebHistoryItem current = history != null ? history.getCurrentItem() : null;
            String restored = current != null ? current.getUrl() : null;
            if (restored != null && restored.startsWith("http")) webView.loadUrl(restored);
            else webView.loadUrl(startUrl);
        } else {
            webView.loadUrl(startUrl);
        }
    }

    private static final String EXTRA_URL = "com.expensetracker.app.URL";

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
