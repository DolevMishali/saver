package io.github.dolevmishali.saver;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/**
 * Lends the phone's camera app one empty file to write the photo into. Nothing else is reachable through it, and only the
 * camera app that was opened gets permission. The file is in the cache and is deleted right after it is read.
 */
public class ShotFile extends ContentProvider {
    static File file(Context c) {
        return new File(c.getCacheDir(), "shot.jpg");
    }

    static Uri uri(Context c) {
        return Uri.parse("content://" + c.getPackageName() + ".shot/shot.jpg");
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!uri.equals(uri(getContext()))) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.parseMode(mode));
    }

    @Override
    public String getType(Uri uri) {
        return "image/jpeg";
    }

    @Override
    public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
        MatrixCursor c = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        if (uri.equals(uri(getContext()))) c.addRow(new Object[] {"shot.jpg", file(getContext()).length()});
        return c;
    }

    @Override
    public Uri insert(Uri uri, ContentValues v) {
        return null;
    }

    @Override
    public int delete(Uri uri, String where, String[] args) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues v, String where, String[] args) {
        return 0;
    }
}
