package studio.photo;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.*;
import android.widget.*;
import android.window.OnBackInvokedDispatcher;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import org.json.JSONObject;
import static studio.photo.Ui.*;

public final class Studio extends Activity {
    private static final int PICK=30, EXPORT=31;
    private static final ExecutorService WORK=Executors.newSingleThreadExecutor();
    Ui ui;
    private ArrayList<Photo> photos;
    private Photo draft;
    int original=-1;
    private Editor editor;
    private LinearLayout root,body,bar;
    private boolean returning,busy;
    private File ready;
    private int revision;
    private AlertDialog wait;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ui=new Ui(this);
        Intent launch=getIntent();
        String action=launch==null?null:launch.getAction();
        returning=getCallingActivity()!=null && action!=null &&
            (action.endsWith(".ACTION_PICK_ICON") || Intent.ACTION_PICK.equals(action)
                || Intent.ACTION_GET_CONTENT.equals(action) || "com.novalauncher.THEME".equals(action));
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,() -> {
            if (busy) return;
            if (draft!=null) cancelEdit(); else finish();
        });
        try {
            photos=Photo.load(this);
            if (state!=null) {
                original=state.getInt("original",-1);
                if (state.containsKey("photo")) draft=new Photo(new JSONObject(state.getString("photo")));
                if (state.containsKey("apk")) ready=new File(getCacheDir(),"out/"+state.getString("apk"));
            }
        } catch (Exception error) {
            new AlertDialog.Builder(this).setTitle("无法打开图标库").setMessage("本机草稿异常，未覆盖已有图片。")
                .setPositiveButton("关闭",(d,w)->finish()).setCancelable(false).show();
            return;
        }
        if (draft==null) library(); else edit(draft,original);
        if (state==null && returning && launch!=null && launch.getBooleanExtra("open_album",false)) pickPhoto();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putInt("original",original);
        if (draft!=null) state.putString("photo",draft.json().toString());
        if (ready!=null) state.putString("apk",ready.getName());
    }
    private void dismissWait() {
        if (wait!=null) {
            wait.dismiss();
            wait=null;
        }
    }
    @Override protected void onDestroy() {
        dismissWait();
        super.onDestroy();
    }

    private void message(String text) { Toast.makeText(this,text,Toast.LENGTH_LONG).show(); }
    private void explain(String title,String text) {
        new AlertDialog.Builder(this).setTitle(title).setMessage(text).setPositiveButton("知道了",null).show();
    }
    private <T> void task(String text,Callable<T> work,Consumer<T> success) {
        if (busy) return;
        busy=true;
        wait=new AlertDialog.Builder(this).setMessage(text).setCancelable(false).show();
        WORK.execute(() -> {
            try {
                T value=work.call();
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    busy=false;
                    dismissWait();
                    success.accept(value);
                });
            } catch (Exception | LinkageError | OutOfMemoryError err) {
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    busy=false;
                    dismissWait();
                    String detail=err instanceof OutOfMemoryError?"图片过大，请选择尺寸更小的照片。":err.getMessage();
                    explain("未能完成操作",detail==null?err.getClass().getSimpleName():detail);
                });
            }
        });
    }

    private void applySystemBars() {
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setDecorFitsSystemWindows(false);
        }
        View decor=getWindow().getDecorView();
        WindowInsetsController ic=decor.getWindowInsetsController();
        if (ic!=null) {
            int light=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            ic.setSystemBarsAppearance(light,light);
        }
    }

    private void page(LinearLayout header) {
        revision++;
        root=ui.stack(false);
        root.setBackgroundColor(BG);
        root.setOnApplyWindowInsetsListener((v,insets) -> {
            Insets pad=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            int free=Math.max(0,(v.getResources().getDisplayMetrics().widthPixels-ui.dp(560))/2);
            v.setPadding(pad.left+free,pad.top,pad.right+free,pad.bottom);
            return insets;
        });
        header.setPadding(ui.dp(16),ui.dp(8),ui.dp(16),ui.dp(6));
        root.addView(header,FILL,AUTO);
        body=ui.stack(false);
        body.setPadding(ui.dp(18),ui.dp(6),ui.dp(18),ui.dp(18));
        ScrollView scroll=new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(body,new ScrollView.LayoutParams(FILL,AUTO));
        root.addView(scroll,new LinearLayout.LayoutParams(FILL,0,1));
        bar=ui.stack(false);
        bar.setPadding(ui.dp(18),ui.dp(10),ui.dp(18),ui.dp(14));
        root.addView(bar,FILL,AUTO);
        setContentView(root);
        applySystemBars();
        root.requestApplyInsets();
    }
    private void bottom(String label,Runnable fn) {
        TextView b=ui.button(label,Color.WHITE,BLUE,fn);
        b.setMinHeight(ui.dp(54));
        b.setTextSize(16);
        bar.addView(b,FILL,AUTO);
    }

    private void library() {
        draft=null; original=-1; editor=null;
        LinearLayout top=ui.stack(true);
        ImageView mark=new ImageView(this);
        mark.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        mark.setScaleType(ImageView.ScaleType.CENTER_CROP);
        mark.setClipToOutline(true);
        mark.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View view,Outline outline) {
                outline.setRoundRect(0,0,view.getWidth(),view.getHeight(),ui.dp(9));
            }
        });
        top.addView(mark,ui.dp(33),ui.dp(33));
        ui.gap(top,10);
        top.addView(ui.text(returning?"选择图标":"文和图标包",21,INK,true),ui.weight());
        top.addView(ui.button("使用指南",MUTED,Color.TRANSPARENT,this::guide));
        page(top);
        LinearLayout hero=ui.stack(true);
        GradientDrawable gradient=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff355df1,0xff4179fa,0xff73b9ff});
        gradient.setCornerRadius(ui.dp(23));
        hero.setBackground(gradient);
        hero.setPadding(ui.dp(18),ui.dp(20),ui.dp(8),ui.dp(20));
        LinearLayout left=ui.stack(false);
        left.addView(ui.text("用照片做图标",21,Color.WHITE,true));
        ui.panel(left,ui.text("自由裁剪，随心换图",13,0xffe4edff,false),6);
        ui.gap(left,15);
        left.addView(ui.button("＋  从相册选择",BLUE,Color.WHITE,this::pickPhoto),AUTO,AUTO);
        hero.addView(left,ui.weight());
        hero.addView(new Ui.Hero(this),ui.dp(110),ui.dp(105));
        body.addView(hero,FILL,AUTO);

        LinearLayout section=ui.stack(true);
        section.addView(ui.text("文和图库",18,INK,true),ui.weight());
        section.addView(ui.text(photos.size()+" / "+PackWriter.LIMIT,14,MUTED,false));
        ui.panel(body,section,24);
        if (photos.isEmpty()) {
            LinearLayout guide=ui.card();
            guide.addView(ui.text("第一次使用",16,INK,true));
            ui.panel(guide,ui.text("1   选一张照片，拖动或缩放后保存。",14,MUTED,false),14);
            ui.panel(guide,ui.text(returning?"2   点「使用图标」返回桌面编辑页。":
                "2   生成「文和相册」并确认安装。",14,MUTED,false),12);
            if (!returning) ui.panel(guide,ui.text("3   在桌面长按应用 → 编辑 → 点图标 → 文和相册，选中照片并保存。",14,MUTED,false),12);
            ui.panel(body,guide,14);
            ui.panel(body,ui.text("照片在本机处理，只读取你选中的图片。",13,MUTED,false),14);
        } else {
            LinearLayout card=ui.card();
            card.setPadding(ui.dp(6),ui.dp(6),ui.dp(6),ui.dp(14));
            int columns=getResources().getConfiguration().screenWidthDp<350 ? 3 : 4;
            LinearLayout row=null;
            for (int i=0; i<photos.size(); i++) {
                final int index=i;
                Photo p=photos.get(i);
                if (i%columns==0) {
                    row=ui.stack(true);
                    row.setWeightSum(columns);
                    card.addView(row,FILL,AUTO);
                }
                LinearLayout cell=ui.stack(false);
                cell.setPadding(ui.dp(4),ui.dp(12),ui.dp(4),ui.dp(7));
                cell.setGravity(Gravity.CENTER);
                ImageView picture=new ImageView(this);
                int side=Math.max(ui.dp(32),Math.min(ui.dp(64),(getResources().getDisplayMetrics().widthPixels-ui.dp(68))/columns-ui.dp(6)));
                cell.addView(picture,side,side);
                TextView name=ui.text(p.name(index),12,INK,false);
                name.setSingleLine(true);
                name.setEllipsize(TextUtils.TruncateAt.END);
                name.setGravity(Gravity.CENTER);
                ui.panel(cell,name,7);
                cell.setOnClickListener(v -> {
                    if (returning) sendIcon(p);
                    else edit(new Photo(p.json()),index);
                });
                cell.setOnLongClickListener(v -> {edit(new Photo(p.json()),index);return true;});
                row.addView(cell,ui.weight());
                int generation=revision;
                Context context=getApplicationContext();
                WORK.execute(() -> {
                    if (generation!=revision) return;
                    try {
                        Bitmap thumb=p.render(context,160);
                        runOnUiThread(() -> {if (generation==revision && !isDestroyed()) picture.setImageBitmap(thumb);});
                    } catch (Exception | OutOfMemoryError ex) { runOnUiThread(() -> {if (generation==revision && !isDestroyed()) name.setText("原图丢失");}); }
                });
            }
            ui.panel(body,card,14);
            ui.panel(body,ui.text(returning?"点选图标返回桌面，长按可重新编辑。":
                "点击图标可重新编辑。添加、修改或删除后，需要重新生成并安装图标包。",13,MUTED,false),12);
            if (!returning) bottom("生成并安装图标包",this::build);
        }
        if (ready!=null && ready.isFile() && !returning) {
            ui.panel(body,ui.button("查看已生成的安装包",BLUE,SOFT,this::installDialog),12);
        }
    }

    void pickPhoto() {
        if (draft==null && photos.size()>=PackWriter.LIMIT) {
            message("图标库已满，请编辑或删除现有图标。");
            return;
        }
        try { startActivityForResult(new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"),PICK); }
        catch (ActivityNotFoundException | SecurityException missing) {
            try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*")
                    .addCategory(Intent.CATEGORY_OPENABLE),PICK); }
            catch (ActivityNotFoundException | SecurityException missingDoc) {
                try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*")
                        .addCategory(Intent.CATEGORY_OPENABLE),PICK); }
                catch (ActivityNotFoundException | SecurityException e) {message("没有可用的照片选择器");}
            }
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (result!=RESULT_OK || data==null || data.getData()==null) return;
        Uri uri=data.getData();
        Context app=getApplicationContext();
        if (request==PICK) {
            task("正在读取照片…",() -> Photo.importImage(app,uri),p -> {
                if (draft!=null) {
                    p.target=draft.target;
                    p.label=draft.label;
                    p.background=draft.background;
                    p.radius=draft.radius;
                    discardTemp();
                }
                edit(p,original);
            });
        } else if (request==EXPORT && ready!=null) {
            File file=ready;
            task("正在保存安装包…",() -> {
                try (InputStream in=new FileInputStream(file); OutputStream out=app.getContentResolver().openOutputStream(uri,"wt")) {
                    if (out==null) throw new IOException("无法写入所选位置");
                    byte[] bytes=new byte[16384]; int n;
                    while ((n=in.read(bytes))!=-1) out.write(bytes,0,n);
                }
                return true;
            },ok->message("已保存 文和相册.apk，可从文件管理中打开安装。"));
        }
    }

    private void edit(Photo p,int index) {
        Bitmap source;
        try { source=p.read(this,1); }
        catch (IOException e) { library();message(e.getMessage());return; }
        draft=p;
        original=index;
        LinearLayout header=ui.stack(true);
        header.addView(ui.button("取消",MUTED,0,this::cancelEdit));
        TextView title=ui.text("编辑图标",18,INK,true);
        title.setGravity(Gravity.CENTER);
        header.addView(title,ui.weight());
        header.addView(ui.button("重置",BLUE,0,() -> {p.reset();editor.refresh();}));
        page(header);
        editor=new Editor(this,p,source,body);
        bottom(returning?"使用图标":"保存到图标库",this::save);
    }

    private void discardTemp() {
        if (draft!=null && (original<0 || original>=photos.size() || !photos.get(original).file.equals(draft.file))) draft.path(this).delete();
    }
    private void cancelEdit() {
        discardTemp(); library();
    }
    private void save() {
        if (draft==null || busy) return;
        Photo saved=draft;
        for (int i=0;i<photos.size();i++) {
            if (i!=original && !saved.target.isEmpty() && photos.get(i).target.equals(saved.target)) {
                message("此应用已经关联其他图标，请先解除关联。");
                return;
            }
        }
        ArrayList<Photo> next=new ArrayList<>(photos);
        Photo previous=original<0?null:next.get(original);
        if (original<0) next.add(saved); else next.set(original,saved);
        if (!commit(next)) return;
        if (previous!=null && !previous.file.equals(saved.file)) previous.path(this).delete();
        library();
        if (returning) sendIcon(saved);
    }
    private boolean commit(ArrayList<Photo> next) {
        try {
            Photo.save(this,next);
            photos=next;
            ready=null;
            return true;
        } catch (IOException e) { message("保存失败，请检查手机存储空间");return false; }
    }
    void remove() {
        if (original<0 || original>=photos.size()) return;
        new AlertDialog.Builder(this).setTitle("删除这张图标？")
            .setMessage("不影响相册原图。更新安装包后，已手动选择的桌面图标可能需要重新选择。")
            .setNegativeButton("取消",null).setPositiveButton("删除",(d,w)->{
                if (original<0 || original>=photos.size()) return;
                ArrayList<Photo> next=new ArrayList<>(photos);
                Photo removed=next.remove(original);
                if (!commit(next)) return;
                removed.path(this).delete();
                if (draft!=null) draft.path(this).delete();
                library();
            }).show();
    }
    void chooseTarget(Photo p,Runnable refresh) {
        Context c=getApplicationContext();
        task("正在读取桌面应用…",()->Editor.apps(c),apps -> Editor.choose(this,p,apps,refresh));
    }
    private void sendIcon(Photo p) {
        Context c=getApplicationContext();
        task("准备图标…",()->{
            File file=OutputProvider.create(c,"png");
            byte[] data=p.png(c);
            try (FileOutputStream out=new FileOutputStream(file)) {out.write(data);}
            Bitmap bitmap=BitmapFactory.decodeByteArray(data,0,data.length);
            if (bitmap==null) throw new IOException("图标解码失败");
            Bitmap small=Bitmap.createScaledBitmap(bitmap,192,192,true);
            if (small!=bitmap) bitmap.recycle();
            Uri uri=OutputProvider.uri(file);
            Intent reply=new Intent().setDataAndType(uri,"image/png").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .putExtra(Intent.EXTRA_SHORTCUT_ICON,small).putExtra("icon",small);
            Intent current=getIntent();
            String action=current==null?null:current.getAction();
            if (Intent.ACTION_PICK.equals(action) || Intent.ACTION_GET_CONTENT.equals(action)) reply.putExtra("data",small);
            return reply;
        },reply->{setResult(RESULT_OK,reply);finish();});
    }

    private void build() {
        Context app=getApplicationContext();
        List<Photo> list=new ArrayList<>(photos);
        new AlertDialog.Builder(this).setTitle("生成「文和相册」")
            .setMessage("把文和图库中的 "+list.size()+" 张成品图打包。安装后，系统桌面和其他能读取图标包的应用可看到这些图标。请勿使用私密照片。\n\n只打包裁剪结果，不包含原照片。")
            .setNegativeButton("取消",null).setPositiveButton("生成",(d,w) ->
                task("正在生成并校验图标包…",()->AlbumBuilder.build(app,list),file->{
                    ready=file;
                    library();
                    installDialog();
                })).show();
    }
    private void installDialog() {
        new AlertDialog.Builder(this).setTitle("文和相册已生成")
            .setMessage("安装后，长按桌面上的应用 → 编辑 → 点图标 → 文和相册，选中照片后保存。\n\n也可以保存 APK，稍后从手机文件管理中安装。")
            .setNegativeButton("稍后",null)
            .setNeutralButton("保存 APK",(d,w)->export())
            .setPositiveButton("安装图标包",(d,w)->install()).show();
    }
    private void install() {
        if (ready==null || !ready.isFile()) {message("请重新生成图标包");return;}
        if (!getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(this).setTitle("需要开启安装权限")
                .setMessage("请允许「文和图标包」安装生成的「文和相册」安装包，开启后返回即可继续安装。也可以直接保存 APK 到文件管理手动安装。")
                .setNegativeButton("保存 APK",(d,w)->export())
                .setNeutralButton("直接安装",(d,w)->launchInstaller())
                .setPositiveButton("前往开启",(d,w)->{
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:"+getPackageName())));
                    } catch (ActivityNotFoundException e) {
                        launchInstaller();
                    }
                }).show();
            return;
        }
        launchInstaller();
    }
    private void launchInstaller() {
        if (ready==null || !ready.isFile()) {message("请重新生成图标包");return;}
        try {
            startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(OutputProvider.uri(ready),OutputProvider.APK)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (ActivityNotFoundException | SecurityException e) {
            explain("系统未打开安装页面","可以选择「保存 APK」，再用文件管理打开。安装由系统确认。");
        }
    }
    private void export() {
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(OutputProvider.APK)
                .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,"文和相册.apk"),EXPORT);
        } catch (ActivityNotFoundException e) {message("当前系统没有可用的文件选择器");}
    }
    private void guide() {
        explain("使用指南","① 从相册选图，拖动定位，双指缩放。保存的图标只在本机处理，最多支持 "+PackWriter.LIMIT+" 枚图标。\n\n"+
            "② 生成并安装「文和相册」。以后修改内容，再次生成并确认更新即可。\n\n"+
            "③ 长按应用 → 编辑 → 点图标 → 文和相册 → 选一张照片并保存。若桌面能直接打开「文和图标包」，可在这里选图后点「使用图标」。\n\n"+
            "④ 如果没有单独换图标的入口，在编辑照片时关联应用，再通过桌面图标设置应用整个图标包。不同桌面版本可能限制显示数量或使用额外遮罩。\n\n"+
            "卸载「文和图标包」会移除本地图库和签名密钥。卸载「文和相册」前请先恢复默认图标。");
    }
}
