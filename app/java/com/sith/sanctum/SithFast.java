package com.sith.sanctum;

import android.app.Activity;
import android.os.Build;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;

/** Keeps a Sith window on the screen's fastest refresh rate. The same file is in every Sith app. */
final class SithFast {
    private SithFast() {}

    /** The fastest mode at the resolution in use, or null when this is it or the phone has only one. */
    private static Display.Mode fastest(Display d) {
        Display.Mode cur = d.getMode(), best = cur;
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == cur.getPhysicalWidth() && m.getPhysicalHeight() == cur.getPhysicalHeight()
                    && m.getRefreshRate() > best.getRefreshRate()) best = m;
        return best;
    }

    static void params(Display d, WindowManager.LayoutParams lp) {
        try { lp.preferredDisplayModeId = fastest(d).getModeId(); } catch (Exception ignored) {}
    }

    static void window(Activity a) {
        WindowManager.LayoutParams lp = a.getWindow().getAttributes();
        params(a.getWindowManager().getDefaultDisplay(), lp);
        a.getWindow().setAttributes(lp);
    }

    /** Android 15+ picks a rate per view: ask for the high one (View.REQUESTED_FRAME_RATE_CATEGORY_HIGH). */
    static void view(View v) {
        if (Build.VERSION.SDK_INT < 35) return;
        try { View.class.getMethod("setRequestedFrameRate", float.class).invoke(v, -4f); } catch (Exception ignored) {}
    }
}
