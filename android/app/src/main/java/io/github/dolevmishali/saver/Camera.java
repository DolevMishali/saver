package io.github.dolevmishali.saver;

import ai.onnxruntime.OrtException;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One photo at a time: from the phone's camera app or the gallery, looked at on this phone (Sight), and forgotten.
 * It is never sent and never saved: the camera's file is deleted as soon as it is read, and the pixels when the screen is done.
 */
final class Camera {
    interface Answer {
        void to(int id, Object value);
    }

    static final int SHOT = 11, PICK = 12;
    private static final int LARGEST = 2200, PREVIEW = 1000;
    private final Activity host;
    private final Answer answer;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private int ask;
    private volatile Bitmap photo;
    private volatile Sight sight; // made and closed on the worker only

    Camera(Activity host, Answer answer) {
        this.host = host;
        this.answer = answer;
    }

    /** Opens the camera or the gallery. No permission is needed: the person takes or picks the picture in the phone's own app. */
    void ask(int id, boolean camera) {
        if (ask != 0) say(ask, "cancel");
        ask = id;
        try {
            if (camera) {
                File f = ShotFile.file(host);
                f.delete();
                f.createNewFile();
                Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, ShotFile.uri(host)).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(null, ShotFile.uri(host))); // the permission travels with it
                host.startActivityForResult(i, SHOT);
            } else {
                Intent i = Build.VERSION.SDK_INT >= 33 ? new Intent(MediaStore.ACTION_PICK_IMAGES) : new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
                host.startActivityForResult(i.setType("image/*"), PICK);
            }
        } catch (ActivityNotFoundException | IOException | SecurityException e) {
            ask = 0;
            say(id, "none");
        }
    }

    /** True when the result was ours. A result that comes after Android closed the app in the meantime waits for the screen to ask (id 0). */
    boolean result(int code, int result, Intent data) {
        if (code != SHOT && code != PICK) return false;
        int id = ask;
        ask = 0;
        Uri uri = code == PICK && data != null ? data.getData() : null;
        File shot = ShotFile.file(host);
        if (result != Activity.RESULT_OK || (code == PICK ? uri == null : shot.length() == 0)) {
            shot.delete();
            if (id != 0) say(id, "cancel");
            return true;
        }
        work.execute(() -> {
            JSONObject r = new JSONObject();
            try {
                try {
                    photo = load(uri, shot);
                    r.put("preview", picture(photo));
                } catch (IOException | RuntimeException | OutOfMemoryError e) {
                    r.put("error", "read").put("name", e.getClass().getSimpleName());
                } finally {
                    shot.delete();
                }
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
            if (id != 0) host.runOnUiThread(() -> answer.to(id, r));
        });
        return true;
    }

    /** A photo that is waiting because Android closed the app while the camera was open, or null. */
    void waiting(int id) {
        work.execute(() -> {
            Bitmap b = photo;
            JSONObject r = new JSONObject();
            try {
                if (b != null) r.put("preview", picture(b));
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
            host.runOnUiThread(() -> answer.to(id, b == null ? "null" : r));
        });
    }

    /** Finds and reads the products in the current photo. */
    void look(int id) {
        work.execute(() -> {
            Bitmap b = photo;
            String said;
            try {
                if (b == null) throw new IOException("no photo");
                if (sight == null) sight = new Sight(this::asset, Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
                int[] px = new int[b.getWidth() * b.getHeight()];
                b.getPixels(px, 0, b.getWidth(), 0, 0, b.getWidth(), b.getHeight());
                said = sight.look(new Sight.Photo(b.getWidth(), b.getHeight(), px));
            } catch (OrtException | IOException | RuntimeException | OutOfMemoryError | UnsatisfiedLinkError e) {
                android.util.Log.w("Saver", "photo", e);
                said = "{\"error\":\"look\",\"name\":\"" + e.getClass().getSimpleName() + "\"}"; // for the fault log: what kind, never what was in the photo
            }
            String json = said;
            host.runOnUiThread(() -> answer.to(id, json));
        });
    }

    /** Forgets the photo, and the models with it: they are only needed while the screen is open. */
    void drop() {
        photo = null;
        Sight busy = sight;
        if (busy != null) busy.stop = true; // a recognition that nobody waits for ends at its next step
        ShotFile.file(host).delete();
        work.execute(() -> {
            if (sight != null) sight.close();
            sight = null;
        });
    }

    void destroy() {
        drop();
        work.shutdown();
    }

    private void say(int id, String error) {
        answer.to(id, "{\"error\":\"" + error + "\"}");
    }

    private byte[] asset(String name) throws IOException {
        try (InputStream in = host.getAssets().open("sight/" + name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20);
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    private InputStream open(Uri uri, File shot) throws IOException {
        InputStream in = uri == null ? new FileInputStream(shot) : host.getContentResolver().openInputStream(uri);
        if (in == null) throw new IOException("empty");
        return in;
    }

    private Bitmap load(Uri uri, File shot) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = open(uri, shot)) {
            BitmapFactory.decodeStream(in, null, o);
        }
        int big = Math.max(o.outWidth, o.outHeight);
        if (big <= 0) throw new IOException("not a picture");
        o.inJustDecodeBounds = false;
        o.inSampleSize = Integer.highestOneBit(Math.max(1, big / LARGEST));
        Bitmap b;
        try (InputStream in = open(uri, shot)) {
            b = BitmapFactory.decodeStream(in, null, o);
        }
        if (b == null) throw new IOException("not a picture");
        int turn = 0;
        try (InputStream in = open(uri, shot)) {
            int v = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            turn = v == 6 || v == 5 ? 90 : v == 3 || v == 4 ? 180 : v == 8 || v == 7 ? 270 : 0;
        } catch (IOException ignored) {
            // a PNG or a screenshot has none
        }
        float k = Math.min(1f, (float) LARGEST / Math.max(b.getWidth(), b.getHeight()));
        if (k == 1f && turn == 0) return b;
        Matrix m = new Matrix();
        m.postScale(k, k);
        m.postRotate(turn);
        return Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
    }

    private static String picture(Bitmap b) {
        float k = Math.min(1f, (float) PREVIEW / Math.max(b.getWidth(), b.getHeight()));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true).compress(Bitmap.CompressFormat.JPEG, 80, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }
}
