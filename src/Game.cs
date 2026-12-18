using System;
using System.IO;
using System.Linq;
using System.Globalization;
using System.Collections.Generic;
using System.Drawing;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace CompassGain {
internal sealed class Stage : Panel {
 protected override bool IsInputKey(Keys keyData){var k=keyData&Keys.KeyCode;return k==Keys.Up||k==Keys.Down||k==Keys.Left||k==Keys.Right||k==Keys.Escape||base.IsInputKey(keyData);}
 public Stage(){SetStyle(ControlStyles.OptimizedDoubleBuffer|ControlStyles.AllPaintingInWmPaint|ControlStyles.UserPaint,true);TabStop=true;}
}
internal sealed class Game : Form {
 [StructLayout(LayoutKind.Sequential)] struct Device {public ushort Page,Use;public uint Flags;public IntPtr Window;}
 [StructLayout(LayoutKind.Sequential)] struct Header {public uint Kind,Size;public IntPtr DeviceId,Param;}
 [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterRawInputDevices(Device[] d,uint n,uint bytes);
 [DllImport("user32.dll",SetLastError=true)] static extern uint GetRawInputData(IntPtr h,uint cmd,IntPtr p,ref uint size,uint head);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 static bool Windows=>Environment.OSVersion.Platform==PlatformID.Win32NT;
 static readonly uint HeaderSize=(uint)Marshal.SizeOf(typeof(Header));
 readonly IntPtr packet=Marshal.AllocHGlobal(256);
 readonly Stopwatch watch=Stopwatch.StartNew();
 readonly Random random=new Random();
 readonly Timer pulse=new Timer{Interval=12};
 readonly Stage stage=new Stage{Dock=DockStyle.Fill,AccessibleName="First-person beacons"};
 readonly Panel card=new Panel();
 readonly FlowLayoutPanel menu=new FlowLayoutPanel{FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true};
 readonly Color Ink=Color.FromArgb(12,26,38),PanelInk=Color.FromArgb(18,39,54),Ivory=Color.FromArgb(240,249,248),Mint=Color.FromArgb(139,222,209),Amber=Color.FromArgb(244,182,102);
 readonly Font body=new Font("Segoe UI",10),headline=new Font("Segoe UI",27,FontStyle.Bold),tiny=new Font("Segoe UI",9,FontStyle.Bold);
 readonly Camera cam=new Camera();
 readonly Heading heading=new Heading();
 readonly List<Motion> track=new List<Motion>();
 readonly List<(double,double)> gaps=new List<(double,double)>();
 readonly List<Sweep> evidence=new List<Sweep>();
 readonly List<Score> paired=new List<Score>();
 readonly List<string> history=new List<string>();
 readonly Stack<Map> undo=new Stack<Map>();
 readonly HashSet<Keys> keys=new HashSet<Keys>();
 readonly string profilePath;
 readonly bool smoke;
 Rectangle ownClip,oldClip;
 bool captured,hidden,registered,closed,frozen,compare,precheck,swapped,rawConfirmed;
 bool disturbed,finished,playSaved; 
 double baseGain=.025,keepGain=.025,tick,arm,shown,lastMove,lastSample,lastFrame,flashTo,rx,ry,ox,oy,dx1,dy1,setupX,setupY;
 int dpi=800,keepDpi=800,wave,index,points,chain,clear,shots,misses,counts,flash,packets;
 string phase="menu",notice="",captureNote="";
 IntPtr source=IntPtr.Zero;
 Probe[][] blocks;
 Probe trial;
 V3 target,lastShown;
 Map current=new Map(),kept=new Map(),activeMap=new Map(),testMap;
 Fit report;
 Result comparisonResult;
 NumericUpDown digain,dpiBox,cm;
 Label gainHint;
 double Now=>watch.Elapsed.TotalMilliseconds;
 bool Live=>phase=="home-check"||phase=="anchor"||phase=="target"||phase=="flash";
 public Game(bool guiSmoke=false){
  smoke=guiSmoke;Text="Compass Gain";StartPosition=FormStartPosition.CenterScreen;ClientSize=new Size(1190,770);MinimumSize=new Size(855,650);BackColor=Ink;
  Font=body;AutoScaleMode=AutoScaleMode.Dpi;ForeColor=Ivory;KeyPreview=true;
  string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"CompassGainNative");
  profilePath=Path.Combine(folder,"direction-profile.txt");
  if(!smoke)LoadProfile();
  Controls.Add(stage);stage.Controls.Add(card);
  card.BackColor=PanelInk;card.Controls.Add(menu);menu.Dock=DockStyle.Fill;menu.Padding=new Padding(28,19,12,16);
  stage.Paint+=PaintStage;stage.Resize+=(s,e)=>{
   Place();if(Live&&captured)Pause("Window size changed. The unfinished shot will restart.");stage.Invalidate();
  };
  Shown+=(s,e)=>ShowSetup();Deactivate+=(s,e)=>{if(captured&&Live)Pause("Focus changed. Mouse released.");};
  FormClosing+=(s,e)=>{closed=true;Release();if(registered&&Windows)try{
   var d=new Device{Page=1,Use=2,Flags=1,Window=IntPtr.Zero};RegisterRawInputDevices(new[]{d},1,(uint)Marshal.SizeOf(typeof(Device)));
  }catch{}};
  FormClosed+=(s,e)=>{pulse.Stop();pulse.Dispose();Marshal.FreeHGlobal(packet);};
  KeyDown+=KeyPressIn;KeyUp+=(s,e)=>keys.Remove(e.KeyCode);
  pulse.Tick+=(s,e)=>Frame();pulse.Start();
 }
 void Place(){
  int w=Math.Min(670,stage.ClientSize.Width-64),h=Math.Min(525,stage.ClientSize.Height-94);
  card.SetBounds(Math.Max(18,(stage.ClientSize.Width-w)/2),Math.Max(24,(stage.ClientSize.Height-h)/2),Math.Max(330,w),Math.Max(262,h));
 }
 void Menu(string eyebrow,string title,string copy){
  Release();card.Visible=true;Place();menu.SuspendLayout();
  while(menu.Controls.Count>0)menu.Controls[0].Dispose();
  AddText(eyebrow,tiny,Mint,0,6);AddText(title,headline,Ivory,0,9);AddText(copy,body,Ivory,0,14);
  menu.ResumeLayout();stage.Invalidate();
 }
 Label AddText(string s,Font f,Color c,int before=0,int after=5){
  var z=new Label{Text=s,Font=f,ForeColor=c,AutoSize=true,MaximumSize=new Size(Math.Min(card.Width-78,535),0),Margin=new Padding(0,before,0,after)};
  menu.Controls.Add(z);return z;
 }
 FlowLayoutPanel Row(){
  var p=new FlowLayoutPanel{AutoSize=true,WrapContents=true,MaximumSize=new Size(Math.Min(card.Width-56,585),0),Margin=new Padding(0,4,0,7)};
  menu.Controls.Add(p);return p;
 }
 Button Button(FlowLayoutPanel row,string t,Action act,bool primary=false){
  var b=new Button{Text=t,AccessibleName=t,Font=body,AutoSize=true,MinimumSize=new Size(88,36),Padding=new Padding(8,2,8,2),FlatStyle=FlatStyle.Flat,
   BackColor=primary?Amber:Color.FromArgb(36,67,83),ForeColor=primary?Ink:Ivory,Margin=new Padding(0,0,8,4),UseVisualStyleBackColor=false};
  b.FlatAppearance.BorderColor=primary?Amber:Color.FromArgb(78,115,129);b.Click+=(s,e)=>act();row.Controls.Add(b);return b;
 }
 NumericUpDown Number(FlowLayoutPanel row,string t,decimal low,decimal high,decimal v,int digits,decimal step){
  var col=new FlowLayoutPanel{AutoSize=true,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(0,0,4,2),Margin=new Padding(0,0,10,0)};
  col.Controls.Add(new Label{Text=t,AutoSize=true,Font=tiny,ForeColor=Mint});
  var x=new NumericUpDown{AccessibleName=t,DecimalPlaces=digits,Minimum=low,Maximum=high,Increment=step,Value=Math.Min(high,Math.Max(low,v)),Width=127,
   BackColor=Color.FromArgb(24,47,62),ForeColor=Ivory,BorderStyle=BorderStyle.FixedSingle};col.Controls.Add(x);row.Controls.Add(col);return x;
 }
 void ShowSetup(){
  phase="menu";cam.X=cam.Z=0;cam.Yaw=3;cam.Pitch=-1;
  Menu("  BASELINE","Compass Gain","Match the turn you already use. Then tag beacons to measure differences by direction. Your mouse DPI and average turn stay unchanged.");
  var fields=Row();dpiBox=Number(fields,"Mouse DPI (reference)",100,32000,dpi,0,100);
  digain=Number(fields,"Base turn (° / count)",.003M,.18M,(decimal)baseGain,4,.001M);
  cm=Number(fields,"Your cm / 360°",4,160,45.7M,1,.5M);
  gainHint=AddText("If you know your DPI and cm/360°, use them to set the baseline. Otherwise, adjust Base turn and try the feel check.",body,Mint);
  var a=Row();Button(a,"Use cm / 360°",()=>{
   double q=360*2.54/((double)dpiBox.Value*(double)cm.Value);
   if(q<.003||q>.18){gainHint.Text="That combination is outside this range. Check DPI and travel.";return;}digain.Value=(decimal)Math.Round(q,4);
   gainHint.Text="Base turn set. The mouse itself was not changed.";
  });
  Button(a,"Check how it feels",()=>{ReadSetup();Baseline();});
  Button(a,"Start measuring",()=>{ReadSetup();StartRun(false);},true);
  if(!kept.Neutral){
   var b=Row();Button(b,"Play with saved directions",()=>{
    ReadSetup();
    if(Math.Abs(baseGain-keepGain)>.000004||dpi!=keepDpi){gainHint.Text="Match the saved DPI and base turn first.";return;}
    StartRun(false,true);
   });Button(b,"Compare saved directions",()=>{
    ReadSetup();
    if(Math.Abs(baseGain-keepGain)>.000004||dpi!=keepDpi){notice="Match the saved DPI and base turn before comparing.";gainHint.Text=notice;return;}
    current=kept.Copy();StartRun(true);
   });
   Button(b,"Reset saved directions",()=>{if(MessageBox.Show(this,"Reset the saved profile to neutral?","Reset directions",MessageBoxButtons.YesNo)==DialogResult.Yes){kept=new Map();current=new Map();Save(false);ShowSetup();}});
  }
  if(notice!="")AddText(notice,tiny,Mint);notice="";
 }
 void ReadSetup(){dpi=(int)dpiBox.Value;baseGain=(double)digain.Value;}
 bool Acquire(){
  if(!Windows){captureNote="This build requires Windows for mouse input.";return false;}
  if(!registered)try{
   registered=RegisterRawInputDevices(new[]{new Device{Page=1,Use=2,Flags=0,Window=Handle}},1,(uint)Marshal.SizeOf(typeof(Device)));
  }catch{registered=false;}
  if(!registered){captureNote="Windows mouse input is unavailable. No measurements were taken.";return false;}
  if(!ContainsFocus&&!Focused)Activate();
  if(GetForegroundWindow()!=Handle){captureNote="Bring the game to the front, then resume.";return false;}
  try{
   oldClip=Cursor.Clip;ownClip=stage.RectangleToScreen(stage.ClientRectangle);Cursor.Clip=ownClip;
   Cursor.Hide();hidden=true;captured=true;keys.Clear();
  }catch{
   if(Cursor.Clip==ownClip)Cursor.Clip=oldClip;
   captureNote="Could not capture the mouse. No measurements were taken.";return false;
  }
  card.Visible=false;stage.Focus();heading.Reset();tick=Now;lastMove=tick;return true;
 }
 void Release(){
  keys.Clear();
  if(captured){captured=false;try{if(Cursor.Clip==ownClip)Cursor.Clip=oldClip;}catch{}}
  if(hidden){hidden=false;try{Cursor.Show();}catch{}}
 }
 void Baseline(){
  phase="home-check";precheck=true;source=IntPtr.Zero;rawConfirmed=false;setupX=setupY=0;packets=0;
  cam.Yaw=cam.Pitch=0;cam.X=cam.Z=0;notice="Move and turn at your baseline";
  if(!Acquire()){notice=captureNote;ShowSetup();}
 }
 void StartRun(bool c,bool saved=false){
  compare=c;playSaved=saved;precheck=false;phase="ready";wave=index=clear=shots=points=chain=0;misses=0;report=null;comparisonResult=null;
  rawConfirmed=false;source=IntPtr.Zero;finished=false;cam.X=cam.Z=cam.Yaw=cam.Pitch=0;
  paired.Clear();history.Clear();
  if(c){testMap=current.Copy();if(testMap.Neutral){notice="No directional adjustment to compare.";ShowSetup();return;}blocks=Plans.Compare(random,swapped);swapped=!swapped;}
  else{current=saved?kept.Copy():new Map();blocks=Plans.Live(random,4);frozen=saved;evidence.Clear();undo.Clear();testMap=null;}
  if(!Acquire()){notice=captureNote;ShowSetup();return;}
  Arm();
 }
 void Arm(){
  if(blocks==null||index>=blocks[wave].Length){Between();return;}
  trial=blocks[wave][index];phase="anchor";arm=Now;shown=0;misses=counts=0;disturbed=false;gaps.Clear();track.Clear();
  rx=ry=dx1=dy1=0;lastSample=lastFrame=0;heading.Reset();flash=0;notice="Hold your view for the next beacon";
  activeMap=compare?(trial.On?testMap:new Map()):current;
 }
 void ShowShot(double t){
  ox=cam.Yaw;oy=cam.Pitch;target=cam.World(ox+trial.X,oy+trial.Y,10);lastShown=target;
  phase="target";shown=0;arm=t;gaps.Clear();track.Clear();rx=ry=dx1=dy1=0;lastSample=lastFrame=0;counts=0;
  notice=trial.Moving?"Moving beacon":"Tag the beacon";
 }
 void Frame(){
  if(closed||!Live)return;
  if(captured&&Windows&&GetForegroundWindow()!=Handle){Pause("Focus changed. Mouse released.");return;}
  double now=Now,dt=Math.Max(0,now-tick);tick=now;
  if(phase=="home-check"||(phase=="target"&&trial!=null&&trial.Moving))Walk(dt);
  if(phase=="anchor"){
   if(Math.Abs(cam.Pitch)>38)notice="Bring the horizon into view";
   else if(now-arm>=trial.Wait&&now-lastMove>=145)ShowShot(now);
   else notice="Hold your view for the next beacon";
  }
  if(phase=="target"&&shown>0){
   double elapsed=now-shown;
   if(!trial.Moving&&lastFrame>0&&elapsed-lastFrame>53)gaps.Add((lastFrame,elapsed));
   lastFrame=elapsed;
   if(!trial.Moving&&track.Count>0&&elapsed-track[track.Count-1].T>8)Sample(elapsed,true);
   if(elapsed>2500)Done(false,true);
  }
  if(phase=="flash"&&now>=flashTo)Arm();
  stage.Invalidate();
 }
 void Walk(double dt){
  int x=(keys.Contains(Keys.D)||keys.Contains(Keys.Right)?1:0)-(keys.Contains(Keys.A)||keys.Contains(Keys.Left)?1:0),
    z=(keys.Contains(Keys.W)||keys.Contains(Keys.Up)?1:0)-(keys.Contains(Keys.S)||keys.Contains(Keys.Down)?1:0);
  if(x==0&&z==0)return;
  double t=cam.Yaw*M.Rad,k=Math.Min(dt,45)*.0042/Math.Sqrt(x*x+z*z);
  cam.X=M.Clip(cam.X+(x*Math.Cos(t)+z*Math.Sin(t))*k,-11.5,11.5);
  cam.Z=M.Clip(cam.Z+(z*Math.Cos(t)-x*Math.Sin(t))*k,-11.5,11.5);
 }
 void Sample(double elapsed,bool held){
  if(track.Count>=4200){disturbed=true;return;}
  if(track.Count>0&&track[track.Count-1].T>elapsed){disturbed=true;return;}
  track.Add(new Motion(elapsed,dx1,dy1,rx,ry,held));
 }
 void MotionIn(int x,int y){
  if(x==0&&y==0)return;
  if(Math.Abs((long)x)>30000||Math.Abs((long)y)>30000){disturbed=true;return;}
  double t=Now;if(Math.Abs(x)+Math.Abs(y)>1)lastMove=t;
  rawConfirmed=true;packets++;
  double a=x*baseGain,b=y*baseGain;
  if(phase=="home-check"){setupX+=Math.Abs(x);setupY+=Math.Abs(y);}
  if(phase=="target"&&shown<=0){disturbed=true;return;}
  if(phase!="home-check"&&phase!="anchor"&&phase!="target"&&phase!="flash")return;
  var m=phase=="home-check"?null:activeMap;
  double g=m==null?1:heading.Gain(m,a,b,t);
  cam.Yaw=M.Norm(cam.Yaw+a*g);double old=cam.Pitch;
  cam.Pitch=M.Clip(cam.Pitch+b*g,-71,71);
  if(phase=="target"&&!trial.Moving){
   var elapsed=t-shown;if(elapsed<0)return;
   if(Math.Abs(cam.Pitch-(old+b*g))>.00001)disturbed=true;
   if(lastSample>elapsed)disturbed=true;
   lastSample=elapsed;counts=Math.Min(1000000,counts+Math.Abs(x)+Math.Abs(y));
   dx1=M.Norm(cam.Yaw-ox);dy1=cam.Pitch-oy;rx+=a;ry+=b;Sample(elapsed,false);
  }
 }
 void Press(){
  double now=Now;
  if(phase=="home-check"){precheck=false;notice=packets>=12&&setupX>=30&&setupY>=30?"Mouse input detected in both axes.":"Try larger movements in both axes if the baseline needs checking.";ShowSetup();return;}
  if(phase!="target"){if(phase=="anchor")chain=0;return;}
  if(shown<=0||now-shown<85){disturbed=true;misses++;chain=0;return;}
  if(now-shown>=2500){Done(false,true);return;}
  bool hit=Scene.Hits(cam,lastShown,trial.Radius,stage.Width,stage.Height);
  if(hit)Done(true,false);
  else {
   misses++;chain=0;disturbed=true;
   notice="Miss. Keep aiming.";
   flash=-1;flashTo=now+230;
  }
 }
 void Done(bool hit,bool timeout){
  if(phase!="target")return;
  double elapsed=Math.Max(0,Now-shown);
  shots++;
  if(hit){chain++;points+=100+Math.Min(50,chain*5)+(trial.Moving?40:0);}else chain=0;
  if(compare)paired.Add(new Score{Probe=trial,Hit=hit,Time=timeout?2500:elapsed,Misses=misses});
  else if(!trial.Moving){
   if(track.Count>0)Sample(elapsed,true);
   var measure=Phase.Analyze(trial,track,hit,rawConfirmed,disturbed,counts,gaps);
   evidence.Add(measure);if(measure.Ok)clear++;
  }
  phase="flash";index++;flash=hit?1:-1;flashTo=Now+215;
  notice=hit?"Hit":timeout?"Time out":"Miss";
 }
 void Between(){
  phase="between";
  bool final=wave>=blocks.Length-1;
  if(compare&&final){
   comparisonResult=Result.From(paired);finished=true;CompareScreen();return;
  }
  if(!compare){
   report=Learn.Evaluate(evidence,current,wave,!frozen&&!playSaved);
   if(report.State=="Direction adjustment applied"){
    undo.Push(current.Copy());current=report.Map.Copy();
    history.Add("Round "+(wave+1)+": "+report.State+" ("+report.Readable+" readable, "+report.Covered+" directions).");
   }else history.Add("Round "+(wave+1)+": "+report.State+".");
  }
  RoundScreen(final);
 }
 string DirectionText(Map m){
  return string.Join("   ",m.V.Select((g,i)=>new[]{"R","DR","D","DL","L","UL","U","UR"}[i]+" "+(g*100).ToString("0.0",CultureInfo.InvariantCulture)+"%"));
 }
 void RoundScreen(bool final){
  phase="between";finished=final;
  if(compare){
   Menu("MATCHED COMPARISON","Block "+(wave+1)+" complete","Take a short break. The next block uses matched target positions. The setting stays hidden.");
   var c=Row();Button(c,"Continue",NextWave,true);Button(c,"End comparison",Back);return;
  }
  Menu(final?"MEASUREMENT RESULTS":"ROUND "+(wave+1)+" / "+blocks.Length,final?(current.Neutral?"Keep your baseline":"Review the direction adjustment"):"Round "+(wave+1)+" complete",
   "Readable first sweeps: "+clear+" of "+evidence.Count+" stationary beacons. Moving beacons score but do not fit the profile.");
  if(report!=null)AddText(report.State+"  •  "+report.Covered+" / 8 recent directions with coverage",body,Mint);
  AddText(DirectionText(current),tiny,Mint,1,9);
  AddText("Average turn: unchanged  •  Mouse DPI: unchanged",body,Ivory);
  var a=Row();
  if(!final)Button(a,"Continue",NextWave,true);
  if(final&&!current.Neutral)Button(a,"Compare with baseline",()=>StartRun(true),true);
  if(final)Button(a,"Back to baseline",Back,current.Neutral);
  var b=Row();if(!playSaved)Button(b,frozen?"Resume adjustment":"Freeze adjustment",()=>{frozen=!frozen;RoundScreen(final);});
  if(undo.Count>0)Button(b,"Undo last change",()=>{Undo();RoundScreen(final);});
  if(!current.Neutral&&!playSaved)Button(b,"Reset directions",()=>{Reset();RoundScreen(final);});
  if(history.Count>0)Button(b,"Why it changed",()=>ReportHistory(final));
 }
 void NextWave(){
  if(!Acquire()){string note=captureNote;Pause(note);return;}
  wave++;index=0;Arm();
 }
 void ReportHistory(bool final){
  Menu("DIRECTION NOTES","What changed","Changes happen between rounds, only when short and long shots show the same directional pattern.");
  if(report!=null&&report.ByDirection.Any(v=>v)){
   AddText("First sweep vs your typical reach (by direction)",tiny,Mint);
   var names=new[]{"Right","Down-right","Down","Down-left","Left","Up-left","Up","Up-right"};
   foreach(int d in Enumerable.Range(0,8).Where(i=>report.ByDirection[i]))
    AddText(names[d]+": "+(report.Relative[d]*100).ToString("+0.0;-0.0;0.0",CultureInfo.InvariantCulture)+"% relative to typical",body,Ivory,0,2);
  }
  foreach(string h in history)AddText(h,body,Ivory);
  var counts=evidence.Where(s=>!s.Ok).GroupBy(o=>o.Reason).OrderByDescending(g=>g.Count()).Take(4);
  foreach(var q in counts)AddText(q.Key+": "+q.Count(),tiny,Mint);
  Button(Row(),"Back",()=>RoundScreen(final),true);
 }
 void CompareScreen(){
  var v=comparisonResult;
  Menu("COMPARISON",v.Verdict,"Same target positions, two settings, hidden labels. Timeouts cost the full 2.5 seconds; miss clicks are kept.");
  if(v.N>0){
   AddText("Baseline        "+v.A.ToString("0")+" ms   •   "+v.Ah+" / 24 hits   •   "+v.Am+" misses",body,Ivory);
   AddText("Directional    "+v.B.ToString("0")+" ms   •   "+v.Bh+" / 24 hits   •   "+v.Bm+" misses",body,Mint);
   AddText("Directional setting was faster on "+v.Wins+" / 24 pairs. Repeat on a different day before treating it as reliable.",body,Ivory);
  }
  var a=Row();
  if(v.Verdict=="Promising here")Button(a,"Keep directional profile",()=>{kept=testMap.Copy();keepDpi=dpi;keepGain=baseGain;Save(true);ShowSetup();},true);
  Button(a,"Repeat comparison",()=>{current=testMap.Copy();StartRun(true);});
  Button(a,"Keep baseline",()=>{current=new Map();kept=new Map();Save(false);ShowSetup();});
 }
 void Back(){phase="menu";Release();current=new Map();ShowSetup();}
 void Undo(){if(undo.Count==0)return;current=undo.Pop().Copy();frozen=true;evidence.Clear();history.Add("Manual undo. Adjustment frozen; evidence cleared.");}
 void Reset(){current=new Map();undo.Clear();evidence.Clear();frozen=true;history.Add("Manual reset to neutral. Adjustment frozen; evidence cleared.");}
 void Pause(string note){
  if(closed)return;
  bool home=precheck,between=phase=="between";phase="pause";
  Menu("PAUSED","Paused",note);
  var a=Row();Button(a,"Resume",()=>{
   if(home){phase="home-check";if(!Acquire())Pause(captureNote);}
   else if(between){phase="between";NextWave();}
   else if(Acquire())Arm();else Pause(captureNote);
  },true);
  if(!compare&&!home&&!playSaved){Button(a,frozen?"Resume adjustment":"Freeze adjustment",()=>{frozen=!frozen;notice=frozen?"Adjustment frozen.":"Adjustment enabled for the next round.";Pause(notice);});}
  Button(a,home?"Back to baseline":"End run",Back);
 }
 void KeyPressIn(object sender,KeyEventArgs e){
  if(!captured)return;
  if(e.KeyCode==Keys.Escape){e.Handled=true;e.SuppressKeyPress=true;Pause("Mouse released. The unfinished shot will restart.");return;}
  if(e.KeyCode==Keys.W||e.KeyCode==Keys.A||e.KeyCode==Keys.S||e.KeyCode==Keys.D||e.KeyCode==Keys.Up||e.KeyCode==Keys.Left||e.KeyCode==Keys.Down||e.KeyCode==Keys.Right){
   keys.Add(e.KeyCode);if(phase=="target"&&!trial.Moving)disturbed=true;e.Handled=true;e.SuppressKeyPress=true;
  }
 }
 protected override void WndProc(ref Message m){
  if(m.Msg==0x00FF&&captured&&Live&&m.WParam.ToInt64()==0&&Windows){
   uint sz=256;uint n=GetRawInputData(m.LParam,0x10000003,packet,ref sz,HeaderSize);
   if(n!=uint.MaxValue&&n>=HeaderSize+24&&n<=256&&Marshal.ReadInt32(packet)==0){
    var h=Marshal.PtrToStructure<Header>(packet);IntPtr p=IntPtr.Add(packet,(int)HeaderSize);
    ushort flags=(ushort)Marshal.ReadInt16(p),buttons=(ushort)Marshal.ReadInt16(p,4);
    int x=Marshal.ReadInt32(p,12),y=Marshal.ReadInt32(p,16);
    if((flags&1)==0&&h.DeviceId!=IntPtr.Zero&&(x!=0||y!=0||(buttons&1)!=0)){
     if(source==IntPtr.Zero)source=h.DeviceId;
     if(source==h.DeviceId){
      MotionIn(x,y);if((buttons&1)!=0)Press();
     }else if(x!=0||y!=0)Pause("Mouse input changed. Restart with your usual mouse to keep the same setup.");
    }
   }
  }
  base.WndProc(ref m); // foreground Raw Input requires default cleanup
 }
 void PaintStage(object o,PaintEventArgs e){
  double now=Now;V3? p=null;bool moving=false;
  if(phase=="target"&&trial!=null){
   if(shown<=0){shown=now;track.Clear();Sample(0,true);}
   moving=trial.Moving;var u=(now-shown)/1000;
   p=moving?new V3(target.X+Math.Sin(u*2.7)*1.45,target.Y+Math.Sin(u*1.9)*.45,target.Z):target;
   lastShown=p.Value;
  }else if(phase=="menu"||phase=="home-check"){p=cam.World(cam.Yaw+14,-4,10);}
  string block=phase=="home-check"?"BASELINE CHECK":blocks==null?null:compare?
    "COMPARISON    "+(wave+1)+" / "+blocks.Length+"     •     "+Math.Min(index+1,blocks[wave].Length)+" / "+blocks[wave].Length:
    "ROUND    "+(wave+1)+" / "+blocks.Length+"     •     "+Math.Min(index+1,blocks[wave].Length)+" / "+blocks[wave].Length;
  string hint=phase=="home-check"?"Click to finish · Esc pauses":compare?"Settings hidden · Esc pauses":frozen?"Adjustment frozen · Esc pauses":"Adjusts between rounds · Esc pauses";
  if(trial!=null&&trial.Moving&&phase=="target")hint="WASD / arrows move · Esc pauses";
  Scene.Draw(e.Graphics,stage.Width,stage.Height,cam,p,p.HasValue&&phase=="target"?trial.Radius:1.7,moving,notice,hint,points,chain,
   card.Visible?null:block,!card.Visible,now,flashTo,flash);
 }
 void Save(bool exists){
  if(smoke)return;
  try{
   if(!exists){if(File.Exists(profilePath))File.Delete(profilePath);return;}
   Directory.CreateDirectory(Path.GetDirectoryName(profilePath));
   var s=new[]{keepGain.ToString("R",CultureInfo.InvariantCulture),keepDpi.ToString(CultureInfo.InvariantCulture)}
    .Concat(kept.V.Select(x=>x.ToString("R",CultureInfo.InvariantCulture)));
   string temp=profilePath+".temp";File.WriteAllLines(temp,s);if(File.Exists(profilePath))File.Replace(temp,profilePath,null);else File.Move(temp,profilePath);
  }catch{notice="The profile could not be written. It is available for this app session.";}
 }
 void LoadProfile(){
  try{
   if(!File.Exists(profilePath)||new FileInfo(profilePath).Length>4096)return;
   var q=File.ReadAllLines(profilePath);if(q.Length!=10)return;
   var a=q.Select(x=>double.Parse(x,CultureInfo.InvariantCulture)).ToArray();
   if(a.Any(x=>double.IsNaN(x)||double.IsInfinity(x))||a[0]<.003||a[0]>.18||a[1]<100||a[1]>32000)return;
   var newMap=a.Skip(2).ToArray();
   if(newMap.Any(x=>x<.9399||x>1.0601)||Math.Abs(newMap.Average()-1)>.0001||Enumerable.Range(0,4).Any(i=>Math.Abs(newMap[i]-newMap[i+4])>.0761))return;
   kept.V=newMap;keepGain=baseGain=a[0];keepDpi=dpi=(int)a[1];
  }catch{}
 }
 public void Smoke(string directory){
  // Calls identical normal GUI surfaces and renderer; never installs input or invents hardware evidence.
  Shown+=(s,e)=>BeginInvoke(new Action(()=>{
   try {
    Directory.CreateDirectory(directory);
    SavePicture(Path.Combine(directory,"01-baseline.png"));
    card.Visible=false;cam.Yaw=-5;cam.Pitch=-3;cam.X=1;phase="target";shown=Now-310;
    trial=new Probe{Radius=1.5,Moving=true};target=cam.World(cam.Yaw+4,cam.Pitch-1.7,10);
    var w=Plans.Live(random,4);blocks=w;wave=1;index=7;points=1820;chain=5;notice="Moving beacon";
    SavePicture(Path.Combine(directory,"02-measure.png"));
    compare=false;phase="between";index=0;report=new Fit{Readable=27,Covered=7,State="Direction adjustment applied",Map=new Map()};
    current.V=Learn.Project(new[]{-.04,0d,0d,0d,.04,0d,0d,0d},current.V);
    RoundScreen(false);SavePicture(Path.Combine(directory,"03-adjustment.png"));
    phase="target";shown=Now-200;trial=new Probe{Moving=true,Radius=1.35};
    lastShown=cam.World(cam.Yaw+18,cam.Pitch,10);misses=0;
    Press();if(misses!=1||phase!="target")throw new Exception("Miss feedback did not preserve the active shot.");
    lastShown=cam.World(cam.Yaw,cam.Pitch,10);int before=points;
    Press();if(phase!="flash"||points<=before)throw new Exception("Hit did not advance the round.");
    Pause("Fixture pause.");if(captured||!card.Visible)throw new Exception("Pause did not release the stage.");
    if(!Controls.Contains(stage)||card.Controls.Count==0)throw new Exception("GUI controls were not created.");
    File.WriteAllText(Path.Combine(directory,"gui-pass.txt"),"Windows GUI panels, drawing, hit, miss and pause verified with internal fixture; no physical pointer capture tested.");Close();
   }catch(Exception ex){File.WriteAllText(Path.Combine(directory,"gui-fail.txt"),ex.ToString());Environment.ExitCode=7;Close();}
  }));
 }
 void SavePicture(string path){
  stage.Refresh();
  using(var b=new Bitmap(Math.Max(1,stage.Width),Math.Max(1,stage.Height))){stage.DrawToBitmap(b,stage.ClientRectangle);b.Save(path,System.Drawing.Imaging.ImageFormat.Png);}
 }
}
public static class Program {
 [STAThread] public static int Main(string[] args){
  if(args.Length>1&&args[0]=="--self-test"){var r=Checks.Run();File.WriteAllText(args[1],r);return r.StartsWith("PASS",StringComparison.Ordinal)?0:4;}
  if(args.Length>1&&args[0]=="--scene-image"){
   using(var b=new Bitmap(1140,740))using(var g=Graphics.FromImage(b)){
    var p=new Camera{X=-2,Z=-1,Yaw=7,Pitch=-3};
    Scene.Draw(g,b.Width,b.Height,p,p.World(10,-5,10),1.35,true,"Moving beacon","Esc pauses",1920,5,"ROUND  2 / 4    •    8 / 17",true,100);
    b.Save(args[1],System.Drawing.Imaging.ImageFormat.Png);
   }return 0;
  }
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  bool check=args.Length>1&&args[0]=="--gui-smoke";
  var game=new Game(check);if(check)game.Smoke(args[1]);Application.Run(game);return Environment.ExitCode;
 }
}
}
