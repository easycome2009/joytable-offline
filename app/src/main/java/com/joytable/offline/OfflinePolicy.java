package com.joytable.offline;

import android.content.Context;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** Extract only the six packaged actor files. No downloads or external storage. */
final class OfflinePolicy {
    private static native boolean loadActors(String dir);
    private static native int selectMove(String packet);
    private static volatile boolean ready;
    private static Thread worker;
    private static boolean verified;

    static synchronized void prepare(Context context) {
        if (worker != null) return;
        final String apk = context.getApplicationInfo().sourceDir;
        final File cache = new File(context.getCodeCacheDir(), "joy-actors");
        worker = new Thread(() -> init(apk, cache), "JoyPolicyLoader");
        worker.start();
    }

    static synchronized boolean init(String apk, File cache) {
        if (ready) return true;
        try {
            System.loadLibrary("joypolicy");
            if (!cache.isDirectory() && !cache.mkdirs()) throw new IOException("No private cache");
            try (ZipFile source = new ZipFile(apk)) {
                byte[] buf = new byte[65536];
                for (int i = 0; i < 3; i++) {
                    for (String suffix : new String[]{"_ts.pt", "_manifest.json"}) {
                        String name = "actor" + i + suffix;
                        ZipEntry entry = source.getEntry("assets/actors/" + name);
                        if (entry == null) throw new IOException(name);
                        File dest = new File(cache, name);
                        try (InputStream in = source.getInputStream(entry);
                             FileOutputStream out = new FileOutputStream(dest)) {
                            int n;
                            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                        }
                    }
                }
            }
            ready = loadActors(cache.getAbsolutePath());
            Log.i("JoyPolicy", "Three offline actors ready: " + ready);
        } catch (IOException | LinkageError | RuntimeException error) {
            Log.e("JoyPolicy", "Using local rules", error);
        }
        return ready;
    }

    static int decide(String packet) {
        if (!ready || packet == null || packet.length() > 65536) return -1;
        int result = selectMove(packet);
        if (result >= 0 && !verified) {
            Log.i("JoyPolicy", "First offline decision completed");
            verified = true;
        }
        return result;
    }
}
