using System;
using System.Linq;
using System.Collections.Generic;

namespace CompassGain {
internal static class Checks {
 static void Verify(bool value,string name){if(!value)throw new Exception(name);}
 static double S(double x){x=M.Clip(x,0,1);return x*x*x*(10+x*(-15+6*x));}
 static List<Motion> Recipe(Probe p,double peak,double factor=1,int cadence=8,bool mixed=false){
  var a=new List<Motion>();
  for(int s=0;s<=300;s+=cadence){
   double f=peak*S((s-22)/104d)+(1-peak)*S((s-160)/57d);
   double jitter=mixed?.0025*Math.Sin(s*.27):0;
   a.Add(new Motion(s,p.X*f-p.Y*jitter,p.Y*f+p.X*jitter,(p.X*f-p.Y*jitter)/factor,(p.Y*f+p.X*jitter)/factor));
  }
  return a;
 }
 static List<Sweep> Pattern(Func<int,int,int,double> f,int rounds=4){
  return Plans.Live(new Random(930),rounds).SelectMany(x=>x.Where(p=>!p.Moving)).Select(p=>
   new Sweep("synthetic"){Ok=true,D=p.D,K=p.Range,W=p.Wave,Raw=f(p.D,p.Range,p.Wave),Display=f(p.D,p.Range,p.Wave)}).ToList();
 }
 public static string Run(){
  try{
   var g=new List<string>();var h=Plans.Live(new Random(22),4).SelectMany(x=>x).ToList();
   foreach(int d in new[]{0,1,3,4,5,7}){
    var p=h.First(q=>!q.Moving&&q.D==d&&q.Range==1);
    var o=Phase.Analyze(p,Recipe(p,1.28,.96,8,true),true,true,false,1000,new List<(double,double)>());
    var n=Phase.Analyze(p,Recipe(p,1,1,8,false),true,true,false,1000,new List<(double,double)>());
    Verify(o.Ok&&n.Ok&&Math.Abs(o.Display-1.28)<.022&&Math.Abs(n.Display-1)<.022&&o.Raw>o.Display,"Corrected 28%, diagonal, neutral and raw-equivalent reach: "+d+" "+o.Reason+" "+o.Display+" "+o.Raw+" vs "+n.Reason+" "+n.Display);
    Verify(!Phase.Analyze(p,Recipe(p,1.28,1,38),true,true,false,1000,new List<(double,double)>()).Ok,"Sparse samples abstain");
    Verify(!Phase.Analyze(p,Recipe(p,1.28),true,true,false,1000,new List<(double,double)>{(80,160)}).Ok,"Stall abstains");
    Verify(!Phase.Analyze(p,Recipe(p,1.28),false,true,false,1000,new List<(double,double)>()).Ok,"Miss not fitted");
    Verify(!Phase.Analyze(p,Recipe(p,1.28),true,false,false,1000,new List<(double,double)>()).Ok,"Unverified transport not fitted");
    Verify(!Phase.Analyze(p,Recipe(p,1.28),true,true,true,1000,new List<(double,double)>()).Ok,"Disturbed input not fitted");
    p.Moving=true;Verify(!Phase.Analyze(p,Recipe(p,1.28),true,true,false,1000,new List<(double,double)>()).Ok,"Moving target not fitted");p.Moving=false;
   }
   g.Add("First-sweep classification and exclusion checks");
   foreach(double common in new[]{.52,.73,.97,1.22,1.32}){
    var u=Pattern((d,k,w)=>common*(k==0?.96:1.04)*(1+w*.009));
    Verify(Learn.Evaluate(u,new Map(),3,true).Map.Neutral,"Same movement error in all directions stays neutral");
   }
   var b=Pattern((d,k,w)=>d==0?1.28:d==4?.82:.95);
   Verify(Learn.Evaluate(b,new Map(),0,true).Map.Neutral,"First round does not adjust");
   Verify(Learn.Evaluate(b,new Map(),1,false).Map.Neutral,"Freeze");
   var mm=new Map();
   for(int i=1;i<=3;i++){
    var last=mm;
    mm=Learn.Evaluate(b,mm,i,true).Map;
    Verify(mm.V[0]<last.V[0]&&mm.V[4]>last.V[4],"Repeatable signed update");
    Verify(mm.V.All(x=>x>=.94&&x<=1.06)&&mm.V.Where((x,k)=>Math.Abs(x-last.V[k])>.0120001).Count()==0,"Bounded slow update");
    Verify(Math.Abs(mm.V.Average()-1)<1e-10,"No overall scale change");
   }
   var unsettled=Pattern((d,k,w)=>d==1?(w%2==0?1.27:.79):1);
   Verify(Learn.Evaluate(unsettled,new Map(),3,true).Map.Neutral,"Sign disagreement abstains");
   for(int r=0;r<40;r++){
    var gen=new Random(1000+r);
    Verify(Learn.Evaluate(Pattern((d,k,w)=>.86+.104*gen.NextDouble()),new Map(),3,true).Map.Neutral,"Jitter-only run abstains");
   }
   double area=Enumerable.Range(0,3600).Average(i=>mm.Gain(i*Math.PI/1800));
   Verify(Math.Abs(area-1)<1e-10&&Math.Abs(mm.Gain(-1e-6)-mm.Gain(1e-6))<1e-5,"Continuous mean-normalized heading");
   g.Add("Common short/long examples, no drift in the all-angle mean, stable signed/diagonal changes, repeat and freeze guards, 40 seeded noise-only runs");
   var c=Plans.Compare(new Random(78),true).SelectMany(x=>x).GroupBy(x=>x.Id).ToArray();
   Verify(c.Length==24&&c.All(p=>p.Count()==2&&p.Count(x=>x.On)==1&&p.Select(x=>x.X).Distinct().Count()==1&&p.Select(x=>x.Y).Distinct().Count()==1),"Matched, hidden comparison structure");
   var r1=Result.From(c.SelectMany(p=>p.Select(o=>new Score{Probe=o,Hit=o.On||o.Id!=15,Time=o.On?410:530,Misses=o.On?0:1})));
   Verify(r1.Verdict=="Promising here"&&r1.Ah==23&&r1.Bh==24&&r1.A>585,"Timeout and miss accounting");
   var r2=Result.From(c.SelectMany(p=>p.Select(o=>new Score{Probe=o,Hit=!o.On||o.Id%2==0,Time=o.On?350:530})));
   Verify(r2.Verdict=="Keep baseline","Fast hits cannot hide lost accuracy");
   g.Add("Balanced geometry, misses and timeouts, accuracy guard");
   return "PASS\n"+string.Join("\n",g)+"\nSynthetic outcomes do not establish human performance.";
  }catch(Exception e){return "FAIL\n"+e;}
 }
}
}
