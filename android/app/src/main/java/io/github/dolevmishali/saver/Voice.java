package io.github.dolevmishali.saver;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One turn of the phone's speech recognition at a time. The recognition service holds the microphone and returns words:
 * no audio passes through this app, and none is stored. The loop over turns is in core/recorder.js.
 * Everything here runs on the main thread, as SpeechRecognizer requires.
 */
final class Voice {
    interface Out {
        void send(JSONObject event);
    }

    private final Context context;
    private final Out out;
    private final Consumer<Boolean> awake;
    private final AudioManager audio;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private boolean recognizerOnDevice;
    private int turn; // 0 when nothing is being recorded
    private long lastLevel;
    private Object modeListener;

    Voice(Context context, Out out, Consumer<Boolean> awake) {
        this.context = context;
        this.out = out;
        this.awake = awake;
        audio = context.getSystemService(AudioManager.class);
        if (Build.VERSION.SDK_INT >= 31) {
            AudioManager.OnModeChangedListener l = mode -> { if (mode != AudioManager.MODE_NORMAL) leave("call"); };
            audio.addOnModeChangedListener(context.getMainExecutor(), l);
            modeListener = l;
        }
    }

    /** What can be known before recording: is there a service, what is it called, and does it hold this language on the phone. */
    void info(String lang, Consumer<JSONObject> done) {
        boolean any = SpeechRecognizer.isRecognitionAvailable(context), local = Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(context);
        JSONObject r = new JSONObject();
        try {
            r.put("available", any);
            r.put("onDevice", false);
            r.put("service", any ? serviceName() : JSONObject.NULL);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        if (!local) {
            done.accept(r);
            return;
        }
        // Only Android 13 and up can say whether the language is already on the phone. Not known in time counts as no.
        boolean[] answered = new boolean[1];
        SpeechRecognizer probe;
        try {
            probe = SpeechRecognizer.createOnDeviceSpeechRecognizer(context);
        } catch (RuntimeException e) {
            done.accept(r);
            return;
        }
        Consumer<Boolean> answer = here -> {
            if (answered[0]) return;
            answered[0] = true;
            probe.destroy();
            try {
                r.put("onDevice", here);
                if (here) r.put("available", true);
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
            done.accept(r);
        };
        main.postDelayed(() -> answer.accept(false), 1500);
        try {
            probe.checkRecognitionSupport(request(lang), context.getMainExecutor(), new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(RecognitionSupport s) {
                    answer.accept(holds(s.getInstalledOnDeviceLanguages(), lang));
                }

                @Override
                public void onError(int error) {
                    answer.accept(false);
                }
            });
        } catch (RuntimeException e) {
            answer.accept(false);
        }
    }

    /** Hebrew has two codes, "he" and the older "iw", and services use both. */
    static boolean holds(List<String> tags, String lang) {
        for (String t : tags) if (code(t).equals(code(lang))) return true;
        return false;
    }

    private static String code(String tag) {
        String c = tag.replace('_', '-').split("-")[0].toLowerCase(Locale.ROOT);
        return "iw".equals(c) ? "he" : c;
    }

    /** The name of the app behind the phone's speech service, or null when it can't be told for sure. */
    private String serviceName() {
        PackageManager pm = context.getPackageManager();
        String pkg = null;
        try {
            ComponentName c = ComponentName.unflattenFromString(String.valueOf(Settings.Secure.getString(context.getContentResolver(), "voice_recognition_service")));
            if (c != null) pkg = c.getPackageName();
        } catch (SecurityException ignored) {
            // some versions don't let apps read which service is the default
        }
        if (pkg == null) {
            List<ResolveInfo> all = pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0);
            if (all.size() == 1) pkg = all.get(0).serviceInfo.packageName;
        }
        try {
            return pkg == null ? null : String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)));
        } catch (PackageManager.NameNotFoundException e) {
            return null;
        }
    }

    private Intent request(String lang) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.getPackageName())
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            // people stop to think between products. A service may ignore these two
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000);
    }

    void start(int id, String lang, boolean onDevice) {
        cancel();
        turn = id;
        awake.accept(true);
        if (audio.getMode() != AudioManager.MODE_NORMAL) {
            leave("call");
            return;
        }
        try {
            if (recognizer != null && recognizerOnDevice != onDevice) forget();
            if (recognizer == null) recognizer = onDevice && Build.VERSION.SDK_INT >= 31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(context) : SpeechRecognizer.createSpeechRecognizer(context);
            recognizerOnDevice = onDevice;
            recognizer.setRecognitionListener(new Turn(id));
            recognizer.startListening(request(lang));
        } catch (RuntimeException e) {
            fail(id, SpeechRecognizer.ERROR_CLIENT);
        }
    }

    void stop(int id) {
        if (id == turn && recognizer != null) recognizer.stopListening();
    }

    void cancel(int id) {
        if (id == turn) cancel();
    }

    private void cancel() {
        turn = 0;
        awake.accept(false);
        if (recognizer != null) recognizer.cancel();
    }

    /** The app is leaving the screen, or a call began: the microphone is released at once. */
    void leave(String reason) {
        int id = turn;
        if (id == 0) return;
        cancel();
        send(id, "left", "reason", reason);
    }

    void destroy() {
        cancel();
        forget();
        if (Build.VERSION.SDK_INT >= 31 && modeListener != null) audio.removeOnModeChangedListener((AudioManager.OnModeChangedListener) modeListener);
        modeListener = null;
    }

    private void forget() {
        if (recognizer != null) recognizer.destroy();
        recognizer = null;
    }

    private void send(int id, String type, Object... more) {
        JSONObject e = new JSONObject();
        try {
            e.put("turn", id).put("type", type);
            for (int i = 0; i < more.length; i += 2) e.put((String) more[i], more[i + 1]);
        } catch (JSONException x) {
            throw new IllegalStateException(x);
        }
        out.send(e);
    }

    private void fail(int id, int error) {
        if (id != turn) return;
        turn = 0;
        awake.accept(false);
        String code = name(error);
        if ("client".equals(code) || "busy".equals(code) || "gone".equals(code)) forget(); // the next turn gets a fresh connection
        send(id, "error", "code", code);
    }

    static String name(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "network";
            case SpeechRecognizer.ERROR_SERVER:
                return "server";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no-speech";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "no-match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "busy";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "service-permission";
            case SpeechRecognizer.ERROR_TOO_MANY_REQUESTS:
                return "too-many";
            case SpeechRecognizer.ERROR_SERVER_DISCONNECTED:
                return "gone";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                return "language";
            default:
                return "client";
        }
    }

    private static String text(Bundle b) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim();
    }

    /** Answers of one turn. Late answers of a turn that was cancelled or replaced are dropped. */
    private final class Turn implements RecognitionListener {
        private final int id;

        Turn(int id) {
            this.id = id;
        }

        @Override
        public void onReadyForSpeech(Bundle b) {
            if (id == turn) send(id, "ready");
        }

        @Override
        public void onBeginningOfSpeech() { }

        @Override
        public void onRmsChanged(float db) {
            long now = System.currentTimeMillis();
            if (id != turn || now - lastLevel < 90) return;
            lastLevel = now;
            send(id, "level", "level", Math.max(0, Math.min(1, (Float.isNaN(db) ? 0 : db + 2) / 12.0)));
        }

        @Override
        public void onBufferReceived(byte[] audio) { } // never kept

        @Override
        public void onEndOfSpeech() { }

        @Override
        public void onPartialResults(Bundle b) {
            if (id == turn) send(id, "partial", "text", text(b));
        }

        @Override
        public void onResults(Bundle b) {
            if (id != turn) return;
            turn = 0;
            awake.accept(false);
            float[] c = b == null ? null : b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
            double sure = c == null || c.length == 0 || Float.isNaN(c[0]) ? 0 : c[0];
            send(id, "final", "text", text(b), "confidence", sure);
        }

        @Override
        public void onError(int error) {
            fail(id, error);
        }

        @Override
        public void onEvent(int type, Bundle b) { }
    }
}
