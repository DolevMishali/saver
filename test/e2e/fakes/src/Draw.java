package io.github.dolevmishali.saver.fakes;

import android.app.Activity;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import java.io.IOException;
import java.io.OutputStream;

/** Draws a made-up pasta packet and puts it in the phone's gallery. No real photo is used. */
public class Draw extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Bitmap b = Bitmap.createBitmap(1200, 1600, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(Color.rgb(214, 205, 190));
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.rgb(24, 60, 140));
        c.drawRoundRect(200, 150, 1000, 1450, 40, 40, p);
        p.setColor(Color.WHITE);
        p.setTypeface(Typeface.DEFAULT_BOLD);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTextSize(230);
        c.drawText("פסטה", 600, 620, p);
        p.setTextSize(170);
        c.drawText("פנה", 600, 880, p);
        p.setTextSize(90);
        c.drawText("500 גרם", 600, 1250, p);
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, "saver-e2e.png");
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        try (OutputStream out = getContentResolver().openOutputStream(u)) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        startForegroundService(new android.content.Intent(this, Keep.class));
        getWindow().getDecorView().postDelayed(this::finish, 2000);
    }
}
