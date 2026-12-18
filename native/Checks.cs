using System;using System.Runtime.InteropServices;using System.IO;using System.Collections.Generic;using System.Linq;
namespace CompassGain {
 public static class Checks {
 static int n;static void T(string name,bool yes){if(!yes)throw new Exception(name);n++;Console.WriteLine("PASS "+name);}
 static bool Eq(double a,double b,double t=1e-8){return Math.Abs(a-b)<t;}
 static List<Shot> Synthetic(Func<int,double> bias, double lateral=0){var t=Eng.Training(new Random(32),200);return t.Select(q=>{var b=new Basis();b.Add(q.X*bias(q.D)-q.Y*lateral,q.Y*bias(q.D)+q.X*lateral,Eng.N());return new Shot{T=q,B=b,Ms=442};}).ToList();}
 public static int Run(){try{
  var gs=new[]{1.13,1.08,.97,.9,.86,.95,1.08,1.12};for(int i=0;i<8;i++){double a=i*Math.PI/4;T("exact anchor "+i,Eq(Eng.Gain(Math.Cos(a),Math.Sin(a),gs),gs[i]));}
  double v0=Eng.Gain(1,1e-7,gs),v1=Eng.Gain(1,-1e-7,gs);T("continuous at 360 degrees",Eq(v0,v1));
  var rnd=new Random(42);var basis=new Basis();double xp=0,yp=0;for(int i=0;i<1000;i++){double x=rnd.NextDouble()*12-6,y=rnd.NextDouble()*12-6;double g=Eng.Gain(x,y,gs);xp+=x*g;yp+=y*g;basis.Add(x,y,Eng.N());}var outp=basis.Replay(gs);T("trace-basis replay equals per-packet live gain",Eq(xp,outp[0])&&Eq(yp,outp[1]));
  var z=new Basis();z.Add(0,0,gs);T("zero motion does not creep",z.x==0&&z.y==0);var mag=new Basis();mag.Add(7,-3,gs);T("unlike per-axis scaling it preserves direction in each packet",Eq(mag.x*(-3)-mag.y*7,0));var sym=new Basis();sym.Add(100,0,gs);sym.Add(-100,0,gs);T("asymmetric round-trip drift is real, not silently corrected",Eq(sym.x,27));
  var s=Synthetic(d=>1);var p=Eng.Choose(s,"Window pointer",.5);T("no bias picks neutral",p.Model=="Neutral"&&p.Gains.All(v=>v==1));var u=Eng.Choose(Synthetic(d=>1.22),"Window pointer",.5);T("global overshoot picks lower uniform gain",u.Model=="Uniform"&&u.Gains.All(g=>g>=.85&&g<.98));
  var bi=Synthetic(d=>d==0?1.23:d==4?.77:1);var pb=Eng.Choose(bi,"Window pointer",.5);T("opposite biases pick signed direction not symmetric",pb.Model=="Eight directions"&&pb.Gains[0]<.98&&pb.Gains[4]>1.02);
  T("uncorrectable lateral direction is left alone",Eng.Choose(Synthetic(d=>1,.55),"Window pointer",.5).Model=="Neutral");T("insufficient samples leave a direction neutral",Eng.Fit(bi.Where(o=>o.T.D!=0||o.T.Rep==1).ToList(),3)[0]==1);
  T("outlying extreme strokes ignored by fitting",Eq(Eng.Estimate(Synthetic(d=>3),4),1));
  var ax=Eng.Choose(Synthetic(d=>1.0+.19*Math.Cos(d*Math.PI/2)),"Window pointer",.5);T("axis-symmetric bias picks shared axis model",ax.Model=="Axis-symmetric");T("bounded singleton direction gain",pb.Gains.All(v=>v>=.85&&v<=1.15));
  T("training includes 6 independent passes and 4 practice shots",s.Count(o=>o.T.Kind=="Practice")==4&&s.Where(o=>o.T.Kind=="Calibrate").GroupBy(o=>o.T.D).All(g=>g.Count()==6));
  var l=Eng.Compare(new Random(7),200);var c=l.Where(o=>o.Kind=="Compare").ToList();T("two exact matched geometries per direction, one each condition",c.Count==32&&c.GroupBy(o=>o.Pair).Count()==16&&c.GroupBy(o=>o.Pair).All(g=>g.Select(o=>o.Candidate).Distinct().Count()==2&&g.Select(o=>o.A).Distinct().Count()==1&&g.Select(o=>o.R).Distinct().Count()==1&&g.Select(o=>o.Rad).Distinct().Count()==1)&&c.GroupBy(o=>o.D).All(g=>g.Count()==4));
  T("ABBA or BAAB; four trials per direction",c[0].Candidate==c[24].Candidate&&c[8].Candidate==c[16].Candidate&&c[0].Candidate!=c[8].Candidate);
  T("practice does not feed comparison scores",l.Count(o=>o.Kind=="Settle")==8);T("both block orders occur across random seeds",Enumerable.Range(0,50).Select(i=>Eng.Compare(new Random(i),200)[0].Candidate).Distinct().Count()==2);
  string f=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString()+".json");try{pb.Write(f);var saved=Profile.Load(f);T("profile round trip",saved.Gains.SequenceEqual(pb.Gains)&&saved.Input==pb.Input);p.Write(f);T("atomic replacement reads new profile",Profile.Load(f).Model=="Neutral");File.WriteAllText(f,"{}");bool rejected=false;try{Profile.Load(f);}catch{rejected=true;}T("malformed profile refused",rejected);}finally{File.Delete(f);}
  var bad=new Profile{Input="Window pointer",Gains=new[]{double.NaN,1,1,1,1,1,1,1}};T("invalid NaN gain refused",!bad.Valid());
  foreach(int h in new int[]{16,24}){int size=h+24;IntPtr mem=Marshal.AllocHGlobal(size);try{Marshal.Copy(new byte[size],0,mem,size);Marshal.WriteInt32(mem,4,size);Marshal.WriteInt32(mem,8,123);Marshal.WriteInt16(mem,h+4,1);Marshal.WriteInt32(mem,h+12,-101);Marshal.WriteInt32(mem,h+16,27);MousePacket mp;
   T("decode "+h+" byte header with signed deltas, device and left-down",MousePacket.Decode(mem,size,h,out mp)&&mp.X==-101&&mp.Y==27&&!mp.Absolute&&mp.Down&&mp.Device.ToInt64()==123);
   Marshal.WriteInt16(mem,h,1);T("absolute packets classified separately "+h,MousePacket.Decode(mem,size,h,out mp)&&mp.Absolute);
   T("truncated packets refused "+h,!MousePacket.Decode(mem,size-1,h,out mp));Marshal.WriteInt32(mem,0,1);T("keyboard packets refused "+h,!MousePacket.Decode(mem,size,h,out mp));
   }finally{Marshal.FreeHGlobal(mem);}}
  Console.WriteLine(n+" checks passed.");return 0;}catch(Exception e){Console.WriteLine("FAIL "+e);return 1;}}
 }
}
