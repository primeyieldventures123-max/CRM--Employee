package com.sangamam.employeecrm;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applySystemFontScale(getResources().getConfiguration());
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemFontScale(getResources().getConfiguration());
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
