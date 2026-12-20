package com.songjian.xiangqi;
public final class PuzzleBank {
 public static final String[] NAMES=new String[ClassicData.ROWS.length];
 static {for(int i=0;i<NAMES.length;i++)NAMES[i]=ClassicData.ROWS[i][0];}
 public static int[] board(int index){int[] b=new int[90];int i=0;for(char c:ClassicData.ROWS[index][1].split(" ")[0].toCharArray()){if(c=='/')continue;if(Character.isDigit(c)){i+=c-'0';continue;}int v=0;switch(Character.toLowerCase(c)){case 'k':v=1;break;case 'a':v=2;break;case 'b':case 'e':v=3;break;case 'n':case 'h':v=4;break;case 'r':v=5;break;case 'c':v=6;break;case 'p':v=7;}b[i++]=Character.isUpperCase(c)?v:-v;}return b;}
 public static int[][] solution(int index){String[] tokens=ClassicData.ROWS[index][2].split(";");int[][] out=new int[tokens.length][2];for(int i=0;i<tokens.length;i++){String[] xy=tokens[i].split(",");out[i][0]=Integer.parseInt(xy[0]);out[i][1]=Integer.parseInt(xy[1]);}return out;}
}
