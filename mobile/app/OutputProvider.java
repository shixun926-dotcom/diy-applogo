package studio.photo;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;

/** Read-only grants for one specific rendered icon or user-confirmed album installer. */
public final class OutputProvider extends ContentProvider {
    static final String AUTHORITY="app.iconforge.studio.output";
    static final String APK="application/vnd.android.package-archive";

    static File create(Context c,String extension) throws IOException {
        File dir=new File(c.getCacheDir(),"out");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("缓存空间不可用");
        File[] entries=dir.listFiles();
        if (entries!=null) for (File f:entries) {
            if (System.currentTimeMillis()-f.lastModified()>86400000L) f.delete();
        }
        return new File(dir,UUID.randomUUID()+"."+extension);
    }
    static Uri uri(File f) { return new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(f.getName()).build(); }
    private File resolve(Uri uri) {
        String id=uri.getLastPathSegment();
        if (!AUTHORITY.equals(uri.getAuthority()) || uri.getPathSegments().size()!=1 ||
                id==null || !id.matches("[a-f0-9-]{36}\\.(png|apk)")) throw new IllegalArgumentException("文件不存在");
        return new File(new File(getContext().getCacheDir(),"out"),id);
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return resolve(uri).getName().endsWith(".apk") ? APK : "image/png"; }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("只读文件");
        return ParcelFileDescriptor.open(resolve(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri,String[] projection,String where,String[] args,String order) {
        File f=resolve(uri);
        String[] names=projection!=null ? projection : new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor result=new MatrixCursor(names,1);
        MatrixCursor.RowBuilder row=result.newRow();
        for (String name:names) {
            if (OpenableColumns.DISPLAY_NAME.equals(name)) row.add(APK.equals(getType(uri)) ? "文和相册.apk" : "Icon.png");
            else if (OpenableColumns.SIZE.equals(name)) row.add(f.length());
            else row.add(null);
        }
        return result;
    }
    @Override public int delete(Uri uri,String w,String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri,ContentValues v,String w,String[] a) { throw new UnsupportedOperationException(); }
    @Override public Uri insert(Uri uri,ContentValues v) { throw new UnsupportedOperationException(); }
}
