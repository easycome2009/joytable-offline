package com.joytable.offline;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;

public class MainActivity extends Activity {
    private WebView web;
    private AppAudio audio;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if(getPreferences(0).getBoolean("portrait",false))
            setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
        audio = AppAudio.get(this);
        getWindow().getDecorView().setSystemUiVisibility(5894 | 512 | 1024);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void rotateTable() {
                runOnUiThread(() -> {
                    boolean portrait=getResources().getConfiguration().orientation!=android.content.res.Configuration.ORIENTATION_PORTRAIT;
                    getPreferences(0).edit().putBoolean("portrait",portrait).apply();
                    setRequestedOrientation(portrait?android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT:
                            android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                });
            }
            @JavascriptInterface public String scores() {
                return ScoreBook.read(getApplicationContext());
            }
            @JavascriptInterface public String recordRound(String id, String game, int delta,
                                                           int level, String detail) {
                if (!"cards".equals(game) && !"mahjong".equals(game)) return "";
                return ScoreBook.record(getApplicationContext(), id, game, delta, level, detail);
            }
            @JavascriptInterface public void openChess() {
                runOnUiThread(() -> startActivity(new Intent(MainActivity.this, com.songjian.xiangqi.MainActivity.class)));
            }
            @JavascriptInterface public boolean isMusicEnabled() { return audio.musicEnabled(); }
            @JavascriptInterface public boolean isEffectsEnabled() { return audio.effectsEnabled(); }
            @JavascriptInterface public void setMusicEnabled(boolean value) { runOnUiThread(() -> audio.setMusicEnabled(value)); }
            @JavascriptInterface public void setEffectsEnabled(boolean value) { runOnUiThread(() -> audio.setEffectsEnabled(value)); }
            @JavascriptInterface public void scene(String value) {
                if ("cards".equals(value)) OfflinePolicy.prepare(getApplicationContext());
                runOnUiThread(() -> audio.scene(value));
            }
            @JavascriptInterface public int policyMove(String packet) {
                return OfflinePolicy.decide(packet);
            }
            @JavascriptInterface public void say(int player, String cue) { runOnUiThread(() -> audio.say(player,cue)); }
            @JavascriptInterface public boolean isVoiceEnabled() { return audio.voiceEnabled(); }
            @JavascriptInterface public void setVoiceEnabled(boolean value) { runOnUiThread(() -> audio.setVoiceEnabled(value)); }
            @JavascriptInterface public void sound(String name) { runOnUiThread(() -> audio.play(name)); }
        }, "NativeGame");
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                    .setPositiveButton("确定", (dialog, which) -> result.confirm())
                    .setNegativeButton("取消", (dialog, which) -> result.cancel())
                    .setOnCancelListener(dialog -> result.cancel()).show();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }
    @Override protected void onResume() { super.onResume(); if (audio != null) audio.resume(); if (web != null) web.evaluateJavascript("window.pausePrompts && window.pausePrompts(false);window.refreshAudioSettings && window.refreshAudioSettings();window.refreshScores && window.refreshScores()", null); }
    @Override protected void onPause() { if(web!=null)web.evaluateJavascript("window.pausePrompts && window.pausePrompts(true)",null); if (audio != null) audio.pause(); super.onPause(); }
    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.tableBack && window.tableBack()", null);
        else super.onBackPressed();
    }
}
