package io.github.dolevmishali.saver.fakes;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.speech.RecognitionService;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.List;

/** Says one fixed sentence in the first round and stays quiet afterwards. */
public class Speech extends RecognitionService {
    private static int round;
    private final Handler later = new Handler(Looper.getMainLooper());

    private static Bundle words(String s) {
        Bundle b = new Bundle();
        b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(List.of(s)));
        b.putFloatArray(SpeechRecognizer.CONFIDENCE_SCORES, new float[] {.8f});
        return b;
    }

    @Override
    protected void onStartListening(Intent i, Callback c) {
        boolean first = round++ == 0;
        try {
            c.readyForSpeech(new Bundle());
            if (!first) return;
            c.beginningOfSpeech();
            c.partialResults(words("אז אני צריך"));
        } catch (RemoteException e) {
            throw new IllegalStateException(e);
        }
        later.postDelayed(() -> {
            try {
                c.results(words("אז אני צריך קוטג' 5% ושני ביצים L"));
            } catch (RemoteException e) {
                throw new IllegalStateException(e);
            }
        }, 600);
    }

    @Override
    protected void onCancel(Callback c) {
        // nothing is recorded
    }

    @Override
    protected void onStopListening(Callback c) {
        try {
            c.error(SpeechRecognizer.ERROR_NO_MATCH);
        } catch (RemoteException e) {
            throw new IllegalStateException(e);
        }
    }
}
