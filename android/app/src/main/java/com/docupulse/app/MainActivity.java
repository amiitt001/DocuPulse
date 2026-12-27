package com.docupulse.app;

import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private final List<JSONObject> pendingFiles = new ArrayList<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new NativeBridge(), "DocuPulseNative");
        }
        handleIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        Uri uri = null;

        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
        } else if (Intent.ACTION_SEND.equals(action)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                uri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
            } else {
                @SuppressWarnings("deprecation")
                Uri legacyUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                uri = legacyUri;
            }
        }

        if (uri == null) return;
        final Uri targetUri = uri;
        final String fallbackMime = intent.getType();

        new Thread(() -> {
            try {
                ContentResolver resolver = getContentResolver();
                String mime = resolver.getType(targetUri);
                if (mime == null || mime.isEmpty()) {
                    mime = fallbackMime != null ? fallbackMime : "application/pdf";
                }
                String displayName = resolveDisplayName(resolver, targetUri, mime);
                String safeName = displayName.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_");

                File dir = new File(getCacheDir(), "incoming");
                if (!dir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                }
                File outFile = new File(dir, System.currentTimeMillis() + "_" + safeName);

                try (InputStream in = resolver.openInputStream(targetUri);
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    if (in == null) return;
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                    }
                }

                JSONObject entry = new JSONObject();
                entry.put("path", outFile.getAbsolutePath());
                entry.put("name", displayName);
                entry.put("mime", mime);

                synchronized (pendingFiles) {
                    pendingFiles.add(entry);
                }

                runOnUiThread(() -> {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView != null) {
                        webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('docupulse:incoming-file'));",
                            null
                        );
                    }
                });
            } catch (Exception ignored) {
                // Ignore unreadable URIs without crashing the activity.
            }
        }).start();
    }

    private String resolveDisplayName(ContentResolver resolver, Uri uri, String mime) {
        String name = null;
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = cursor.getString(idx);
            }
        } catch (Exception ignored) {
        }
        if (name == null || name.trim().isEmpty()) {
            String segment = uri.getLastPathSegment();
            name = segment != null && !segment.isEmpty() ? segment : "document";
        }
        if (!name.contains(".")) {
            if ("application/pdf".equalsIgnoreCase(mime)) name += ".pdf";
            else if ("image/png".equalsIgnoreCase(mime)) name += ".png";
            else if ("image/webp".equalsIgnoreCase(mime)) name += ".webp";
            else if ("image/jpeg".equalsIgnoreCase(mime)) name += ".jpg";
        }
        return name;
    }

    private final class NativeBridge {
        @JavascriptInterface
        public String consumePendingFiles() {
            JSONArray array = new JSONArray();
            synchronized (pendingFiles) {
                for (JSONObject item : pendingFiles) {
                    array.put(item);
                }
                pendingFiles.clear();
            }
            return array.toString();
        }
    }
}
