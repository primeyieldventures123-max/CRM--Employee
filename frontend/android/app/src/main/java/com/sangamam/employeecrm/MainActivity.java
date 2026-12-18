package com.sangamam.employeecrm;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int LIGHT_BAR_BG = Color.WHITE;
    private static final int DARK_BAR_BG = Color.parseColor("#1E2430");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applySystemBarInsets();
        applyAdaptiveSystemBars(getResources().getConfiguration());
        applySystemFontScale(getResources().getConfiguration());
    }

    @Override
    public void onResume() {
        super.onResume();
        applyAdaptiveSystemBars(getResources().getConfiguration());
        applySystemFontScale(getResources().getConfiguration());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyAdaptiveSystemBars(getResources().getConfiguration());
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyAdaptiveSystemBars(newConfig);
        applySystemFontScale(newConfig);
    }

    private void applySystemBarInsets() {
        View contentView = findViewById(android.R.id.content);
        if (contentView == null) {
            return;
        }
        ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(contentView);
    }

    private void applyAdaptiveSystemBars(Configuration config) {
        boolean isNightMode =
            config != null
                && (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int barBg = isNightMode ? DARK_BAR_BG : LIGHT_BAR_BG;

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(barBg);
        }
        getWindow().getDecorView().setBackgroundColor(barBg);
        getWindow().setStatusBarColor(barBg);
        getWindow().setNavigationBarColor(barBg);

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isNightMode);
            controller.setAppearanceLightNavigationBars(!isNightMode);
        }
    }

    private void applySystemFontScale(Configuration config) {
        if (this.bridge == null) {
            return;
        }
        final WebView webView = this.bridge.getWebView();
        if (webView == null) {
            return;
        }

        final float fontScale = config != null && config.fontScale > 0 ? config.fontScale : 1.0f;
        final int textZoom = Math.max(50, Math.round(fontScale * 100f));

        webView.post(() -> {
            WebSettings settings = webView.getSettings();
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setTextZoom(textZoom);

            String js = "try {"
                    + "document.documentElement.style.setProperty('--android-font-scale', '" + fontScale + "');"
                    + "window.__ANDROID_FONT_SCALE__ = " + fontScale + ";"
                    + "window.dispatchEvent(new CustomEvent('androidFontScaleChange', { detail: { fontScale: "
                    + fontScale + ", textZoom: " + textZoom + " } }));"
                    + "} catch (e) {}";
            webView.evaluateJavascript(js, null);
        });
    }
}
