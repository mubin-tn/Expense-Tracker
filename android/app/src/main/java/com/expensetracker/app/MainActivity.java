package com.expensetracker.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Bitmap;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceResponse;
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
    /** A page that shows nothing for this long is treated as stuck (a hung mobile connection). */
    private static final long STUCK_MS = 15000;
    /** Stuck pages are loaded again this many times before the Retry screen. */
    private static final int AUTO_RETRIES = 2;

    private WebView webView;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private ProgressBar progressBar;
    private View loadingView;
    private TextView loadingText;
    private int retries = 0;
    private String loadingUrl;
    private final Runnable stuckCheck = this::onPageStuck;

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
        // The page, with a thin progress bar on top and a "Loading…" note until the page shows.
        FrameLayout frame = new FrameLayout(this);
        frame.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        LinearLayout loading = new LinearLayout(this);
        loading.setOrientation(LinearLayout.VERTICAL);
        loading.setGravity(Gravity.CENTER);
        loading.setBackgroundColor(page);
        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(navy));
        loading.addView(spinner);
        loadingText = new TextView(this);
        loadingText.setTextColor(Color.parseColor("#34435a"));
        loadingText.setTextSize(15);
        loadingText.setGravity(Gravity.CENTER);
        loadingText.setPadding(40, 24, 40, 0);
        loadingText.setText("Loading…");
        loading.addView(loadingText);
        loadingView = loading;
        frame.addView(loading, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#2f9e6f")));
        progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(page));
        frame.addView(progressBar, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 8, Gravity.TOP));
        root.addView(frame, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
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

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                progressBar.setProgress(progress);
                progressBar.setVisibility(progress >= 100 ? View.GONE : View.VISIBLE);
            }
        });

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
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url == null || !url.startsWith("http")) return; // the Retry screen
                loadingUrl = url;
                // A blank page: say it's loading. Over a shown page, the progress bar is enough.
                if (view.getContentHeight() == 0) showLoading(retries > 0 ? "Slow connection, trying again…" : "Loading…");
                handler.removeCallbacks(stuckCheck);
                handler.postDelayed(stuckCheck, STUCK_MS);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                handler.removeCallbacks(stuckCheck);
                retries = 0;
                loadingView.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showRetry(view, "No connection", "Check your internet and try again.");
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 500) {
                    showRetry(view, "The server didn't answer", "It may be busy. Try again in a moment.");
                }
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

    private void showLoading(String text) {
        loadingText.setText(text);
        loadingView.setVisibility(View.VISIBLE);
    }

    /** Nothing shown for STUCK_MS: load the page again, and after a few tries offer Retry. */
    private void onPageStuck() {
        if (webView == null) return;
        String url = loadingUrl != null ? loadingUrl : BuildConfig.START_URL;
        webView.stopLoading();
        if (retries < AUTO_RETRIES) {
            retries++;
            showLoading("Slow connection, trying again…");
            webView.loadUrl(url);
        } else {
            showRetry(webView, "Taking too long", "The connection is very slow or stuck. Check your internet and try again.");
        }
    }

    /** The Retry screen; Retry loads the page that failed (or the start page). */
    private void showRetry(WebView view, String title, String message) {
        handler.removeCallbacks(stuckCheck);
        retries = 0;
        String url = loadingUrl != null ? loadingUrl : BuildConfig.START_URL;
        view.stopLoading();
        view.loadDataWithBaseURL(null,
            "<html><head><meta name='viewport' content='width=device-width, initial-scale=1'></head>"
                + "<body style='font-family:sans-serif;text-align:center;padding:40px;color:#34435a;background:#edf1f6'>"
                + "<h2 style='color:#173d73'>" + title + "</h2><p>" + message + "</p>"
                + "<button onclick='location.href=\"" + url.replace("\"", "%22").replace("'", "%27") + "\"' "
                + "style='padding:12px 20px;border:0;border-radius:7px;background:#173d73;color:white;font-size:16px'>Retry</button>"
                + "</body></html>",
            "text/html", "UTF-8", null);
        loadingView.setVisibility(View.GONE);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(stuckCheck);
        super.onDestroy();
    }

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
