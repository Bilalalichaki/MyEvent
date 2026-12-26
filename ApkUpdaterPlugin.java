package com.bilal.myevent;

import android.app.Activity;
import android.accounts.Account;
import android.content.ContentValues;
import android.content.Intent;
import android.content.IntentSender;
import android.os.Environment;
import android.provider.MediaStore;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;
import android.net.Uri;
import android.content.Context;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "ApkUpdater", requestCodes = {9301, 9302})
public class ApkUpdaterPlugin extends Plugin {

    private String pendingBackupContent = null;
    private PluginCall pendingGoogleCall = null;

    private File apkFile() {
        return new File(getContext().getCacheDir(), "MyEvent-update.apk");
    }

    @PluginMethod
    public void saveBackupPicker(final PluginCall call) {
        final String filename = call.getString("filename", "MyEvent-Backup.json");
        final String content = call.getString("content");
        if (content == null || content.isEmpty()) {
            call.reject("Backup data khali hai");
            return;
        }
        pendingBackupContent = content;
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, filename);
            startActivityForResult(call, intent, "onSaveBackupResult");
        } catch (Exception e) {
            pendingBackupContent = null;
            call.reject("File picker nahi khula: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void onSaveBackupResult(PluginCall call, ActivityResult result) {
        String content = pendingBackupContent;
        pendingBackupContent = null;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject r = new JSObject();
            r.put("cancelled", true);
            call.resolve(r);
            return;
        }
        Uri uri = result.getData().getData();
        try {
            if (content == null) {
                call.reject("Backup data nahi mila");
                return;
            }
            OutputStream os = getContext().getContentResolver().openOutputStream(uri);
            if (os == null) {
                call.reject("File write nahi ho saki");
                return;
            }
            os.write(content.getBytes(StandardCharsets.UTF_8));
            os.flush();
            os.close();
            JSObject r = new JSObject();
            r.put("saved", true);
            r.put("uri", uri.toString());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Save nahi hua: " + e.getMessage());
        }
    }

    /* ===== Google Drive: account chunna + token (Google Play Services) ===== */
    private PluginCall pendingDriveCall = null;

    private void driveDone(PluginCall call, AuthorizationResult res, String fallbackEmail) {
        JSObject r = new JSObject();
        String email = fallbackEmail == null ? "" : fallbackEmail;
        try {
            GoogleSignInAccount acc = res.toGoogleSignInAccount();
            if (acc != null && acc.getEmail() != null) email = acc.getEmail();
        } catch (Exception ignored) { }
        r.put("token", res.getAccessToken());
        r.put("email", email);
        call.resolve(r);
    }

    @PluginMethod
    public void driveAuth(final PluginCall call) {
        final boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        final String email = call.getString("email", "");
        try {
            AuthorizationRequest.Builder b = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.appdata")));
            if (email != null && !email.isEmpty() && !interactive) b.setAccount(new Account(email, "com.google"));
            Identity.getAuthorizationClient(getActivity()).authorize(b.build())
                .addOnSuccessListener(res -> {
                    if (res.hasResolution()) {
                        if (!interactive) {
                            JSObject r = new JSObject();
                            r.put("needsUi", true);
                            call.resolve(r);
                            return;
                        }
                        try {
                            pendingDriveCall = call;
                            getActivity().startIntentSenderForResult(res.getPendingIntent().getIntentSender(), 9301, null, 0, 0, 0);
                        } catch (IntentSender.SendIntentException e) {
                            pendingDriveCall = null;
                            call.reject("Google screen nahi khuli: " + e.getMessage());
                        }
                    } else {
                        driveDone(call, res, email);
                    }
                })
                .addOnFailureListener(e -> call.reject("Google Drive: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Google Drive: " + e.getMessage());
        }
    }

    @PluginMethod
    public void googleSignIn(final PluginCall call) {
        try {
            String cid = call.getString("webClientId", "");
            if (cid == null || cid.isEmpty()) {
                int rid = getContext().getResources().getIdentifier("default_web_client_id", "string", getContext().getPackageName());
                if (rid != 0) cid = getContext().getString(rid);
            }
            if (cid == null || cid.isEmpty()) {
                call.reject("Google Web Client ID set nahi hai");
                return;
            }
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(cid).requestEmail().build();
            final GoogleSignInClient client = GoogleSignIn.getClient(getActivity(), gso);
            client.signOut().addOnCompleteListener(t -> {
                try {
                    pendingGoogleCall = call;
                    getActivity().startActivityForResult(client.getSignInIntent(), 9302);
                } catch (Exception e) {
                    pendingGoogleCall = null;
                    call.reject("Google screen nahi khuli: " + e.getMessage());
                }
            });
        } catch (Exception e) {
            call.reject("Google login: " + e.getMessage());
        }
    }

    @Override
    protected void handleOnActivityResult(int requestCode, int resultCode, Intent data) {
        super.handleOnActivityResult(requestCode, resultCode, data);
        if (requestCode == 9302) {
            PluginCall gc = pendingGoogleCall;
            pendingGoogleCall = null;
            if (gc == null) return;
            try {
                Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
                GoogleSignInAccount a = task.getResult(ApiException.class);
                JSObject r = new JSObject();
                r.put("idToken", a.getIdToken());
                r.put("email", a.getEmail());
                r.put("name", a.getDisplayName());
                gc.resolve(r);
            } catch (ApiException e) {
                if (e.getStatusCode() == 12501 || e.getStatusCode() == 12502) {
                    JSObject r = new JSObject();
                    r.put("cancelled", true);
                    gc.resolve(r);
                } else {
                    gc.reject("Google login nahi hua (code " + e.getStatusCode() + ")");
                }
            } catch (Exception e) {
                gc.reject("Google login: " + e.getMessage());
            }
            return;
        }
        if (requestCode != 9301) return;
        PluginCall call = pendingDriveCall;
        pendingDriveCall = null;
        if (call == null) return;
        if (resultCode != Activity.RESULT_OK || data == null) {
            JSObject r = new JSObject();
            r.put("cancelled", true);
            call.resolve(r);
            return;
        }
        try {
            AuthorizationResult res = Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(data);
            driveDone(call, res, "");
        } catch (Exception e) {
            call.reject("Google Drive: " + e.getMessage());
        }
    }

    private static boolean isAllowedApkUrl(URL u) {
        if (u == null || !"https".equalsIgnoreCase(u.getProtocol())) return false;
        String host = u.getHost();
        if (host == null) return false;
        host = host.toLowerCase();
        return host.equals("github.com")
            || host.endsWith(".github.com")
            || host.equals("githubusercontent.com")
            || host.endsWith(".githubusercontent.com");
    }

    @PluginMethod
    public void shareBackup(final PluginCall call) {
        final String rawName = call.getString("filename", "MyEvent-Backup.json");
        final String filename = new File(rawName == null ? "MyEvent-Backup.json" : rawName).getName();
        final String content = call.getString("content");
        final String mime = call.getString("mime", "application/json");
        final String title = call.getString("title", "Google Drive ya Files mein save karein");
        if (content == null || content.isEmpty()) {
            call.reject("Data khali hai");
            return;
        }
        try {
            File f = new File(getContext().getCacheDir(), filename.isEmpty() ? "MyEvent-Backup.json" : filename);
            FileOutputStream out = new FileOutputStream(f);
            out.write(content.getBytes(StandardCharsets.UTF_8));
            out.flush();
            out.close();

            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime != null && !mime.isEmpty() ? mime : "application/json");
            send.putExtra(Intent.EXTRA_STREAM, u);
            send.putExtra(Intent.EXTRA_SUBJECT, filename);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(send, title != null && !title.isEmpty() ? title : "Share File");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject r = new JSObject();
            r.put("shared", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Share nahi hua: " + e.getMessage());
        }
    }

    @PluginMethod
    public void saveDownload(final PluginCall call) {
        final String rawName = call.getString("filename", "MyEvent-File.txt");
        final String filename = new File(rawName == null ? "MyEvent-File.txt" : rawName).getName();
        final String content = call.getString("content");
        final String mime = call.getString("mime", "text/plain");
        if (content == null) {
            call.reject("File data khali hai");
            return;
        }
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime != null && !mime.isEmpty() ? mime : "text/plain");
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                cv.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri == null) throw new Exception("MediaStore URI null");
                OutputStream os = getContext().getContentResolver().openOutputStream(uri);
                if (os == null) throw new Exception("Download stream open nahi hui");
                os.write(bytes);
                os.flush();
                os.close();
                cv.clear();
                cv.put(MediaStore.Downloads.IS_PENDING, 0);
                getContext().getContentResolver().update(uri, cv, null, null);
                JSObject r = new JSObject();
                r.put("saved", true);
                r.put("path", "Downloads/" + filename);
                call.resolve(r);
                return;
            }
            File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) dir = getContext().getCacheDir();
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, filename);
            FileOutputStream fos = new FileOutputStream(f);
            fos.write(bytes);
            fos.flush();
            fos.close();
            JSObject r = new JSObject();
            r.put("saved", true);
            r.put("path", f.getAbsolutePath());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Save nahi hui: " + e.getMessage());
        }
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String link = call.getString("url");
        if (link == null) {
            call.reject("Link nahi mila");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    URL cur = new URL(link);
                    HttpURLConnection c = null;
                    int code = 0;
                    for (int hop = 0; hop < 6; hop++) {
                        if (!isAllowedApkUrl(cur)) {
                            call.reject("Sirf mehfooz GitHub HTTPS link allowed hai");
                            return;
                        }
                        c = (HttpURLConnection) cur.openConnection();
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(30000);
                        code = c.getResponseCode();
                        if (code >= 300 && code < 400) {
                            String loc = c.getHeaderField("Location");
                            c.disconnect();
                            if (loc == null || loc.isEmpty()) break;
                            cur = new URL(cur, loc);
                            continue;
                        }
                        break;
                    }
                    if (c == null || code != 200) {
                        if (c != null) c.disconnect();
                        call.reject("Download nahi hua (code " + code + ")");
                        return;
                    }
                    long total = c.getContentLength();
                    File f = apkFile();
                    InputStream in = c.getInputStream();
                    FileOutputStream out = new FileOutputStream(f);
                    byte[] buf = new byte[32768];
                    long done = 0;
                    long last = 0;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        done += n;
                        long now = System.currentTimeMillis();
                        if (now - last > 150) {
                            last = now;
                            JSObject p = new JSObject();
                            p.put("done", done);
                            p.put("total", total);
                            notifyListeners("progress", p);
                        }
                    }
                    out.close();
                    in.close();
                    JSObject p = new JSObject();
                    p.put("done", done);
                    p.put("total", total);
                    notifyListeners("progress", p);
                    JSObject r = new JSObject();
                    r.put("size", done);
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject("Download nahi hua: " + e.getMessage());
                }
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(s);
                JSObject r = new JSObject();
                r.put("needsPermission", true);
                call.resolve(r);
                return;
            }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apkFile());
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Install nahi hua: " + e.getMessage());
        }
    }

    @PluginMethod
    public void biometricStatus(PluginCall call) {
        JSObject r = new JSObject();
        try {
            int auth = BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK;
            int code = BiometricManager.from(getContext()).canAuthenticate(auth);
            r.put("available", code == BiometricManager.BIOMETRIC_SUCCESS);
            r.put("code", code);
        } catch (Throwable t) {
            r.put("available", false);
            r.put("code", -1);
        }
        call.resolve(r);
    }

    @PluginMethod
    public void biometricPrompt(final PluginCall call) {
        final String title = call.getString("title", "Unlock MyEvent");
        final String subtitle = call.getString("subtitle", "Verify fingerprint or face to continue");
        final String negative = call.getString("negative", "Use 4-Digit PIN");
        Activity act = getActivity();
        if (!(act instanceof FragmentActivity)) {
            JSObject r = new JSObject();
            r.put("ok", false);
            r.put("error", "Biometric unavailable");
            call.resolve(r);
            return;
        }
        final FragmentActivity fa = (FragmentActivity) act;
        fa.runOnUiThread(() -> {
            try {
                BiometricPrompt prompt = new BiometricPrompt(
                    fa,
                    ContextCompat.getMainExecutor(getContext()),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            JSObject r = new JSObject();
                            r.put("ok", true);
                            call.resolve(r);
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            JSObject r = new JSObject();
                            r.put("ok", false);
                            r.put("code", errorCode);
                            r.put("error", errString != null ? errString.toString() : "Cancelled");
                            call.resolve(r);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            /* Keep prompt open so user can retry finger */
                        }
                    }
                );
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setNegativeButtonText(negative)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK)
                    .build();
                prompt.authenticate(info);
            } catch (Throwable t) {
                JSObject r = new JSObject();
                r.put("ok", false);
                r.put("error", t.getMessage());
                call.resolve(r);
            }
        });
    }

    @PluginMethod
    public void isIgnoringBattery(PluginCall call) {
        boolean ok = true;
        if (Build.VERSION.SDK_INT >= 23) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            ok = pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        }
        JSObject r = new JSObject();
        r.put("ignoring", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void requestIgnoreBattery(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent s = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(s);
                call.resolve();
            } catch (Exception e2) {
                call.reject("Battery setting nahi khuli: " + e2.getMessage());
            }
        }
    }
}
