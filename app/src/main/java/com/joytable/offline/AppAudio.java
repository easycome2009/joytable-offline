package com.joytable.offline;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.SoundPool;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** All mutations, including load callbacks and JS bridge calls, run on the UI thread. */
public final class AppAudio {
    private static AppAudio instance;
    // Seat identities remain fixed across bids, roles, reminders and games.
    private static final String[] VOICE_BANKS={"m_", "f_", "j_", "z_"}; // 我、小晴、阿杰、老周
    public static synchronized AppAudio get(Context context) {
        if (instance == null) instance = new AppAudio(context.getApplicationContext());
        return instance;
    }
    private final Context context;
    private final SharedPreferences preferences;
    private final SoundPool sounds;
    private final Map<String,Integer> samples = new HashMap<>();
    private final Set<Integer> ready = new HashSet<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Handler speech = new Handler(Looper.getMainLooper());
    private final AudioManager manager;
    private MediaPlayer music;
    private boolean foreground, hasFocus, requested, duck;
    private String track = "music";
    private int lastVoice, generation, cursor;
    private boolean reminder;
    private final int[] effects = new int[10];
    private long nextVoice;
    private final Runnable unduck = () -> { duck=false; volume(); };
    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> {
        if (!foreground || !requested) return;
        hasFocus = change == AudioManager.AUDIOFOCUS_GAIN;
        if (hasFocus) {
            if (musicEnabled()) startMusic();
        } else {
            if (change == AudioManager.AUDIOFOCUS_LOSS) requested=false;
            stopEffects();
            if (music != null && music.isPlaying()) music.pause();
        }
    };

    private AppAudio(Context context) {
        this.context=context;
        preferences=context.getSharedPreferences("game_audio",Context.MODE_PRIVATE);
        manager=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        AudioAttributes attr=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        sounds=new SoundPool.Builder().setMaxStreams(10).setAudioAttributes(attr).build();
        sounds.setOnLoadCompleteListener((pool,id,status)->{
            if(status==0) ready.add(id);
            else Log.e("JoyAudio","Sample "+id+" failed: "+status);
        });
        for(String name : new String[]{"slap","stone","wood","capture","click","win","lose","blast","flight","rattle"})
            load(name,"audio/"+name+".wav");
        load("shuffle","audio/shuffle.ogg");
    }
    private int load(String key,String file) {
        Integer prior=samples.get(key);
        if(prior!=null) return prior;
        try(AssetFileDescriptor fd=context.getAssets().openFd(file)){
            int id=sounds.load(fd,1);
            if(id>0){ samples.put(key,id);return id; }
        } catch(Exception e){ Log.e("JoyAudio","Cannot load "+file,e); }
        return 0;
    }
    public boolean musicEnabled(){return preferences.getBoolean("music",true);}
    public boolean effectsEnabled(){return preferences.getBoolean("effects",true);}
    public boolean voiceEnabled(){return preferences.getBoolean("voice",true);}
    public void setMusicEnabled(boolean enabled){
        preferences.edit().putBoolean("music",enabled).apply();
        if(!enabled && music!=null) music.pause();
        updateFocus();
    }
    public void setEffectsEnabled(boolean enabled){
        preferences.edit().putBoolean("effects",enabled).apply();
        if(!enabled) stopEffects();
        updateFocus();
    }
    public void setVoiceEnabled(boolean enabled){
        preferences.edit().putBoolean("voice",enabled).apply();
        resetVoice();
    }
    public void scene(String scene){
        stopEffects();
        String next=scene.equals("cards")||scene.equals("mahjong")?"table":"music";
        if(!next.equals(track)){
            track=next;
            releaseMusic();
        }
        updateFocus();
    }
    private void resetVoice(){
        speech.removeCallbacksAndMessages(null);
        if(lastVoice!=0) sounds.stop(lastVoice);
        lastVoice=0;
        nextVoice=0;
        main.removeCallbacks(unduck);
        unduck.run();
    }
    private void stopEffects(){
        generation++;
        resetVoice();
        for(int i=0;i<effects.length;i++){ if(effects[i]!=0)sounds.stop(effects[i]);effects[i]=0; }
    }
    public void play(String name){
        if(!foreground || !effectsEnabled()) return;
        if(!requested) updateFocus();
        if(!hasFocus) return;
        String key="card".equals(name)?"slap":"tile".equals(name)?"stone":"select".equals(name)?"click":name;
        Integer id=samples.get(key);
        if(id==null || key.startsWith("v_")) return;
        float gain=key.equals("click")?.54f:key.equals("blast")?.82f:1f;
        emit(id,gain,1f,false,generation,0);
    }
    public void say(int player,String cue){
        if(!foreground || !effectsEnabled() || !voiceEnabled() || !hasFocus) return;
        if(cue==null || !cue.matches("[A-Za-z0-9]{1,14}")) return;
        if(player<0 || player>=VOICE_BANKS.length)return;
        String key=VOICE_BANKS[player]+cue;
        int id=load("v_"+key,"audio/voices/"+key+".wav");
        if(id==0)return;
        boolean nudging=cue.startsWith("wait");
        if(reminder && !nudging)resetVoice();
        reminder=nudging;
        long now=SystemClock.uptimeMillis(), at=Math.max(now+45,nextVoice);
        nextVoice=at+(nudging?0:cue.startsWith("plane")||cue.startsWith("four")?820:720);
        int token=generation;
        speech.postAtTime(()->emit(id,1f,1f,true,token,0),at);
    }
    private void emit(int id,float volume,float rate,boolean spoken,int token,int attempts){
        if(!foreground || token!=generation || !effectsEnabled() || !hasFocus || (spoken&&!voiceEnabled()))return;
        if(!ready.contains(id)){
            if(attempts<24) (spoken?speech:main).postDelayed(()->emit(id,volume,rate,spoken,token,attempts+1),15);
            else Log.w("JoyAudio","Sample load timed out: "+id);
            return;
        }
        float gain=spoken?1f:volume;
        if(spoken){
            if(lastVoice!=0)sounds.stop(lastVoice);
            duck=true;volume();
            main.removeCallbacks(unduck);
            main.postDelayed(unduck,reminder?2600:780);
        }
        int stream=sounds.play(id,gain,gain,spoken?3:1,0,rate);
        if(spoken) lastVoice=stream; else { effects[cursor]=stream;cursor=(cursor+1)%effects.length; }
        if(stream==0) Log.w("JoyAudio","Play failed for sample "+id);
    }
    public void resume(){foreground=true;updateFocus();}
    public void pause(){foreground=false;stopEffects();updateFocus();}
    private void updateFocus(){
        if(!foreground || (!musicEnabled()&&!effectsEnabled())){
            if(music!=null && music.isPlaying()) music.pause();
            if(requested) manager.abandonAudioFocus(focusListener);
            hasFocus=requested=false;
            return;
        }
        if(!requested) {
            hasFocus=requested=manager.requestAudioFocus(focusListener,AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
        if(hasFocus && musicEnabled()) startMusic();
    }
    private void volume(){
        float level=duck?.18f:track.equals("table")?.43f:.55f;
        if(music!=null)music.setVolume(level,level);
    }
    private void releaseMusic(){
        if(music!=null)music.release();
        music=null;
    }
    private void startMusic(){
        if(music==null){
            try(AssetFileDescriptor fd=context.getAssets().openFd("audio/"+track+".wav")){
                music=new MediaPlayer();
                music.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
                music.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
                music.setLooping(true);
                volume();
                music.prepare();
            }catch(Exception e){
                Log.e("JoyAudio","Cannot prepare "+track,e);
                releaseMusic();
                return;
            }
        }
        if(!music.isPlaying())music.start();
    }
}
