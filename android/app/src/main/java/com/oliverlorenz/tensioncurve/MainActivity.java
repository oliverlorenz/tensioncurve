package com.oliverlorenz.tensioncurve;

import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Kein Vorschaubild in der App-Übersicht. Bildschirmfotos bleiben möglich (Issue #35).
        // Vor Android 13 ginge das nur, indem man Bildschirmfotos ganz sperrt.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) setRecentsScreenshotEnabled(false);
    }
}
