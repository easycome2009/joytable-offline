package com.joytable.offline;

import java.io.*;
import java.util.*;

public final class PolicyCheck {
    public static void main(String[] args) throws Exception {
        long t = System.nanoTime();
        if (!OfflinePolicy.init(args[0], new File(args[1]))) throw new IOException("load failed");
        System.out.println("APK loaded in ms " + (System.nanoTime()-t)/1000000.0);
        if (args[2].equals("stream")) {
            BufferedReader input = new BufferedReader(new InputStreamReader(System.in));
            String packet;
            while ((packet=input.readLine())!=null) {
                if (packet.equals("quit")) break;
                System.out.println(OfflinePolicy.decide(packet));
                System.out.flush();
            }
            return;
        }
        List<Long> times = new ArrayList<>();
        int wrong=0,failed=0;
        try (BufferedReader file = new BufferedReader(new FileReader(args[2]))) {
            String line;
            while ((line=file.readLine())!=null){
                int i=line.indexOf(' ');
                int expected=Integer.parseInt(line.substring(0,i));
                String packet=line.substring(i+1);
                t=System.nanoTime();
                int chosen=OfflinePolicy.decide(packet);
                times.add(System.nanoTime()-t);
                if (chosen<0)failed++;
                if (chosen!=expected) {
                    if (wrong<5)System.out.println("diff row="+times.size()+" expected="+expected+" got="+chosen);
                    wrong++;
                }
            }
        }
        Collections.sort(times);
        int n=times.size();
        System.out.println("decisions="+n+" failed="+failed+" differences="+wrong+" ms p50="+times.get(n/2)/1e6+
            " p95="+times.get(n*95/100)/1e6+" max="+times.get(n-1)/1e6);
        if(failed>0||n!=712)System.exit(1);
    }
}
