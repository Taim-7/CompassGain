using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
namespace CompassGain {
 [DataContract] public sealed class Profile {
  [DataMember] public int Version=1; [DataMember] public string Model="Neutral"; [DataMember] public double Base=0.5;
  [DataMember] public string Input=""; [DataMember] public string Convention="E,SE,S,SW,W,NW,N,NE; screen Y down; raised-cosine scalar";
  [DataMember] public double[] Gains=Enumerable.Repeat(1.0,8).ToArray();
  public bool Valid(){return Version==1 && Gains!=null && Gains.Length==8 && Gains.All(x=>x>=.85&&x<=1.15) && Base>=.125 && Base<=2 && new[]{"Neutral","Uniform","Axis-symmetric","Eight directions"}.Contains(Model) && new[]{"Windows relative raw","Window pointer"}.Contains(Input) && Convention=="E,SE,S,SW,W,NW,N,NE; screen Y down; raised-cosine scalar";}
  public static Profile Load(string f){var info=new FileInfo(f);if(info.Length>32768)throw new InvalidDataException("Profile is too large.");using(var s=File.OpenRead(f)){Profile p=(Profile)new DataContractJsonSerializer(typeof(Profile)).ReadObject(s);if(p==null||!p.Valid())throw new InvalidDataException("Unsupported profile.");return p;}}
  public void Write(string f){if(!Valid())throw new InvalidDataException("Invalid profile.");string tmp=f+"."+Guid.NewGuid().ToString("N")+".tmp";try{using(var s=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write)){new DataContractJsonSerializer(typeof(Profile)).WriteObject(s,this);s.Flush();}if(File.Exists(f))File.Replace(tmp,f,null);else File.Move(tmp,f);}finally{if(File.Exists(tmp))File.Delete(tmp);}}
 }
 public struct MousePacket {
  public int X,Y;public IntPtr Device;public bool Down,Absolute;
  public static bool Decode(IntPtr p,int bytes,int header,out MousePacket m){m=new MousePacket();if(p==IntPtr.Zero||(header!=16&&header!=24)||bytes<header+24||Marshal.ReadInt32(p)!=0)return false;
   int reported=Marshal.ReadInt32(p,4);if(reported<header+24||reported>bytes)return false;
   m.Device=header==24?new IntPtr(Marshal.ReadInt64(p,8)):new IntPtr(Marshal.ReadInt32(p,8));m.Absolute=(Marshal.ReadInt16(p,header)&1)!=0;
   m.Down=(Marshal.ReadInt16(p,header+4)&1)!=0;m.X=Marshal.ReadInt32(p,header+12);m.Y=Marshal.ReadInt32(p,header+16);return true;}
 }
 public sealed class Basis {
  public double[] X=new double[8],Y=new double[8]; public double x,y,Distance;
  public static void Weights(double dx,double dy,out int k,out double w){double a=Math.Atan2(dy,dx)*(4.0/Math.PI);if(a<0)a+=8;int i=(int)Math.Floor(a);k=i&7;w=(1-Math.Cos((a-i)*Math.PI))*.5;}
  public void Add(double dx,double dy,double[] gain){if(dx==0&&dy==0)return;Distance+=Math.Abs(dx)+Math.Abs(dy);int i;double w;Weights(dx,dy,out i,out w);int j=(i+1)&7;X[i]+=dx*(1-w);Y[i]+=dy*(1-w);X[j]+=dx*w;Y[j]+=dy*w;double g=gain[i]*(1-w)+gain[j]*w;x+=dx*g;y+=dy*g;}
  public double[] Replay(double[] g){double dx=0,dy=0;for(int i=0;i<8;i++){dx+=X[i]*g[i];dy+=Y[i]*g[i];}return new[]{dx,dy};}
 }
 public sealed class Trial {
  public int D,Rep,Pair;public double A,R,Rad;public string Kind;public bool Candidate;
  public double X{get{return R*Math.Cos(A);}} public double Y{get{return R*Math.Sin(A);}}
 }
 public sealed class Shot {
  public Trial T;public Basis B;public double Ms,PeakRatio,Path,Onset;
  public double Error {get{return E(B.x,B.y);}}
  public double E(double x,double y){return Math.Sqrt((x-T.X)*(x-T.X)+(y-T.Y)*(y-T.Y));}
  public double Ratio{get{return (B.x*Math.Cos(T.A)+B.y*Math.Sin(T.A))/T.R;}}
  public double Lateral{get{return (-B.x*Math.Sin(T.A)+B.y*Math.Cos(T.A))/T.R;}}
  public bool Useful{get{return Ratio>=.55&&Ratio<=1.65&&Math.Abs(Lateral)<.32;}}
 }
 public static class Eng {
  public static double[] N(){return Enumerable.Repeat(1.0,8).ToArray();}
  public static double Med(IEnumerable<double> vals){var v=vals.OrderBy(i=>i).ToArray();return v.Length==0?0:(v[(v.Length-1)/2]+v[v.Length/2])*.5;}
  public static void Shuffle<T>(List<T>s,Random r){for(int i=s.Count-1;i>0;i--){int j=r.Next(i+1);T e=s[i];s[i]=s[j];s[j]=e;}}
  static Trial Make(Random r,int d,int rep,int pair,string kind,double scale,bool cand){return new Trial{D=d,Rep=rep,Pair=pair,Kind=kind,A=(d+(r.NextDouble()-.5)*.35)*Math.PI/4,R=scale*(.64+r.NextDouble()*.33),Rad=scale*(.054+r.NextDouble()*.040),Candidate=cand};}
  public static List<Trial> Training(Random r,double s){var l=new List<Trial>();for(int rep=-1;rep<6;rep++){var b=Enumerable.Range(0,8).ToList();Shuffle(b,r);foreach(int d in b.Take(rep<0?4:8))l.Add(Make(r,d,rep,-1,rep<0?"Practice":"Calibrate",s,false));}return l;}
  public static List<Trial> Compare(Random r,double s){var l=new List<Trial>();bool first=r.Next(2)==1;var pairs=Enumerable.Range(0,16).Select(i=>Make(r,i%8,i/8,i,"Compare",s,false)).ToArray();
   for(int b=0;b<4;b++){bool c=(b==0||b==3)?first:!first;
    for(int n=0;n<2;n++)l.Add(Make(r,r.Next(8),b,-1,"Settle",s,c));
    var ds=Enumerable.Range(0,8).ToList();Shuffle(ds,r);foreach(int d in ds){var p=pairs[(b<2?0:8)+d];l.Add(new Trial{D=d,Pair=p.Pair,Rep=b,Kind="Compare",A=p.A,R=p.R,Rad=p.Rad,Candidate=c});}
   }return l;}
  public static readonly string[] Names={"Neutral","Uniform","Axis-symmetric","Eight directions"};
  public static double Clamp(double x,double a,double b){return Math.Min(b,Math.Max(a,x));}
  public static double Estimate(IEnumerable<Shot> shots,int min){var s=shots.Where(o=>o.Useful).Select(o=>Math.Log(o.Ratio)).ToArray();if(s.Length<min)return 1;double m=Med(s),mad=Med(s.Select(v=>Math.Abs(v-m)));double noise=1.4826*mad/Math.Sqrt(s.Length);double shrunk=Math.Sign(m)*Math.Max(0, Math.Abs(m)-noise-.009);return Clamp(Math.Exp(-shrunk*s.Length/(s.Length+2.0)),.85,1.15);}
  public static double[] Fit(List<Shot>s,int kind){double[] g=N();if(kind==1){double k=Estimate(s,14);for(int d=0;d<8;d++)g[d]=k;}
   else if(kind==2){double h=Estimate(s.Where(p=>p.T.D==0||p.T.D==4),6),v=Estimate(s.Where(p=>p.T.D==2||p.T.D==6),6);for(int d=0;d<8;d++){double u=Math.Cos(d*Math.PI/4);g[d]=Clamp(u*u*h+(1-u*u)*v,.85,1.15);}}
   else if(kind==3){for(int d=0;d<8;d++)g[d]=Estimate(s.Where(p=>p.T.D==d),4);}return g;}
  public static Profile Choose(List<Shot>s,string inp,double bs){var usable=s.Where(o=>o.T.Kind=="Calibrate").ToList();var losses=new double[4];for(int k=0;k<4;k++){var errs=new List<double>();for(int rep=0;rep<6;rep++){var g=Fit(usable.Where(o=>o.T.Rep!=rep).ToList(),k);foreach(var o in usable.Where(i=>i.T.Rep==rep)){var xy=o.B.Replay(g);errs.Add(Math.Min(1.0,o.E(xy[0],xy[1])/o.T.R));}} losses[k]=errs.Count>0?errs.Average():0;}
   int best=0;for(int k=1;k<4;k++)if(losses[k]+.0015<losses[best]*.96)best=k;return new Profile{Model=Names[best],Gains=Fit(usable,best),Base=bs,Input=inp};}
  public static double Gain(double dx,double dy,double[] g){int i;double w;Basis.Weights(dx,dy,out i,out w);return g[i]*(1-w)+g[(i+1)%8]*w;}
 }
}
