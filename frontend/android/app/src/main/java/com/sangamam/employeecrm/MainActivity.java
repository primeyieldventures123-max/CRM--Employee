package com.sangamam.employeecrm;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int SYSTEM_BAR_BG = Color.WHITE;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.light(SYSTEM_BAR_BG, SYSTEM_BAR_BG),
            SystemBarStyle.light(SYSTEM_BAR_BG, SYSTEM_BAR_BG)
        );
        applySystemBarInsets();
        applyLightSystemBars();
        applySystemFontScale(getResources().getConfiguration());
    }

    @Override
    public void onResume() {
        super.onResume();
        applyLightSystemBars();
        applySystemFontScale(getResources().getConfiguration());
    }

    private void applySystemBarInsets() {
        View contentView = findViewById(android.R.id.content);
        if (contentView == null) {
            return;
        }
        contentView.setBackgroundColor(SYSTEM_BAR_BG);
        ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(contentView);
    }

    private void applyLightSystemBars() {
        getWindow().getDecorView().setBackgroundColor(SYSTEM_BAR_BG);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(true);
            controller.setAppearanceLightNavigationBars(true);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applySystemFontScale(newConfig);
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
