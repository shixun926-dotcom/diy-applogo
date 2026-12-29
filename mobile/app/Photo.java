package studio.photo;

import android.content.Context;
import android.graphics.*;
import android.net.Uri;
import android.util.AtomicFile;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Photo {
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

    static Photo importImage(Context context, Uri uri) throws IOException {
        if (!"content".equals(uri.getScheme())) throw new IOException("请选择相册中的图片");
        ImageDecoder.Source src = ImageDecoder.createSource(context.getContentResolver(),uri);
        Bitmap image = ImageDecoder.decodeBitmap(src,(decoder,info,from) -> {
            int w=info.getSize().getWidth(), h=info.getSize().getHeight();
            int longest=Math.max(1,Math.max(w,h));
            float factor=Math.min(1f,1600f/longest);
            decoder.setTargetSize(Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
            decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
        });
        Photo p = new Photo("photo-"+UUID.randomUUID()+".png");
        try (OutputStream out = new BufferedOutputStream(new FileOutputStream(p.path(context)))) {
            if (!image.compress(Bitmap.CompressFormat.PNG,100,out)) throw new IOException("保存图片失败");
        } finally { image.recycle(); }
        return p;
    }

    Bitmap read(Context context, int sample) throws IOException {
        BitmapFactory.Options options=new BitmapFactory.Options();
        options.inSampleSize=sample;
        Bitmap image=BitmapFactory.decodeFile(path(context).getPath(),options);
        if (image==null) throw new IOException("找不到原图，请重新选图");
        return image;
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
        Bitmap source=read(context,size<=180?4:1);
        try {
            Bitmap result=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
            draw(new Canvas(result),source,size);
            return result;
        } finally { source.recycle(); }
    }

    byte[] png(Context context) throws IOException {
        Bitmap bitmap=render(context,432);
        try {
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            if (!bitmap.compress(Bitmap.CompressFormat.PNG,100,out)) throw new IOException("图标编码失败");
            return out.toByteArray();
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
