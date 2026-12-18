using System;
using System.Linq;
using System.Collections.Generic;

namespace CompassGain {
internal static class M {
 public const double Rad=Math.PI/180;
 public static double Clip(double x,double a,double b)=>Math.Min(b,Math.Max(a,x));
 public static double Med(IEnumerable<double> s){var a=s.OrderBy(x=>x).ToArray();return a.Length==0?0:(a[(a.Length-1)/2]+a[a.Length/2])/2;}
 public static double Norm(double a)=>((a+180)%360+360)%360-180;
 public static void Shuffle<T>(IList<T> a,Random r){for(int i=a.Count-1;i>0;i--){int j=r.Next(i+1);T x=a[j];a[j]=a[i];a[i]=x;}}
}
internal sealed class Probe {
 public int Id,D,Range,Wave;public double X,Y,Dist,Radius,Wait;
 public bool On,Moving;
 public Probe Copy()=>(Probe)MemberwiseClone();
}
internal static class Plans {
 static Probe Spot(Random r,int id,int d,int k,int w){
  double a=(d+(r.NextDouble()-.5)*.20)*Math.PI/4,l=(k==0?8.0:14.0)*(1+(r.NextDouble()-.5)*.07);
  return new Probe{Id=id,D=d,Range=k,Wave=w,X=Math.Cos(a)*l,Y=Math.Sin(a)*l,Dist=l,Radius=k==0?.94:1.16,Wait=220+r.Next(170)};
 }
 public static Probe[][] Live(Random r,int waves){
  return Enumerable.Range(0,waves).Select(w=>{
   var a=Enumerable.Range(0,16).Select(i=>Spot(r,16*w+i,i%8,i/8,w)).ToList();M.Shuffle(a,r);
   var b=Spot(r,1000+w,7,1,w);b.Moving=true;b.Radius=1.65;
   a.Insert(7,b);return a.ToArray();
  }).ToArray();
 }
 public static Probe[][] Compare(Random r,bool swap){
  var a=new[]{new List<Probe>(),new List<Probe>()};
  for(int d=0;d<8;d++)for(int k=0;k<3;k++){int g=(d+k)&1;a[g].Add(Spot(r,d*3+k,d,(k+d/2)&1,g));}
  return Enumerable.Range(0,4).Select(w=>{var b=a[w/2].Select(x=>x.Copy()).ToArray();M.Shuffle(b,r);
   foreach(var p in b){p.Wave=w;p.On=(w==0||w==3)?swap:!swap;}return b;}).ToArray();
 }
}
internal struct Motion {
 public double T,X,Y,Rx,Ry;
 public bool Held;
 public Motion(double t,double x,double y,double rx,double ry,bool h=false){T=t;X=x;Y=y;Rx=rx;Ry=ry;Held=h;}
}
internal sealed class Sweep {
 public bool Ok; public string Reason;public int D,K,W;
 public double Raw,Display,Time;
 public Sweep(string reason){Reason=reason;}
}
internal static class Phase {
 struct Pt {public double T,R,L,Raw;public bool Held;}
 struct Boundary {public int From,To;public bool Ok;}
 static double Err(Pt p)=>Math.Sqrt((p.R-1)*(p.R-1)+p.L*p.L);
 static Boundary Read(List<Pt> a,int window){
  var v=new double[a.Count];
  for(int i=0;i<a.Count;i++){
   int l=i,h=i;while(l>0&&a[i].T-a[l].T<window)l--;while(h<a.Count-1&&a[h].T-a[i].T<window)h++;
   double t=a[h].T-a[l].T;v[i]=t>0&&t<=Math.Max(48,window*5)?(a[h].R-a[l].R)/t:double.NaN;
  }
  int start=-1,peak=-1,low=-1;double max=0;bool found=false;
  for(int i=1;i<a.Count-1;i++){
   if(a[i].T<10||double.IsNaN(v[i]))continue;
   if(start<0&&a[i].R>.025&&v[i]>.00045)start=i;
   if(start<0)continue;
   if(v[i]>max){max=v[i];peak=i;}
   if(peak>=0&&a[i].R>=.34&&a[i].T-a[peak].T>=10&&v[i]<max*.66){found=true;break;}
  }
  if(!found||peak<2||max<.001)return new Boundary();
  int hi=peak;var end=a[a.Count-1];
  for(int i=peak+1;i<a.Count;i++){
   if(a[i].R>a[hi].R)hi=i;
   var x=a[i];var p=a[hi];
   if(i>hi&&x.T-p.T>=12&&p.R>=1.015&&p.R-x.R>=.035&&Err(x)<Err(p)-.012)return new Boundary{Ok=true,From=start,To=hi};
   if(i>=a.Count-2||i<=peak+1||double.IsNaN(v[i])||x.R<.36)continue;
   if(v[i]>max*.27||v[i]<-max*.09){low=-1;continue;}
   if(low<0)low=i;if(x.T-a[low].T<11)continue;
   int k=(i+low)/2;var q=a[k];
   if(q.R<.978&&x.R-a[low].R<.013&&end.T-x.T>=20&&end.R-q.R>=.031&&Err(end)<Err(q)-.019)
    return new Boundary{Ok=true,From=start,To=k};
   for(int j=i+2;j<a.Count&&a[j].T-x.T<145;j++)
    if(q.R<.982&&a[j].T-x.T>=12&&a[j].R-x.R>=.032&&Err(a[j])<Err(x)-.014&&v[j]>Math.Max(.00034,max*.085))
     return new Boundary{Ok=true,From=start,To=k};
   if(end.T-a[low].T>=23&&Math.Abs(end.R-x.R)<=.018&&Math.Abs(end.L-x.L)<=.025){
    bool stable=true;
    for(int j=low;j<a.Count;j++)if(Math.Abs(a[j].R-end.R)>=.022||Math.Abs(a[j].L-end.L)>=.026){stable=false;break;}
    if(stable)return new Boundary{Ok=true,From=start,To=low};
   }
  }
  return new Boundary();
 }
 public static Sweep Analyze(Probe target,List<Motion> input,bool hit,bool raw,bool disrupted,int counts,List<(double,double)> stalls){
  if(target.Moving)return new Sweep("Moving beacon");
  if(!raw||disrupted||!hit)return new Sweep(!raw?"Unverified input":disrupted?"Interrupted or wrong click":"No confirmed hit");
  if(input.Count<8||counts<12)return new Sweep("Too few reports");
  var a=new List<Pt>();var c=target.X/target.Dist;var s=target.Y/target.Dist;
  foreach(var p in input){
   if(a.Count>0&&p.T<a[a.Count-1].T)return new Sweep("Unordered reports");
   var q=new Pt{T=p.T,R=(c*p.X+s*p.Y)/target.Dist,L=(-s*p.X+c*p.Y)/target.Dist,Raw=(c*p.Rx+s*p.Ry)/target.Dist,Held=p.Held};
   if(a.Count>0&&p.T==a[a.Count-1].T){q.Held=q.Held&&a[a.Count-1].Held;a[a.Count-1]=q;}else a.Add(q);
  }
  if(a.Count<8||a[a.Count-1].T<55)return new Sweep("Too short to separate");
  var b=Read(a,8);var d=Read(a,16);
  if(!b.Ok||!d.Ok)return new Sweep("First sweep unclear");
  var x=a[b.To];var y=a[d.To];int l=Math.Min(b.To,d.To),h=Math.Max(b.To,d.To);
  if(Math.Abs(x.T-y.T)>20||Math.Abs(x.R-y.R)>.045||Math.Abs((x.L+y.L)/2)>.15)return new Sweep("First sweep unclear");
  int lo=Math.Max(0,Math.Min(b.From,d.From)-1);
  if(a.Skip(lo).Take(h-lo+1).Count(p=>!p.Held)<6)return new Sweep("Too few distinct real reports");
  if(stalls.Any(z=>z.Item1<=Math.Max(x.T,y.T)+20&&z.Item2>=Math.Min(x.T,y.T)-28))return new Sweep("Stall during sweep");
  for(int i=Math.Max(1,l-3);i<=Math.Min(h+3,a.Count-1);i++)if(a[i].T-a[i-1].T>24)return new Sweep("Gap during sweep");
  Pt? prev=null;foreach(var p in a.Where(p=>!p.Held)){
   if(prev.HasValue){var q=prev.Value;double e=p.R-q.R,f=p.L-q.L;
    if(q.T<=Math.Max(x.T,y.T)+22&&p.T>=Math.Min(x.T,y.T)-28&&p.T-q.T>24&&Math.Sqrt(e*e+f*f)>.055)return new Sweep("Sparse real movement reports");}
   prev=p;
  }
  double reach=(x.R+y.R)/2,rr=(x.Raw+y.Raw)/2;
  if(reach<.36||reach>1.65||rr<.33||rr>1.77)return new Sweep("Unreliable sweep length");
  return new Sweep("Readable"){Ok=true,D=target.D,K=target.Range,W=target.Wave,Raw=rr,Display=reach,Time=(x.T+y.T)/2};
 }
}
internal sealed class Map {
 public double[] V=Enumerable.Repeat(1d,8).ToArray();
 public bool Neutral=>V.All(x=>Math.Abs(x-1)<.0001);
 public Map Copy()=>new Map{V=(double[])V.Clone()};
 public double Gain(double h){
  double a=((h*4/Math.PI)%8+8)%8;int i=(int)a;double k=(1-Math.Cos(Math.PI*(a-i)))/2;
  return V[i]*(1-k)+V[(i+1)%8]*k;
 }
}
internal sealed class Heading {
 double x,y,last=-1000;
 public void Reset(){x=0;y=0;last=-1000;}
 public double Gain(Map m,double dx,double dy,double t){
  double q=Math.Sqrt(dx*dx+dy*dy),h=Math.Sqrt(x*x+y*y);
  if(q==0)return 1;
  if(h==0||t-last>38||x*dx+y*dy<-.6*h*q){x=dx;y=dy;}
  else{double k=Math.Exp(-q/.20);x=x*k+dx;y=y*k+dy;}
  last=t;return m.Gain(Math.Atan2(y,x));
 }
}
internal sealed class Fit {
 public Map Map;public string State;public int Readable,Covered;
 public double[] Relative=new double[8];public bool[] ByDirection=new bool[8];
}
internal static class Learn {
 static bool Covered(Sweep[] a)=>a.Length>=4&&a.Select(x=>x.W).Distinct().Count()>=2&&a.Select(x=>x.K).Distinct().Count()==2;
 public static Fit Evaluate(IEnumerable<Sweep> all,Map previous,int wave,bool change){
  var a=all.Where(s=>s.Ok&&s.W>=Math.Max(0,wave-2)&&s.W<=wave).ToArray();
  var dirs=Enumerable.Range(0,8).Select(d=>a.Where(s=>s.D==d).ToArray()).ToArray();
  var ws=a.Select(s=>s.W).Distinct().OrderBy(w=>w).ToArray();
  var f=new Fit{Map=previous.Copy(),Readable=a.Length,Covered=dirs.Count(Covered),State="Collecting clear sweeps"};
  if(a.Length<24||ws.Length<2)return f;
  if(f.Covered<6||new[]{0,1}.Any(k=>a.Count(s=>s.K==k)<10)){f.State="More directions need clear sweeps";return f;}
  var reference=ws.Select(w=>new[]{0,1}.Select(k=>M.Med(a.Where(z=>z.W==w&&z.K==k).Select(z=>Math.Log(z.Raw)))).ToArray()).ToArray();
  var effect=new double[8];bool differs=false;
  for(int d=0;d<8;d++){
   if(!Covered(dirs[d]))continue;
   f.ByDirection[d]=true;
   var z=ws.Select((w,i)=>dirs[d].Where(s=>s.W==w).Select(s=>Math.Log(s.Raw)-reference[i][s.K]).ToArray())
     .Where(s=>s.Length>0).Select(s=>M.Med(s)).ToArray();
   double e=M.Med(z);int side=Math.Sign(e);f.Relative[d]=Math.Exp(e)-1;
   if(side==0||z.Count(v=>Math.Sign(v)==side&&Math.Abs(v)>.032)<2||z.Any(v=>Math.Sign(v)!=side&&Math.Abs(v)>.032)||M.Med(z.Select(v=>Math.Abs(v-e)))>.042)continue;
   effect[d]=-side*.42*Math.Max(0,Math.Abs(e)-.045);differs|=Math.Abs(effect[d])>.006;
  }
  if(!differs){f.State="No repeatable directional change";return f;}
  if(!change){f.State="Adjustment frozen";return f;}
  var next=Project(effect,previous.V);
  if(!next.Where((v,i)=>Math.Abs(v-previous.V[i])>.0015).Any()){f.State="Directional profile stable";return f;}
  f.Map=new Map{V=next};f.State="Direction adjustment applied";return f;
 }
 public static double[] Project(double[] effect,double[] p){
  double[] lo=p.Select(v=>Math.Max(.94,v-.012)).ToArray(),hi=p.Select(v=>Math.Min(1.06,v+.012)).ToArray();
  double a=-2,b=2;
  for(int i=0;i<50;i++){double m=(a+b)/2;if(effect.Select((v,k)=>M.Clip(1+v+m,lo[k],hi[k])).Average()>1)b=m;else a=m;}
  double[] y=effect.Select((v,k)=>M.Clip(1+v+(a+b)/2,lo[k],hi[k])).ToArray();double kx=1;
  for(int i=0;i<4;i++){double x=p[i]-p[i+4],z=y[i]-y[i+4];if(z>.076)kx=Math.Min(kx,(.076-x)/(z-x));if(z<-.076)kx=Math.Min(kx,(-.076-x)/(z-x));}
  return p.Select((v,k)=>v+(y[k]-v)*kx).ToArray();
 }
}
internal sealed class Score {
 public Probe Probe;public bool Hit;public double Time;public int Misses;
}
internal sealed class Result {
 public int N,Ah,Bh,Am,Bm,Wins;
 public double A,B;
 public string Verdict;
 public static Result From(IEnumerable<Score> rows){
  var g=rows.GroupBy(x=>x.Probe.Id).ToArray();
  if(g.Length!=24||g.Any(x=>x.Count()!=2||x.Count(y=>y.Probe.On)!=1))return new Result{Verdict="Incomplete comparison"};
  var r=new Result{N=24};
  foreach(var s in g){
   var a=s.First(x=>!x.Probe.On);var b=s.First(x=>x.Probe.On);
   double x=a.Hit?M.Clip(a.Time,0,2500):2500,y=b.Hit?M.Clip(b.Time,0,2500):2500;
   r.A+=x/24;r.B+=y/24;r.Ah+=a.Hit?1:0;r.Bh+=b.Hit?1:0;r.Am+=a.Misses;r.Bm+=b.Misses;r.Wins+=y<x?1:0;
  }
  double margin=Math.Max(20,.05*r.A);
  r.Verdict=r.Bh>=17&&r.Bh>=r.Ah-1&&r.Bm<=r.Am+3&&r.A-r.B>=margin?"Promising here":
   r.B-r.A>=margin||r.Bh<r.Ah-1?"Keep baseline":"No clear winner";
  return r;
 }
}
}
