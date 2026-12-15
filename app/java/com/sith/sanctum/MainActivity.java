package com.sith.sanctum;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;
    private File root;

    @Override
    protected void onCreate(Bundle saved) {
        setTheme(android.R.style.Theme_Material_NoActionBar);
        super.onCreate(saved);
        Window w = getWindow();
        w.setStatusBarColor(Color.rgb(7, 2, 4));
        w.setNavigationBarColor(Color.rgb(7, 2, 4));
        root = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), "SITH SANCTUM");

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7, 2, 4));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        SithFast.window(this);
        SithFast.view(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                String sc = u.getScheme();
                if ("http".equals(sc) || "https".equals(sc) || "mailto".equals(sc)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                    return true;
                }
                return !"file".equals(sc);
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onNativeResume && window.onNativeResume()", null);
    }

    @Override
    protected void onPause() {
        if (web != null) web.evaluateJavascript("window.App && App.flush()", null);
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.onBack && window.onBack()) ? 'y' : 'n'", new android.webkit.ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (v == null || !v.contains("y")) moveTaskToBack(true); }
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        web.evaluateJavascript("window.onNativeResume && window.onNativeResume()", null);
    }

    private boolean access() {
        if (Build.VERSION.SDK_INT >= 30) return Environment.isExternalStorageManager();
        return checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    /** Resolves a path relative to the Sanctum root and refuses anything outside it. */
    private File resolve(String rel) throws IOException {
        File f = new File(root, rel == null ? "" : rel);
        String base = root.getCanonicalPath();
        String p = f.getCanonicalPath();
        if (!p.equals(base) && !p.startsWith(base + File.separator)) throw new IOException("outside sanctum");
        return f;
    }

    private static boolean deleteAll(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteAll(k);
        return f.delete();
    }

    private JSONArray list(File dir, String prefix) throws Exception {
        JSONArray arr = new JSONArray();
        File[] kids = dir.listFiles();
        if (kids == null) return arr;
        for (File k : kids) {
            JSONObject o = new JSONObject();
            String path = prefix.isEmpty() ? k.getName() : prefix + "/" + k.getName();
            o.put("name", k.getName());
            o.put("path", path);
            o.put("dir", k.isDirectory());
            if (k.isDirectory()) o.put("children", list(k, path));
            else { o.put("size", k.length()); o.put("mtime", k.lastModified()); }
            arr.put(o);
        }
        return arr;
    }

    class Bridge {
        @JavascriptInterface public String rootPath() { return "Documents/SITH SANCTUM"; }
        @JavascriptInterface public boolean hasAccess() {
            if (!access()) return false;
            if (!root.exists()) root.mkdirs();
            return root.isDirectory();
        }
        @JavascriptInterface public void requestAccess() {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (Build.VERSION.SDK_INT >= 30) {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getPackageName())));
                    } catch (Exception e) {
                        startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
                    }
                } else {
                    requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE, Manifest.permission.READ_EXTERNAL_STORAGE}, 7);
                }
            }});
        }
        @JavascriptInterface public String tree() {
            try { if (!root.exists()) root.mkdirs(); return list(root, "").toString(); } catch (Exception e) { return "[]"; }
        }
        @JavascriptInterface public String read(String rel) {
            try (InputStream in = new FileInputStream(resolve(rel))) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return new String(out.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) { return null; }
        }
        @JavascriptInterface public boolean write(String rel, String text) {
            try {
                File f = resolve(rel);
                File p = f.getParentFile();
                if (p != null && !p.exists()) p.mkdirs();
                File tmp = new File(p, "." + f.getName() + ".tmp");
                try (OutputStream out = new FileOutputStream(tmp)) { out.write(text.getBytes(StandardCharsets.UTF_8)); }
                if (f.exists() && !f.delete()) { tmp.delete(); return false; }
                return tmp.renameTo(f);
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean mkdir(String rel) {
            try { File f = resolve(rel); return f.isDirectory() || f.mkdirs(); } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean remove(String rel) {
            try { File f = resolve(rel); if (f.getCanonicalPath().equals(root.getCanonicalPath())) return false; return deleteAll(f); } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean rename(String from, String to) {
            try {
                File a = resolve(from), b = resolve(to);
                if (b.exists()) return false;
                File p = b.getParentFile(); if (p != null && !p.exists()) p.mkdirs();
                return a.renameTo(b);
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean exists(String rel) {
            try { return resolve(rel).exists(); } catch (Exception e) { return false; }
        }
    }
}
