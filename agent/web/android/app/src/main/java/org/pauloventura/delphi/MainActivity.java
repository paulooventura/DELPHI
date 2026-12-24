package org.pauloventura.delphi;

import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.util.Collections;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * The bundled build is a static export: "/studies" lives in studies.html, "/privacy" in privacy.html.
 * Capacitor answers every address without an extension with index.html, which opened the home page
 * instead. The iPhone app does the same job in AppDelegate.swift (PneumaRouter).
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge != null) {
            bridge.setWebViewClient(new PageClient(bridge, pages()));
            bridge.getWebView().setWebChromeClient(new FilmClient(bridge));
        }
    }

    /** Names of the top-level pages in the bundle, without ".html". */
    private Set<String> pages() {
        Set<String> names = new HashSet<>();
        try {
            String[] files = getAssets().list("public");
            for (String f : files == null ? new String[0] : files) {
                if (f.endsWith(".html")) names.add(f.substring(0, f.length() - 5));
            }
            String[] agreements = getAssets().list("public/agonagreements");
            for (String f : agreements == null ? new String[0] : agreements) {
                if (f.endsWith(".html")) names.add("agonagreements/" + f.substring(0, f.length() - 5));
            }
        } catch (IOException e) {
            return Collections.emptySet();
        }
        return names;
    }

    private static class PageClient extends BridgeWebViewClient {

        private final String appHost;
        private final Set<String> pages;

        PageClient(Bridge bridge, Set<String> pages) {
            super(bridge);
            this.appHost = bridge.getHost();
            this.pages = pages;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String path = url.getPath();
            if (request.isForMainFrame() && path != null && appHost != null && appHost.equals(url.getHost())) {
                String page = path.replaceAll("^/+|/+$", "");
                if (pages.contains(page)) {
                    Uri file = url.buildUpon().path("/" + page + ".html").build();
                    return super.shouldInterceptRequest(view, new Renamed(request, file));
                }
            }
            return super.shouldInterceptRequest(view, request);
        }
    }

    /** Android paints a grey play picture over a film until its first frame; ours stays clear. */
    private static class FilmClient extends BridgeWebChromeClient {

        FilmClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public Bitmap getDefaultVideoPoster() {
            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        }
    }

    /** The same request, reading a different file. The address the page sees does not change. */
    private static class Renamed implements WebResourceRequest {

        private final WebResourceRequest original;
        private final Uri url;

        Renamed(WebResourceRequest original, Uri url) {
            this.original = original;
            this.url = url;
        }

        @Override
        public Uri getUrl() {
            return url;
        }

        @Override
        public boolean isForMainFrame() {
            return original.isForMainFrame();
        }

        @Override
        public boolean isRedirect() {
            return original.isRedirect();
        }

        @Override
        public boolean hasGesture() {
            return original.hasGesture();
        }

        @Override
        public String getMethod() {
            return original.getMethod();
        }

        @Override
        public Map<String, String> getRequestHeaders() {
            return original.getRequestHeaders();
        }
    }
}
