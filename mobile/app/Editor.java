package studio.photo;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.text.*;
import android.view.*;
import android.widget.*;
import java.util.*;
import static studio.photo.Ui.*;

final class Editor {
    final Studio studio;
    final Ui ui;
    final Photo photo;
    final CropView crop;
    final LinearLayout colors;
    final TextView target,zoomValue,roundValue;
    final SeekBar zoom,radius;
    boolean updating;

    Editor(Studio activity, Photo item, Bitmap source, LinearLayout page) {
        studio=activity; ui=activity.ui; photo=item;
        crop=new CropView(activity,photo,source,this::refresh);
        LinearLayout preview=ui.stack(false);
        preview.setGravity(Gravity.CENTER);
        int size=Math.min(ui.dp(280),Math.round(activity.getResources().getDisplayMetrics().widthPixels*.66f));
        size=Math.min(size,Math.max(ui.dp(170),Math.round(activity.getResources().getDisplayMetrics().heightPixels*.33f)));
        preview.addView(crop,size,size);
        TextView hint=ui.text("拖动定位  ·  双指缩放  ·  方格表示透明",12,MUTED,false);
        hint.setGravity(Gravity.CENTER);
        ui.panel(preview,hint,10);
        ui.panel(page,preview,5);

        LinearLayout toolbar=ui.stack(true);
        toolbar.setGravity(Gravity.CENTER);
        toolbar.addView(ui.button("更换照片",BLUE,SOFT,() -> studio.pickPhoto()),ui.weight());
        ui.gap(toolbar,10);
        toolbar.addView(ui.button("旋转 90°",BLUE,SOFT,() -> {
            photo.rotation=(photo.rotation+90)%360;
            float x=photo.dx;
            photo.dx=-photo.dy;
            photo.dy=x;
            refresh();
        }),ui.weight());
        ui.panel(page,toolbar,14);

        LinearLayout card=ui.card();
        zoomValue=ui.text("",13,BLUE,true);
        roundValue=ui.text("",13,BLUE,true);
        zoom=slider(card,"缩放",40,400,zoomValue,v -> { photo.zoom=v/100f; crop.constrain(); });
        ui.gap(card,6);
        radius=slider(card,"圆角",0,50,roundValue,v -> photo.radius=v);
        ui.gap(card,10);
        colors=ui.stack(true);
        card.addView(colors,FILL,ui.dp(42));
        ui.panel(page,card,14);
        target=ui.button("",INK,Color.WHITE,() -> studio.chooseTarget(photo,this::refresh));
        target.setMaxLines(2);
        target.setEllipsize(TextUtils.TruncateAt.END);
        ui.panel(page,target,12);
        ui.panel(page,ui.text("可不关联，安装图标包后在桌面长按应用，进入「编辑」手动选择。",12,MUTED,false),8);
        if (studio.original>=0) {
            ui.panel(page,ui.button("删除这张图标",0xffc54851,0xffffedf0,studio::remove),12);
        }
        refresh();
    }

    private SeekBar slider(LinearLayout card,String name,int min,int max,TextView number,
                           java.util.function.IntConsumer onValue) {
        LinearLayout row=ui.stack(true);
        row.addView(ui.text(name,14,INK,true),ui.dp(48),AUTO);
        SeekBar bar=new SeekBar(studio);
        bar.setContentDescription(name);
        bar.setMin(min);
        bar.setMax(max);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(BLUE));
        bar.setThumbTintList(android.content.res.ColorStateList.valueOf(BLUE));
        row.addView(bar,new LinearLayout.LayoutParams(0,ui.dp(40),1));
        number.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
        row.addView(number,ui.dp(51),AUTO);
        card.addView(row,FILL,AUTO);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar b,int value,boolean user) {
                if (updating || !user) return;
                onValue.accept(value);
                refresh();
            }
            public void onStartTrackingTouch(SeekBar b) {}
            public void onStopTrackingTouch(SeekBar b) {}
        });
        return bar;
    }

    void refresh() {
        updating=true;
        crop.invalidate();
        zoom.setProgress(Math.round(photo.zoom*100));
        zoomValue.setText(zoom.getProgress()+"%");
        radius.setProgress(photo.radius);
        roundValue.setText(photo.radius+"%");
        target.setText(photo.target.isEmpty() ? "关联应用（可选）   ›" : "已关联  "+photo.label+"    ›");
        if (colors.getTag()==null || !colors.getTag().equals(photo.background)) {
            colors.setTag(photo.background);
            colors.removeAllViews();
            colors.addView(ui.text("底色",14,INK,true),ui.dp(42),AUTO);
            int[] palette={0,Color.WHITE,0xff232a42,0xff4876ff,0xff5ad2ae,0xffffbe64,0xfff593b7};
            String[] labels={"透明","白色","深色","蓝色","绿色","橙色","粉色"};
            for (int i=0;i<palette.length;i++) {
                int color=palette[i];
                FrameLayout cell=new FrameLayout(studio);
                TextView swatch=ui.text(color==0?"∅":"",17,MUTED,false);
                swatch.setGravity(Gravity.CENTER);
                android.graphics.drawable.GradientDrawable bg=ui.round(color,22);
                bg.setStroke(ui.dp(color==photo.background?3:1),color==photo.background?BLUE:0xffdfe5ee);
                swatch.setBackground(bg);
                cell.setContentDescription(labels[i]);
                cell.setSelected(photo.background==color);
                cell.setOnClickListener(v -> { photo.background=color; refresh(); });
                cell.addView(swatch,new FrameLayout.LayoutParams(ui.dp(28),ui.dp(28),Gravity.CENTER));
                colors.addView(cell,new LinearLayout.LayoutParams(0,FILL,1));
            }
        }
        updating=false;
    }

    static final class App {
        String label,component;
        @Override public String toString() { return label+"  ·  "+component; }
    }
    static List<App> apps(Context c) {
        PackageManager pm=c.getPackageManager();
        List<ResolveInfo> launchers=pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER),0);
        List<App> list=new ArrayList<>();
        for (ResolveInfo info:launchers) {
            if (info.activityInfo==null) continue;
            String pkg=info.activityInfo.packageName;
            if (pkg.equals(c.getPackageName()) || pkg.equals(PackWriter.ALBUM) || "app.iconforge.album".equals(pkg)) continue;
            App app=new App();
            CharSequence rawLabel=info.loadLabel(pm);
            app.label=(rawLabel==null?pkg:rawLabel.toString()).replace('\n',' ').replace('\r',' ').trim();
            if (app.label.isEmpty()) app.label=pkg;
            app.component=new ComponentName(pkg,info.activityInfo.name).flattenToString();
            list.add(app);
        }
        java.text.Collator collator=java.text.Collator.getInstance(Locale.CHINA);
        list.sort((a,b)->collator.compare(a.label,b.label));
        return list;
    }

    static void choose(Studio activity,Photo p,List<App> all,Runnable refresh) {
        Ui ui=activity.ui;
        LinearLayout box=ui.stack(false);
        box.setPadding(ui.dp(20),ui.dp(12),ui.dp(20),0);
        EditText search=new EditText(activity);
        search.setSingleLine();
        search.setHint("搜索应用名称或包名");
        search.setTextSize(15);
        box.addView(search,FILL,AUTO);
        ListView list=new ListView(activity);
        ArrayList<App> choices=new ArrayList<>(all);
        BaseAdapter adapter=new BaseAdapter() {
            public int getCount() {return choices.size();}
            public App getItem(int n) {return choices.get(n);}
            public long getItemId(int n) {return n;}
            public View getView(int pos,View old,ViewGroup parent) {
                App item=choices.get(pos);
                LinearLayout line=ui.stack(false);
                line.setPadding(0,ui.dp(9),0,ui.dp(9));
                line.addView(ui.text(item.label,15,INK,true));
                TextView component=ui.text(item.component,11,MUTED,false);
                component.setMaxLines(2);
                component.setEllipsize(TextUtils.TruncateAt.MIDDLE);
                line.addView(component);
                return line;
            }
        };
        list.setAdapter(adapter);
        box.addView(list,FILL,Math.min(ui.dp(380),activity.getResources().getDisplayMetrics().heightPixels/2));
        AlertDialog dlg=new AlertDialog.Builder(activity).setTitle("关联桌面应用")
            .setView(box).setNegativeButton("取消",null)
            .setNeutralButton("不关联",(d,w)->{p.target=p.label="";refresh.run();}).create();
        list.setOnItemClickListener((parent,v,i,id)-> {
            App app=choices.get(i);
            p.target=app.component;
            p.label=app.label;
            refresh.run();
            dlg.dismiss();
        });
        search.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s,int start,int count,int after) {}
            public void onTextChanged(CharSequence s,int start,int before,int count) {}
            public void afterTextChanged(Editable s) {
                String term=s.toString().trim().toLowerCase(Locale.ROOT);
                choices.clear();
                for (App item:all) if (item.toString().toLowerCase(Locale.ROOT).contains(term)) choices.add(item);
                adapter.notifyDataSetChanged();
            }
        });
        dlg.show();
    }
}
