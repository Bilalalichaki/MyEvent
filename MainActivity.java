package com.bilal.myevent;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;
import java.security.MessageDigest;

public class MainActivity extends BridgeActivity {
    /* Build ke waqt asli signing certificate ka SHA-256 yahan lag jata hai */
    private static final String CERT = "__CERT_SHA256__";

    /* Kisi ne APK badal kar apni key se dobara sign ki ho ya debuggable banaya ho to app band ho jati hai */
    private boolean tampered() {
        String want = CERT.replace(":", "").trim().toLowerCase();
        if (want.length() != 64) return false;
        try {
            if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return true;
            PackageManager pm = getPackageManager();
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo pi = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo si = pi.signingInfo;
                if (si == null) return true;
                sigs = si.getApkContentsSigners();
            } else {
                PackageInfo pi = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
                sigs = pi.signatures;
            }
            if (sigs == null || sigs.length == 0) return true;
            for (Signature s : sigs) {
                byte[] d = MessageDigest.getInstance("SHA-256").digest(s.toByteArray());
                StringBuilder sb = new StringBuilder();
                for (byte b : d) sb.append(String.format("%02x", b));
                if (sb.toString().equals(want)) return false;
            }
            return true;
        } catch (Throwable t) {
            return true;
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (tampered()) {
            finishAffinity();
            System.exit(0);
            return;
        }
        registerPlugin(ApkUpdaterPlugin.class);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        super.onCreate(savedInstanceState);
    }
}
