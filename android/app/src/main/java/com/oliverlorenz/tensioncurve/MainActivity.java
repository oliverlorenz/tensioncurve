package com.oliverlorenz.tensioncurve;

import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Ab Android 15 ist die App ohnehin randlos. EdgeToEdge macht das auch auf älteren Geräten so,
        // passend zu viewport-fit=cover. Das Plugin SystemBars setzt nur die Farbe der Symbole (Issue #90).
        EdgeToEdge.enable(this);
        // Kein Vorschaubild in der App-Übersicht. Bildschirmfotos bleiben möglich (Issue #35).
        // Vor Android 13 ginge das nur, indem man Bildschirmfotos ganz sperrt.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) setRecentsScreenshotEnabled(false);
    }
}
