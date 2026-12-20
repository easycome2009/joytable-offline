package com.joytable.offline;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** A single atomic, app-private snapshot shared by the WebView and Xiangqi. */
public final class ScoreBook {
    private static final String KEY = "score-v1";
    private static final int KEEP = 50;
    private ScoreBook() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("joy-scores", Context.MODE_PRIVATE);
    }

    public static synchronized String read(Context c) {
        return prefs(c).getString(KEY, "{}");
    }

    public static synchronized long total(Context c) {
        try {
            JSONObject all = new JSONObject(read(c)).optJSONObject("all");
            return all == null ? 0 : all.optLong("points");
        } catch (JSONException e) {
            return 0;
        }
    }

    public static synchronized String record(Context c, String id, String game, int delta,
                                             int level, String detail) {
        try {
            String previous = read(c);
            String updated = append(previous,id,game,delta,level,detail,System.currentTimeMillis());
            if (!previous.equals(updated) && !prefs(c).edit().putString(KEY,updated).commit())
                return "";
            return updated;
        } catch (JSONException | IllegalArgumentException e) {
            return "";
        }
    }

    static String append(String previous,String id,String game,int delta,int level,String detail,long time)
            throws JSONException {
        if (id==null || id.isEmpty() || id.length()>90 || detail==null || detail.length()>100 ||
            level<0 || level>4 || !("mahjong".equals(game)||"cards".equals(game)||"chess".equals(game)) ||
            Math.abs((long)delta)>98304 || (("chess".equals(game) && Math.abs(delta)>3) || ("mahjong".equals(game) && Math.abs(delta)>512)))
            throw new IllegalArgumentException("invalid round");
        JSONObject book = new JSONObject(previous);
        JSONArray history = book.optJSONArray("recent");
        if (history==null) history=new JSONArray();
        JSONObject section=book.optJSONObject(game);
        if (section!=null && id.equals(section.optString("last"))) return previous;
        for (int i=0;i<history.length();i++)
            if (id.equals(history.getJSONObject(i).getString("id"))) return previous;
        for (String key : new String[]{"all", game}) {
            JSONObject stat=book.optJSONObject(key);
            if (stat==null) stat=new JSONObject();
            int streak=delta>0 ? stat.optInt("streak")+1 : 0;
            String result=delta>0?"wins":delta<0?"losses":"even";
            stat.put("last",id).put("points",stat.optLong("points")+delta)
                .put("games",stat.optInt("games")+1).put(result,stat.optInt(result)+1)
                .put("streak",streak).put("best",Math.max(streak,stat.optInt("best")));
            book.put(key,stat);
        }
        JSONArray next=new JSONArray();
        next.put(new JSONObject().put("id",id).put("game",game).put("delta",delta)
            .put("level",level).put("detail",detail).put("time",time)
            .put("balance",book.getJSONObject("all").getLong("points")));
        for(int i=0;i<Math.min(KEEP-1,history.length());i++)next.put(history.get(i));
        return book.put("recent",next).toString();
    }
}
