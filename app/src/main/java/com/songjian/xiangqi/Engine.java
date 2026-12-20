package com.songjian.xiangqi;
import java.util.*;
public class Engine {
 public int[] b=new int[90]; public int turn=1; public final ArrayList<int[]> history=new ArrayList<>();
 public Engine(){reset();}
 public void reset(){Arrays.fill(b,0);int[] row={5,4,3,2,1,2,3,4,5};for(int x=0;x<9;x++){b[x]=-row[x];b[81+x]=row[x];}for(int x:new int[]{1,7}){b[18+x]=-6;b[63+x]=6;}for(int x=0;x<9;x+=2){b[27+x]=-7;b[54+x]=7;}turn=1;history.clear();}
 public void puzzle(int index){b=PuzzleBank.board(index);turn=1;history.clear();}
 boolean raw(int from,int to){if(from==to||b[from]==0||b[from]*b[to]>0)return false;int p=b[from],s=p>0?1:-1,x=from%9,y=from/9,u=to%9,v=to/9,dx=u-x,dy=v-y,a=Math.abs(dx),c=Math.abs(dy),n=0;if(x==u||y==v){int step=x==u?(dy>0?9:-9):(dx>0?1:-1);for(int i=from+step;i!=to;i+=step)if(b[i]!=0)n++;}
 switch(Math.abs(p)){case 1:if(Math.abs(b[to])==1&&x==u&&n==0)return true;return a+c==1&&u>=3&&u<=5&&(s>0?v>=7:v<=2);case 2:return a==1&&c==1&&u>=3&&u<=5&&(s>0?v>=7:v<=2);case 3:return a==2&&c==2&&(s>0?v>=5:v<=4)&&b[(y+dy/2)*9+x+dx/2]==0;case 4:if(a==2&&c==1)return b[y*9+x+dx/2]==0;if(a==1&&c==2)return b[(y+dy/2)*9+x]==0;return false;case 5:return (x==u||y==v)&&n==0;case 6:return (x==u||y==v)&&n==(b[to]==0?0:1);case 7:return (dx==0&&dy==-s)||(dy==0&&a==1&&(s>0?y<=4:y>=5));}return false;}
 public boolean check(int s){int king=-1;for(int i=0;i<90;i++)if(b[i]==s)king=i;if(king<0)return true;for(int i=0;i<90;i++)if(b[i]*s<0&&raw(i,king))return true;return false;}
 public boolean legal(int f,int t,int s){if(b[f]*s<=0||!raw(f,t))return false;int p=b[t];b[t]=b[f];b[f]=0;boolean ok=!check(s);b[f]=b[t];b[t]=p;return ok;}
 public ArrayList<int[]> moves(int s){ArrayList<int[]> r=new ArrayList<>();for(int i=0;i<90;i++)if(b[i]*s>0)for(int j=0;j<90;j++)if(legal(i,j,s))r.add(new int[]{i,j});r.sort((a,c)->Integer.compare(Math.abs(b[c[1]]),Math.abs(b[a[1]])));return r;}
 public boolean move(int f,int t){if(!legal(f,t,turn))return false;history.add(new int[]{f,t,b[t]});b[t]=b[f];b[f]=0;turn=-turn;return true;}
 public void undo(){if(history.isEmpty())return;int[] m=history.remove(history.size()-1);b[m[0]]=b[m[1]];b[m[1]]=m[2];turn=-turn;}
 int score(int side){int[] val={0,100000,120,120,320,650,350,80};int total=0;for(int i=0;i<90;i++)if(b[i]!=0){int p=b[i],s=p>0?1:-1,k=Math.abs(p),v=val[k];if(k==7)v+=(s>0?9-i/9:i/9)*12;total+=s*v;}return total*side;}
 long deadline; boolean expired;
 int search(int side,int depth,int alpha,int beta){if(System.nanoTime()>deadline){expired=true;return score(side);}if(depth==0)return score(side);ArrayList<int[]> ms=moves(side);if(ms.isEmpty())return -200000-depth;for(int[] m:ms){int p=b[m[1]],q=b[m[0]];b[m[1]]=q;b[m[0]]=0;int value=Math.abs(p)==1?200000+depth:-search(-side,depth-1,-beta,-alpha);b[m[0]]=q;b[m[1]]=p;if(expired)return alpha;if(value>alpha)alpha=value;if(alpha>=beta)break;}return alpha;}
 public int[] best(int level){deadline=System.nanoTime()+(level==0?350:level==1?1100:2500)*1000000L;expired=false;ArrayList<int[]> ms=moves(turn);if(ms.isEmpty())return null;int[] best=ms.get(0);for(int depth=1;depth<=(level==0?1:level==1?3:5);depth++){int value=-999999;int[] candidate=best;for(int[] m:ms){int p=b[m[1]],q=b[m[0]];b[m[1]]=q;b[m[0]]=0;int v=Math.abs(p)==1?300000:-search(-turn,depth-1,-999999,999999);b[m[0]]=q;b[m[1]]=p;if(expired)break;if(v>value){value=v;candidate=m;}}if(expired)break;best=candidate;}return best;}
 public Engine copy(){Engine e=new Engine();e.b=b.clone();e.turn=turn;return e;}
}


