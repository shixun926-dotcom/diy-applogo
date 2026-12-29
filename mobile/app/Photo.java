package studio.photo;

import android.content.Context;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.util.AtomicFile;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Photo {
    static final int ICON_SIZE = 192;
    private static final int MAX_SOURCE_SIDE = 1600;

    String file, target="", label="";
    float zoom=1, dx, dy;
    int rotation, radius=24, background=Color.TRANSPARENT;

    Photo(String name) { file=name; }
    Photo(JSONObject o) {
        file=o.optString("source");
        target=o.optString("target");
        label=o.optString("label");
        zoom=(float)o.optDouble("zoom",1);
        dx=(float)o.optDouble("x",0);
        dy=(float)o.optDouble("y",0);
        rotation=o.optInt("rotation");
        radius=o.optInt("radius",24);
        background=o.optInt("background");
    }
    JSONObject json() {
        try {
            return new JSONObject().put("source",file).put("target",target).put("label",label)
                .put("zoom",zoom).put("x",dx).put("y",dy).put("rotation",rotation)
                .put("radius",radius).put("background",background);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    void reset() {
        zoom=1; dx=dy=0; rotation=0; radius=24; background=Color.TRANSPARENT;
    }
    String name(int index) { return label.isEmpty() ? "照片 " + (index+1) : label; }
    File path(Context context) { return new File(context.getFilesDir(),file); }

    private static Bitmap decodeFallback(File rawFile) throws IOException {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(rawFile.getPath(), bounds);
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw new IOException("无法解析该图片格式，请换一张图片");
        int sample = 1;
        int longest = Math.max(bounds.outWidth, bounds.outHeight);
        while (longest / sample > MAX_SOURCE_SIDE * 2) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        opts.inPreferredColorSpace = ColorSpace.get(ColorSpace.Named.SRGB);
        Bitmap decoded = BitmapFactory.decodeFile(rawFile.getPath(), opts);
        if (decoded == null || decoded.getWidth() <= 0 || decoded.getHeight() <= 0)
            throw new IOException("图片解码失败，请重新选图");
        try {
            int orient = new ExifInterface(rawFile).getAttributeInt(
                ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            Matrix m = new Matrix();
            if (orient == ExifInterface.ORIENTATION_ROTATE_90) m.postRotate(90);
            else if (orient == ExifInterface.ORIENTATION_ROTATE_180) m.postRotate(180);
            else if (orient == ExifInterface.ORIENTATION_ROTATE_270) m.postRotate(270);
            else if (orient == ExifInterface.ORIENTATION_FLIP_HORIZONTAL) m.preScale(-1, 1);
            else if (orient == ExifInterface.ORIENTATION_FLIP_VERTICAL) m.preScale(1, -1);
            else if (orient == ExifInterface.ORIENTATION_TRANSPOSE) { m.preScale(-1, 1); m.postRotate(270); }
            else if (orient == ExifInterface.ORIENTATION_TRANSVERSE) { m.preScale(-1, 1); m.postRotate(90); }
            if (!m.isIdentity()) {
                Bitmap rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.getWidth(), decoded.getHeight(), m, true);
                if (rotated != decoded) decoded.recycle();
                decoded = rotated;
            }
        } catch (IOException ignored) { /* non-EXIF image such as PNG/WebP */ }
        int curLongest = Math.max(decoded.getWidth(), decoded.getHeight());
        if (curLongest > MAX_SOURCE_SIDE) {
            float factor = (float) MAX_SOURCE_SIDE / curLongest;
            int tw = Math.max(1, Math.round(decoded.getWidth() * factor));
            int th = Math.max(1, Math.round(decoded.getHeight() * factor));
            Bitmap scaled = Bitmap.createScaledBitmap(decoded, tw, th, true);
            if (scaled != decoded) decoded.recycle();
            decoded = scaled;
        }
        return decoded;
    }

    private static Bitmap normalizeArgb(Bitmap raw) throws IOException {
        if (raw == null || raw.getWidth() <= 0 || raw.getHeight() <= 0)
            throw new IOException("图片解码失败，请重新选图");
        Bitmap clean = Bitmap.createBitmap(raw.getWidth(), raw.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(clean);
        canvas.drawBitmap(raw, 0, 0, new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG));
        raw.recycle();
        return clean;
    }

    static Photo importImage(Context context, Uri uri) throws IOException {
        if (!"content".equals(uri.getScheme())) throw new IOException("请选择相册中的图片");
        File rawCopy = File.createTempFile("import-", ".img", context.getCacheDir());
        try {
            long copied = 0;
            try (InputStream in = context.getContentResolver().openInputStream(uri);
                 OutputStream out = new BufferedOutputStream(new FileOutputStream(rawCopy))) {
                if (in == null) throw new IOException("无法读取所选图片");
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                    copied += n;
                }
            }
            if (copied == 0) throw new IOException("所选图片为空，请重新选择");

            Bitmap decoded;
            try {
                ImageDecoder.Source src = ImageDecoder.createSource(rawCopy);
                decoded = ImageDecoder.decodeBitmap(src, (decoder, info, from) -> {
                    int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                    int longest = Math.max(1, Math.max(w, h));
                    if (longest > MAX_SOURCE_SIDE) {
                        float factor = (float) MAX_SOURCE_SIDE / longest;
                        decoder.setTargetSize(Math.max(1, Math.round(w * factor)),
                            Math.max(1, Math.round(h * factor)));
                    }
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    decoder.setMemorySizePolicy(ImageDecoder.MEMORY_POLICY_DEFAULT);
                    decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
                    decoder.setOnPartialImageListener(e -> false);
                });
            } catch (IOException | RuntimeException primaryErr) {
                decoded = decodeFallback(rawCopy);
            }

            Bitmap image = normalizeArgb(decoded);
            Photo p = new Photo("photo-" + UUID.randomUUID() + ".png");
            File target = p.path(context);
            File stage = new File(context.getFilesDir(), p.file + ".tmp");
            try {
                try (FileOutputStream fos = new FileOutputStream(stage);
                     BufferedOutputStream out = new BufferedOutputStream(fos)) {
                    if (!image.compress(Bitmap.CompressFormat.PNG, 100, out)) throw new IOException("保存图片失败");
                    out.flush();
                    fos.getFD().sync();
                } finally {
                    image.recycle();
                }
                BitmapFactory.Options verify = new BitmapFactory.Options();
                verify.inJustDecodeBounds = true;
                BitmapFactory.decodeFile(stage.getPath(), verify);
                if (verify.outWidth <= 0 || verify.outHeight <= 0) throw new IOException("保存图片校验失败");
                if (!stage.renameTo(target)) throw new IOException("保存图片失败");
            } catch (IOException err) {
                stage.delete();
                throw err;
            }
            return p;
        } finally {
            rawCopy.delete();
        }
    }

    Bitmap read(Context context, int sample) throws IOException {
        BitmapFactory.Options options=new BitmapFactory.Options();
        options.inSampleSize=Math.max(1,sample);
        options.inPreferredConfig=Bitmap.Config.ARGB_8888;
        Bitmap image=BitmapFactory.decodeFile(path(context).getPath(),options);
        if (image==null) throw new IOException("找不到原图，请重新选图");
        return image;
    }

    private Bitmap readForSize(Context context, int size) throws IOException {
        if (size > 180) return read(context, 1);
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(path(context).getPath(), bounds);
        int sample = 1;
        int minSide = Math.min(bounds.outWidth, bounds.outHeight);
        while (minSide / (sample * 2) >= size) sample *= 2;
        return read(context, sample);
    }

    void draw(Canvas canvas, Bitmap bitmap, float size) {
        if (bitmap==null || bitmap.getWidth()<=0 || bitmap.getHeight()<=0 || size<=0) return;
        float r=size*radius/100f;
        Path mask=new Path();
        mask.addRoundRect(0,0,size,size,r,r,Path.Direction.CW);
        int save=canvas.save();
        canvas.clipPath(mask);
        canvas.drawColor(background);
        canvas.translate(size*(.5f+dx),size*(.5f+dy));
        canvas.rotate(rotation);
        float scale=size*zoom/Math.min(bitmap.getWidth(),bitmap.getHeight());
        canvas.scale(scale,scale);
        canvas.drawBitmap(bitmap,-bitmap.getWidth()*.5f,-bitmap.getHeight()*.5f,
            new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG|Paint.DITHER_FLAG));
        canvas.restoreToCount(save);
    }

    Bitmap render(Context context,int size) throws IOException {
        Bitmap source=readForSize(context,size);
        try {
            Bitmap result=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
            draw(new Canvas(result),source,size);
            return result;
        } finally { source.recycle(); }
    }

    byte[] png(Context context) throws IOException {
        Bitmap bitmap=render(context,ICON_SIZE);
        try {
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            if (!bitmap.compress(Bitmap.CompressFormat.PNG,100,out)) throw new IOException("图标编码失败");
            byte[] bytes=out.toByteArray();
            BitmapFactory.Options check=new BitmapFactory.Options();
            check.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(bytes,0,bytes.length,check);
            if (check.outWidth!=ICON_SIZE || check.outHeight!=ICON_SIZE) throw new IOException("图标编码校验失败");
            return bytes;
        } finally { bitmap.recycle(); }
    }

    private static AtomicFile album(Context c) { return new AtomicFile(new File(c.getFilesDir(),"photos.json")); }

    static ArrayList<Photo> load(Context c) throws Exception {
        AtomicFile file=album(c);
        ArrayList<Photo> photos=new ArrayList<>();
        if (file.getBaseFile().exists()) {
            JSONArray array=new JSONArray(new String(file.readFully(),StandardCharsets.UTF_8));
            for (int i=0;i<array.length();i++) photos.add(new Photo(array.getJSONObject(i)));
        }
        return photos;
    }

    static void save(Context c,List<Photo> photos) throws IOException {
        JSONArray array=new JSONArray();
        for (Photo p:photos) array.put(p.json());
        AtomicFile file=album(c);
        FileOutputStream out=file.startWrite();
        try {
            out.write(array.toString().getBytes(StandardCharsets.UTF_8));
            file.finishWrite(out);
        } catch (IOException e) {
            file.failWrite(out);
            throw e;
        }
    }
}
