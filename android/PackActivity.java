package studio.icons;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.ArrayList;

/** Offline preview for a generated pack. All names and images are packaged resources. */
public final class PackActivity extends Activity {
    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setLineSpacing(dp(3), 1);
        return view;
    }

    private Bitmap decodeIcon(int id, int maxSide) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeResource(getResources(), id, bounds);
        int sample = 1;
        int longest = Math.max(bounds.outWidth, bounds.outHeight);
        while (longest / (sample * 2) >= maxSide) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        Bitmap bmp = BitmapFactory.decodeResource(getResources(), id, opts);
        if (bmp != null && Math.max(bmp.getWidth(), bmp.getHeight()) > maxSide) {
            Bitmap scaled = Bitmap.createScaledBitmap(bmp, maxSide, maxSide, true);
            if (scaled != bmp) bmp.recycle();
            bmp = scaled;
        }
        return bmp;
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ArrayList<String> labels = new ArrayList<>();
        try (BufferedReader input = new BufferedReader(new InputStreamReader(
                getAssets().open("labels.txt"), "UTF-8"))) {
            for (String line; (line = input.readLine()) != null;) labels.add(line);
        } catch (IOException err) {
            finish();
            return;
        }

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xfff5f7fc);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets pad = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(32), dp(20), dp(28));
        scroll.addView(content);
        TextView title = text(getTitle().toString(), 27, 0xff152039);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        content.addView(title);
        Intent launchIntent = getIntent();
        String action = launchIntent == null ? null : launchIntent.getAction();
        boolean picking = getCallingActivity() != null && action != null
                && (action.endsWith(".ACTION_PICK_ICON") || action.equals("com.novalauncher.THEME"));
        boolean album = "app.wenhe.album".equals(getPackageName()) || "app.iconforge.album".equals(getPackageName());
        TextView guide = text(picking ? "点选一枚图标" :
                album ? "长按桌面应用，选择「编辑」，点击图标后切换到「文和相册」，选中照片并保存。入口因系统桌面版本而异。" :
                "长按桌面空白处，进入「图标」，选择「" + getTitle() +
                "」并应用。也可以在系统设置中搜索「图标」。入口因桌面版本而异。", 15, 0xff516079);
        guide.setPadding(0, dp(12), 0, dp(24));
        content.addView(guide);
        if (album) {
            TextView make = text(picking ? "＋  从相册选择新照片" : "打开文和图标包，制作新图标", 15, 0xffffffff);
            make.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
            bg.setCornerRadius(dp(15));
            bg.setColor(0xff345df5);
            make.setBackground(bg);
            make.setOnClickListener(v -> {
                Intent launch = new Intent(picking ? action : Intent.ACTION_MAIN)
                        .setClassName("app.iconforge.studio", "studio.photo.Studio");
                if (picking) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_FORWARD_RESULT);
                    launch.putExtra("open_album", true);
                }
                try {
                    startActivity(launch);
                    if (picking) finish();
                } catch (android.content.ActivityNotFoundException e) {
                    android.widget.Toast.makeText(this, "请先安装文和图标包", android.widget.Toast.LENGTH_LONG).show();
                }
            });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(50));
            params.bottomMargin = dp(24);
            content.addView(make, params);
        }
        content.addView(text("应用图标  ·  " + labels.size(), 15, 0xff315deb));
        LinearLayout row = null;
        for (int i = 0; i < labels.size(); i++) {
            if (i % 4 == 0) {
                row = new LinearLayout(this);
                row.setWeightSum(4);
                row.setPadding(0, dp(18), 0, 0);
                content.addView(row);
            }
            int id = getResources().getIdentifier(String.format(java.util.Locale.US, "icon_%03d", i), "drawable", getPackageName());
            if (id == 0) id = getResources().getIdentifier("icon_" + i, "drawable", getPackageName());
            final int iconId = id;
            LinearLayout cell = new LinearLayout(this);
            cell.setGravity(Gravity.CENTER_HORIZONTAL);
            cell.setOrientation(LinearLayout.VERTICAL);
            ImageView image = new ImageView(this);
            if (iconId != 0) {
                Bitmap preview = decodeIcon(iconId, dp(54) * 2);
                if (preview != null) image.setImageBitmap(preview);
            }
            cell.addView(image, dp(54), dp(54));
            TextView name = text(labels.get(i), 12, 0xff29364d);
            name.setPadding(dp(2), dp(6), dp(2), 0);
            name.setSingleLine(true);
            name.setEllipsize(android.text.TextUtils.TruncateAt.END);
            cell.addView(name);
            if (picking && iconId != 0) cell.setOnClickListener(v -> {
                Bitmap icon = decodeIcon(iconId, 192);
                if (icon != null) {
                    setResult(RESULT_OK, new Intent().putExtra(Intent.EXTRA_SHORTCUT_ICON, icon).putExtra("icon", icon));
                    finish();
                }
            });
            row.addView(cell, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        }
        setContentView(scroll);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ic = getWindow().getDecorView().getWindowInsetsController();
            if (ic != null) {
                int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ic.setSystemBarsAppearance(light, light);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        scroll.requestApplyInsets();
    }
}
