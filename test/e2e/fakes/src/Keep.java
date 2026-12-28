package io.github.dolevmishali.saver.fakes;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.IBinder;

/** Keeps the stand-in speech service allowed to use the microphone while another app is on the screen, as a phone's own service is. */
public class Keep extends Service {
    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("k", "Saver fakes", NotificationManager.IMPORTANCE_MIN));
        startForeground(1, new Notification.Builder(this, "k").setSmallIcon(android.R.drawable.ic_btn_speak_now).build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
