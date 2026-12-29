package studio.photo;

import android.app.Activity;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;

final class Ui {
    static final int INK=0xff192342, MUTED=0xff65728e, BLUE=0xff345df5, SOFT=0xffeaf0ff, BG=0xfff4f6fc;
    static final int FILL=-1, AUTO=-2;
    final Activity a;
    final float density;
    Ui(Activity app) { a=app; density=app.getResources().getDisplayMetrics().density; }
    int dp(int n) { return Math.round(n*density); }
    LinearLayout stack(boolean horizontal) {
        LinearLayout box=new LinearLayout(a);
        box.setOrientation(horizontal?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
        if (horizontal) box.setGravity(Gravity.CENTER_VERTICAL);
        return box;
    }
    GradientDrawable round(int color,int radius) {
        GradientDrawable d=new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }
    TextView text(String label,int size,int color,boolean bold) {
        TextView t=new TextView(a);
        t.setText(label);
        t.setTextColor(color);
        t.setTextSize(size);
        t.setIncludeFontPadding(false);
        t.setLineSpacing(dp(3),1);
        t.setGravity(Gravity.CENTER_VERTICAL);
        if (bold) t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        return t;
    }
    TextView button(String label,int color,int bg,Runnable fn) {
        TextView b=text(label,15,color,true);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(12),dp(9),dp(12),dp(9));
        b.setMinHeight(dp(44));
        b.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(0x20000000),round(bg,15),round(Color.WHITE,15)));
        b.setOnClickListener(v -> fn.run());
        b.setFocusable(true);
        return b;
    }
    LinearLayout.LayoutParams weight() { return new LinearLayout.LayoutParams(0,AUTO,1); }
    void gap(LinearLayout box,int n) {
        boolean x=box.getOrientation()==LinearLayout.HORIZONTAL;
        box.addView(new Space(a),x?dp(n):1,x?1:dp(n));
    }
    void panel(LinearLayout target,View v,int margin) {
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(FILL,AUTO);
        p.topMargin=dp(margin);
        target.addView(v,p);
    }
    LinearLayout card() {
        LinearLayout b=stack(false);
        b.setBackground(round(Color.WHITE,21));
        b.setPadding(dp(18),dp(17),dp(18),dp(17));
        return b;
    }
    static class Hero extends View {
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        Hero(Context c) { super(c); }
        void tile(Canvas c,float angle,int base,float dx,float dy) {
            c.save();
            c.translate(dx,dy);
            c.rotate(angle,50,50);
            paint.setColor(base);
            c.drawRoundRect(10,10,90,90,21,21,paint);
            c.restore();
        }
        @Override protected void onDraw(Canvas c) {
            if (getWidth()<=0 || getHeight()<=0) return;
            c.scale(getWidth()/140f,getHeight()/130f);
            tile(c,19,0x55ffffff,36,3);
            tile(c,-20,0x99bee4ff,4,8);
            c.translate(21,17);
            c.rotate(9,50,50);
            paint.setColor(Color.WHITE);
            c.drawRoundRect(6,6,94,94,24,24,paint);
            paint.setShader(new LinearGradient(0,12,5,88,0xff74caff,0xffd6f5ff,Shader.TileMode.CLAMP));
            c.drawRoundRect(12,12,88,88,19,19,paint);
            paint.setShader(null);
            paint.setColor(0xffffd263);
            c.drawCircle(65,34,11,paint);
            Path clip=new Path();
            clip.addRoundRect(12,12,88,88,19,19,Path.Direction.CW);
            c.clipPath(clip);
            paint.setColor(0xff6bd2b5);
            c.drawCircle(18,100,53,paint);
            paint.setColor(0xff3086dd);
            c.drawCircle(82,99,47,paint);
            paint.setColor(0xff3653d8);
            c.drawCircle(42,115,44,paint);
        }
    }
}
