using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;

namespace CompassGain {
internal struct V3 {
 public double X,Y,Z;
 public V3(double x,double y,double z){X=x;Y=y;Z=z;}
}
internal sealed class Camera {
 public double X,Y=1.62,Z,Yaw,Pitch;
 public V3 Relative(V3 p){
  double r=Yaw*M.Rad,t=Pitch*M.Rad,c=Math.Cos(r),s=Math.Sin(r),q=Math.Cos(t),v=Math.Sin(t);
  double x=p.X-X,y=p.Y-Y,z=p.Z-Z;
  return new V3(x*c-z*s, x*s*v+y*q+z*c*v,x*s*q-y*v+z*c*q);
 }
 public V3 World(double yaw,double pitch,double d){
  var a=yaw*M.Rad;var b=pitch*M.Rad;
  return new V3(X+d*Math.Sin(a)*Math.Cos(b),Y-d*Math.Sin(b),Z+d*Math.Cos(a)*Math.Cos(b));
 }
}
internal static class Scene {
 static readonly Color Ink=Color.FromArgb(6,20,30), Mint=Color.FromArgb(103,239,218),Gold=Color.FromArgb(247,186,108);
 static readonly Color Hot=Color.FromArgb(240,145,149),Gray=Color.FromArgb(158,189,196),White=Color.FromArgb(238,249,248);
 static readonly Font Little=new Font("Segoe UI",9,FontStyle.Bold), Label=new Font("Segoe UI",11,FontStyle.Bold), Big=new Font("Segoe UI",21,FontStyle.Bold);
 const double Vertical=76;
 public static double Focal(int h)=>h*.5/Math.Tan(Vertical*.5*M.Rad);
 public static PointF Project(V3 a,int w,int h){
  if(a.Z<.13)return new PointF(float.NaN,float.NaN);
  return new PointF((float)(w*.5+Focal(h)*a.X/a.Z),(float)(h*.5-Focal(h)*a.Y/a.Z));
 }
 public static (PointF,float) Spot(Camera c,V3 p,double radius,int w,int h){
  var a=c.Relative(p);var pt=Project(a,w,h);
  return (pt,(float)Math.Min(103,Focal(h)*Math.Tan(radius*M.Rad)*(10/a.Z)));
 }
 public static bool Hits(Camera c,V3 p,double radius,int w,int h){
  var (q,r)=Spot(c,p,radius,w,h);
  return r>0&&!float.IsNaN(q.X)&&(q.X-w*.5)*(q.X-w*.5)+(q.Y-h*.5)*(q.Y-h*.5)<=r*r;
 }
 static Color Alpha(Color a,int v)=>Color.FromArgb(v,a);
 static void Line(Graphics g,PointF a,PointF b,Color c,float width=1){
  using(var pen=new Pen(c,width))g.DrawLine(pen,a,b);
 }
 static void Fill(Graphics g,RectangleF r,Color c){using(var b=new SolidBrush(c))g.FillRectangle(b,r);}
 public static void Say(Graphics g,string s,Font f,Color c,float x,float y){
  using(var b=new SolidBrush(c))g.DrawString(s,f,b,new PointF(x,y));
 }
 static void Edge(Graphics g,Camera c,int w,int h,V3 p,V3 q,Color col,float width=1){
  var a=c.Relative(p);var b=c.Relative(q);if(a.Z<.31&&b.Z<.31)return;
  V3 Trim(V3 x,V3 y){double k=(.31-x.Z)/(y.Z-x.Z);return new V3(x.X+(y.X-x.X)*k,x.Y+(y.Y-x.Y)*k,.31);}
  if(a.Z<.31)a=Trim(a,b);if(b.Z<.31)b=Trim(b,a);
  Line(g,Project(a,w,h),Project(b,w,h),col,width);
 }
 static void Poly(Graphics g,Camera c,int w,int h,Color fill,Color line,params V3[] p){
  var a=Array.ConvertAll(p,q=>Project(c.Relative(q),w,h));
  if(Array.Exists(a,q=>float.IsNaN(q.X)))return;
  using(var b=new SolidBrush(fill))g.FillPolygon(b,a);
  using(var b=new Pen(line,1))g.DrawPolygon(b,a);
 }
 public static void Draw(Graphics g,int w,int h,Camera c,V3? target,double radius,bool moving, string status,string detail,int score,int streak,string block,bool cross,double now,double until=0,int flash=0){
  if(w<4||h<4)return;
  g.SmoothingMode=SmoothingMode.AntiAlias;g.Clear(Ink);
  var horizon=(float)(h*.51-Math.Tan(c.Pitch*M.Rad)*Focal(h));
  float n=(float)M.Clip(horizon,-h,h*2);
  using(var sky=new LinearGradientBrush(new Rectangle(0,0,w,h),Color.FromArgb(8,26,40),Color.FromArgb(51,89,107),90f))g.FillRectangle(sky,0,0,w,h);
  if(n<h){
   using(var ground=new LinearGradientBrush(new Rectangle(0,(int)n,w,Math.Max(2,h-(int)n)),Color.FromArgb(32,60,68),Color.FromArgb(7,20,31),90f))g.FillRectangle(ground,0,Math.Max(0,n),w,h-Math.Max(0,n));
  }
  for(int i=-18;i<=18;i+=2){
   Color k=i==0?Color.FromArgb(71,123,131):i%6==0?Color.FromArgb(50,87,96):Color.FromArgb(36,63,75);
   Edge(g,c,w,h,new V3(-18,0,i),new V3(18,0,i),k,.9f);Edge(g,c,w,h,new V3(i,0,-18),new V3(i,0,18),k,.9f);
  }
  // Abstract instrument bay; no weapon models or real-world training assets.
  var wall=Color.FromArgb(20,47,62);var dim=Color.FromArgb(70,114,122);
  foreach(int side in new[]{-1,1}){
   Poly(g,c,w,h,wall,dim,new V3(side*18,0,-18),new V3(side*18,0,18),new V3(side*18,2.7,18),new V3(side*18,2.7,-18));
   for(int i=-16;i<=16;i+=4)Edge(g,c,w,h,new V3(side*17.97,.05,i),new V3(side*17.97,2.7,i),dim);
   Edge(g,c,w,h,new V3(side*17.95,.78,-18),new V3(side*17.95,.78,18),Color.FromArgb(71,155,145),2);
   Edge(g,c,w,h,new V3(-18,.75,side*18),new V3(18,.75,side*18),Color.FromArgb(137,104,77),1.5f);
  }
  var pylons=new List<V3>{new V3(-5,0,9),new V3(5,0,9),new V3(-9,0,2),new V3(9,0,2),new V3(-5,0,-9),new V3(5,0,-9),new V3(-11,0,-7),new V3(11,0,-7)};
  pylons.Sort((a,b)=>c.Relative(b).Z.CompareTo(c.Relative(a).Z));
  foreach(var p in pylons){
   double x=p.X,z=p.Z,t=Math.Abs(x)==5?4.1:2.9;
   Color a=Math.Abs(x)==5?Color.FromArgb(213,153,92):Color.FromArgb(74,172,162);
   Poly(g,c,w,h,Color.FromArgb(18,42,58),dim,new V3(x-.42,0,z),new V3(x+.42,0,z),new V3(x+.42,t,z),new V3(x-.42,t,z));
   Poly(g,c,w,h,Color.FromArgb(12,32,46),dim,new V3(x+.42,0,z),new V3(x+.42,0,z+.55),new V3(x+.42,t,z+.55),new V3(x+.42,t,z));
   Edge(g,c,w,h,new V3(x-.26,.45,z-.01),new V3(x-.26,t-.26,z-.01),a,2);
   Edge(g,c,w,h,new V3(x-.25,t-.26,z-.01),new V3(x+.28,t-.26,z-.01),a,3);
  }
  Poly(g,c,w,h,Color.FromArgb(21,49,59),Color.FromArgb(184,130,83),new V3(-4.55,3.63,9),new V3(4.55,3.63,9),new V3(4.55,4.04,9),new V3(-4.55,4.04,9));
  var top=Project(c.Relative(new V3(0,3.95,8.9)),w,h);if(!float.IsNaN(top.X)&&w>600)Say(g,"S I G N A L    Y A R D",Little,Gold,top.X-65,top.Y);
  if(target.HasValue){
   var (p,r)=Spot(c,target.Value,radius,w,h);
   if(!float.IsNaN(p.X)&&r>0&&r<w){
    var col=moving?Mint:Gold;var u=p.X;var v=p.Y;float rim=Math.Max(2,r);
    for(int i=5;i>=1;i--){using(var b=new SolidBrush(Alpha(col,6+i)))g.FillEllipse(b,u-rim*(1+i*.28f),v-rim*(1+i*.28f),2*rim*(1+i*.28f),2*rim*(1+i*.28f));}
    var hex=new PointF[6];for(int i=0;i<6;i++)hex[i]=new PointF(u+(float)Math.Cos(i*Math.PI/3)*rim*1.48f,v+(float)Math.Sin(i*Math.PI/3)*rim*1.48f);
    using(var b=new SolidBrush(Color.FromArgb(17,34,51)))g.FillPolygon(b,hex);
    using(var b=new Pen(Alpha(col,150),1))g.DrawPolygon(b,hex);
    using(var b=new SolidBrush(Alpha(col,93)))g.FillEllipse(b,u-r,v-r,2*r,2*r);
    using(var b=new Pen(col,2))g.DrawEllipse(b,u-r,v-r,2*r,2*r);
    using(var b=new SolidBrush(col))g.FillEllipse(b,u-1.5f,v-1.5f,3,3);
   }
  }
  if(cross){
   var u=w*.5f;var v=h*.5f;var col=flash!=0&&now<until?(flash==1?Mint:Hot):White;
   if(flash!=0&&now<until){float f=(float)(1-M.Clip((until-now)/230,0,1));using(var pen=new Pen(Alpha(col,150),1.6f))g.DrawEllipse(pen,u-14-10*f,v-14-10*f,28+20*f,28+20*f);}
   Line(g,new PointF(u-12,v),new PointF(u-5,v),col,1.4f);Line(g,new PointF(u+5,v),new PointF(u+12,v),col,1.4f);
   Line(g,new PointF(u,v-12),new PointF(u,v-5),col,1.4f);Line(g,new PointF(u,v+5),new PointF(u,v+12),col,1.4f);
   Fill(g,new RectangleF(u-1,v-1,2,2),col);
  }
  if(cross&&w>650){
   float a=w-133,b=h-60;
   var meter=new[]{new PointF(a-31,b+41),new PointF(a-29,b+13),new PointF(a-16,b-4),new PointF(a+17,b-4),new PointF(a+33,b+13),new PointF(a+34,b+41)};
   using(var fill=new SolidBrush(Color.FromArgb(20,44,57)))g.FillPolygon(fill,meter);
   using(var rim=new Pen(Color.FromArgb(72,119,125),1.3f))g.DrawPolygon(rim,meter);
   Fill(g,new RectangleF(a-16,b+10,34,14),Color.FromArgb(8,28,42));
   var led=now<until&&flash!=0?(flash>0?Mint:Hot):Gold;
   for(int i=0;i<3;i++)Fill(g,new RectangleF(a-12+10*i,b+15,7,3),Alpha(led,110+65*i));
  }
  if(block!=null){
   Fill(g,new RectangleF(19,17,w-38,56),Alpha(Ink,217));
   Say(g,block,Little,Mint,32,24);Say(g,"SCORE  "+score.ToString("00000"),Label,White,32,43);
   Say(g,"STREAK  "+streak,Label,White,Math.Max(140,w-145),42);
   Fill(g,new RectangleF(19,h-59,w-38,42),Alpha(Ink,217));
   Say(g,status,Label,White,31,h-52);
   if(w>665)Say(g,detail,Little,Gray,Math.Max(310,w-370),h-47);
  }
 }
}
}
