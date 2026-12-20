package com.joytable.offline;
import org.json.JSONObject;
public class ScoreCheck {
    static void check(boolean b){if(!b)throw new AssertionError();}
    public static void main(String[] args) throws Exception{
        String s="{}";
        s=ScoreBook.append(s,"chess1","chess",3,1,"红胜",10);
        s=ScoreBook.append(s,"a","cards",12,4,"地主",20);
        s=ScoreBook.append(s,"b","mahjong",0,4,"流局",30);
        check(ScoreBook.append(s,"a","cards",12,4,"地主",31).equals(s));
        JSONObject all=new JSONObject(s).getJSONObject("all");
        check(all.getLong("points")==15 && all.getInt("games")==3 && all.getInt("even")==1);
        check(all.getInt("best")==2 && all.getInt("streak")==0);
        for(int i=0;i<55;i++)s=ScoreBook.append(s,"m"+i,"mahjong",-1,2,"自摸",40+i);
        check(ScoreBook.append(s,"chess1","chess",-3,1,"悔棋后",110).equals(s));
        JSONObject book=new JSONObject(s);
        check(book.getJSONArray("recent").length()==50);
        check(book.getJSONObject("all").getInt("points")==-40);
        check(book.getJSONObject("mahjong").getInt("losses")==55);
        check(book.getJSONArray("recent").getJSONObject(0).getInt("balance")==-40);
        s=ScoreBook.append(s,"sichuan","mahjong",12,3,"血流成河 · 胡 4 次",111);
        check(new JSONObject(s).getJSONObject("all").getLong("points")==-28);
        check(ScoreBook.append(s,"sichuan","mahjong",12,3,"血流成河",112).equals(s));
        System.out.println("PASS: totals, losses, streaks, replay, zero points, rolling 50");
    }
}
