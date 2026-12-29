package studio.photo;

import android.content.Context;
import android.graphics.*;
import android.view.*;

final class CropView extends View {
    final Photo photo;
    final Bitmap source;
    final ScaleGestureDetector pinch;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private float lastX, lastY;
    private boolean dragging;
    private final Runnable changed;

    CropView(Context context, Photo p, Bitmap bitmap, Runnable onChange) {
        super(context);
        source=bitmap; photo=p; changed=onChange;
        setContentDescription("图标裁剪框，拖动照片或双指缩放");
        pinch = new ScaleGestureDetector(context,new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override public boolean onScale(ScaleGestureDetector d) {
                if (getWidth()<=0 || getHeight()<=0) return false;
                float old=photo.zoom;
                float next=Math.max(.4f,Math.min(4f,old*d.getScaleFactor()));
                float cx=d.getFocusX()/getWidth()-.5f, cy=d.getFocusY()/getHeight()-.5f;
                photo.dx=cx+(photo.dx-cx)*next/old;
                photo.dy=cy+(photo.dy-cy)*next/old;
                photo.zoom=next;
                constrain();
                changed.run();
                return true;
            }
        });
    }
    void constrain() {
        int minSide=Math.min(source.getWidth(),source.getHeight());
        if (minSide<=0) return;
        boolean swap=photo.rotation%180!=0;
        float k=photo.zoom/minSide;
        float x=Math.max(.4f,(swap?source.getHeight():source.getWidth())*k*.5f);
        float y=Math.max(.4f,(swap?source.getWidth():source.getHeight())*k*.5f);
        photo.dx=Math.min(x,Math.max(-x,photo.dx));
        photo.dy=Math.min(y,Math.max(-y,photo.dy));
        invalidate();
    }
    @Override protected void onMeasure(int width, int height) {
        int w=MeasureSpec.getSize(width);
        setMeasuredDimension(w,w);
    }
    @Override protected void onDraw(Canvas c) {
        int s=getWidth();
        if (s<=0) return;
        float unit=s/20f;
        for (int i=0;i<20;i++) for (int j=0;j<20;j++) {
            paint.setColor((i+j)%2==0 ? 0xffe1e7f3 : 0xfff4f7fc);
            c.drawRect(i*unit,j*unit,(i+1)*unit,(j+1)*unit,paint);
        }
        photo.draw(c,source,s);
        if (dragging) {
            paint.setColor(0x90ffffff);
            paint.setStrokeWidth(getResources().getDisplayMetrics().density);
            for (int i=1;i<=2;i++) {
                float pos=s*i/3f;
                c.drawLine(pos,0,pos,s,paint);
                c.drawLine(0,pos,s,pos,paint);
            }
        }
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        pinch.onTouchEvent(e);
        int action=e.getActionMasked();
        if (action==MotionEvent.ACTION_DOWN) {
            getParent().requestDisallowInterceptTouchEvent(true);
            dragging=true;
        } else if (action==MotionEvent.ACTION_MOVE && e.getPointerCount()==1 && getWidth()>0 && getHeight()>0) {
            photo.dx+=(e.getX()-lastX)/getWidth();
            photo.dy+=(e.getY()-lastY)/getHeight();
            constrain();
        } else if (action==MotionEvent.ACTION_UP || action==MotionEvent.ACTION_CANCEL) {
            dragging=false;
            getParent().requestDisallowInterceptTouchEvent(false);
        }
        int remaining=action==MotionEvent.ACTION_POINTER_UP && e.getActionIndex()==0 ? 1 : 0;
        remaining=Math.min(remaining,Math.max(0,e.getPointerCount()-1));
        lastX=e.getX(remaining);
        lastY=e.getY(remaining);
        invalidate();
        return true;
    }
}
