package app.budgetbase;
// =============================================================================
// StaticExportClient.java — ogni indirizzo interno riceve la SUA pagina.
// =============================================================================
// Il gemello di StaticExportRouter.swift. Il server locale di Capacitor
// risponde a ogni percorso senza estensione con la `index.html` della RADICE
// (html5mode): a un caricamento pieno di `/vendors/` — un ricaricamento, o
// Next che rinuncia a una navigazione e ricarica — arrivava l'HTML della
// dashboard, e Next la idratava sotto l'indirizzo dei Fornitori. Si vedeva la
// dashboard e non si usciva più.
//
// Qui `/vendors/` diventa `/vendors/index.html` prima di arrivare al server,
// che la serve come un file .html qualunque, iniettandoci il ponte nativo come
// alla radice. L'indirizzo nella pagina resta `/vendors/`. Un percorso che
// nell'export non esiste va alla radice, come prima.
// =============================================================================

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class StaticExportClient extends BridgeWebViewClient {
    private final Bridge bridge;
    /** Percorso → esiste la sua index.html negli asset. Gli asset non cambiano. */
    private final Map<String, Boolean> pages = new ConcurrentHashMap<>();

    public StaticExportClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        String last = url.getLastPathSegment();
        if (bridge.getHost().equalsIgnoreCase(url.getHost())
                && path != null && last != null && !last.contains(".")
                && !path.contains("..")) {
            String page = (path.endsWith("/") ? path : path + "/") + "index.html";
            if (exists(page)) {
                Uri mapped = url.buildUpon().path(page).build();
                return super.shouldInterceptRequest(view, new Mapped(request, mapped));
            }
        }
        return super.shouldInterceptRequest(view, request);
    }

    private boolean exists(String page) {
        Boolean known = pages.get(page);
        if (known != null) return known;
        boolean found;
        try (InputStream in = bridge.getContext().getAssets().open("public" + page)) {
            found = true;
        } catch (IOException e) {
            found = false;
        }
        pages.put(page, found);
        return found;
    }

    /** La stessa richiesta, con un altro indirizzo. */
    private static final class Mapped implements WebResourceRequest {
        private final WebResourceRequest original;
        private final Uri url;

        Mapped(WebResourceRequest original, Uri url) {
            this.original = original;
            this.url = url;
        }

        @Override public Uri getUrl() { return url; }
        @Override public boolean isForMainFrame() { return original.isForMainFrame(); }
        @Override public boolean isRedirect() { return original.isRedirect(); }
        @Override public boolean hasGesture() { return original.hasGesture(); }
        @Override public String getMethod() { return original.getMethod(); }
        @Override public Map<String, String> getRequestHeaders() { return original.getRequestHeaders(); }
    }
}
