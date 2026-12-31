package app.bidamacoaster.game;

import android.app.Activity;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Collections;
import java.util.List;

/** 画面いっぱいの WebView 1枚で、アプリに入れたゲームを開くだけ。通信はしない。 */
public class MainActivity extends Activity {
    private static final String HOME = "file:///android_asset/";
    private WebView web;
    private final int[] pad = new int[4]; // 上・下・左・右のよける幅
    private boolean ready;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 28) { // カメラの穴のまわりまで画面を使う
            try {
                WindowManager.LayoutParams p = w.getAttributes();
                WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
                w.setAttributes(p);
            } catch (ReflectiveOperationException e) { /* なくても遊べる */ }
        }
        web = new WebView(this);
        web.setBackgroundColor(0xff8fd0ff);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
        web.setLongClickable(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override @SuppressWarnings("deprecation") public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith(HOME); }
            @Override public void onPageFinished(WebView v, String url) { ready = true; sendInsets(); }
        });
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                pad[0] = in.getSystemWindowInsetTop();
                pad[1] = in.getSystemWindowInsetBottom();
                pad[2] = in.getSystemWindowInsetLeft();
                pad[3] = in.getSystemWindowInsetRight();
                if (Build.VERSION.SDK_INT >= 28) {
                    try {
                        Object c = WindowInsets.class.getMethod("getDisplayCutout").invoke(in);
                        String[] side = { "Top", "Bottom", "Left", "Right" };
                        if (c != null) for (int i = 0; i < 4; i++) pad[i] = Math.max(pad[i], (Integer) c.getClass().getMethod("getSafeInset" + side[i]).invoke(c));
                    } catch (ReflectiveOperationException e) { /* そのまま */ }
                }
                sendInsets();
                return in.consumeSystemWindowInsets();
            }
        });
        if (Build.VERSION.SDK_INT >= 29) web.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) { keepEdges(v, r - l, b - t); }
        });
        setContentView(web);
        immersive();
        web.loadUrl(HOME + "index.html");
    }

    private void sendInsets() {
        if (!ready) return;
        float d = getResources().getDisplayMetrics().density;
        StringBuilder q = new StringBuilder("window.setInset&&setInset(");
        for (int i = 0; i < 4; i++) q.append(i > 0 ? "," : "").append(Math.round(pad[i] / d));
        web.evaluateJavascript(q.append(")").toString(), null);
    }

    /** 画面のはしからなぞったとき、スマホの「戻る」と取り合わないようにする（Android 10以上） */
    private static void keepEdges(View v, int w, int h) {
        try { View.class.getMethod("setSystemGestureExclusionRects", List.class).invoke(v, Collections.singletonList(new Rect(0, 0, w, h))); }
        catch (ReflectiveOperationException e) { /* なくても遊べる */ }
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.goBack&&goBack())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }
}
