using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Globalization;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Windows.Forms;
using Microsoft.Win32;
namespace CompassGain {
 public class Board:Panel{public Board(){DoubleBuffered=true;SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer,true);TabStop=true;}}
 public class MainForm:Form {
  static readonly Color Paper=Color.FromArgb(247,247,241),Ink=Color.FromArgb(28,46,50),Ink2=Color.FromArgb(63,83,85),Accent=Color.FromArgb(0,103,108),Night=Color.FromArgb(19,37,44),Soft=Color.FromArgb(183,207,202),Signal=Color.FromArgb(255,189,102);
  static readonly Font titleFont=new Font("Segoe UI",25,FontStyle.Bold),norm=new Font("Segoe UI",11),small=new Font("Segoe UI",10),large=new Font("Segoe UI",18,FontStyle.Bold),stat=new Font("Segoe UI",13,FontStyle.Bold);
  Board board=new Board(); Panel head=new Panel();FlowLayoutPanel bar=new FlowLayoutPanel();Label title=new Label(),cap=new Label(),line=new Label();ComboBox baseBox=new ComboBox(); Random rnd=new Random(); List<Trial> tr=new List<Trial>();List<Shot> shots=new List<Shot>();
  Profile candidate,saved;Basis move; Profile neutral=new Profile();int ix;int state; // 0 home, 1 session, 2 report
  bool active,paused,locked,raw,working,rerun,closing,spaceHeld; string msg="",input,restoreNotice=""; IntPtr sessionMouse=IntPtr.Zero,probe=IntPtr.Zero; long ticks;Point last;
  double peak,route,onset; Point origin; Rectangle oldClip; Size design; string folder; double bs; System.Windows.Forms.Timer frame=new System.Windows.Forms.Timer();
  public static bool Windows{get{return Environment.OSVersion.Platform==PlatformID.Win32NT;}}
  [StructLayout(LayoutKind.Sequential)] struct Rid{public ushort Page,Usage;public uint Flags;public IntPtr Target;}
  [StructLayout(LayoutKind.Sequential)] struct Rh{public uint Type,Size;public IntPtr Device,Param;}
  [DllImport("user32.dll",SetLastError=true)]static extern bool RegisterRawInputDevices(Rid[] devices,uint count,uint size);
  [DllImport("user32.dll",SetLastError=true)]static extern uint GetRawInputData(IntPtr h,uint command,IntPtr data,ref uint size,uint header);
  [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
  public static void Dpi(){if(Windows)try{SetProcessDPIAware();}catch{}}
  string SavePath{get{return Path.Combine(folder,"profile.json");}}
  public MainForm(){
   Text="Compass Gain";Font=norm;AutoScaleMode=AutoScaleMode.None;ClientSize=new Size(940,660);MinimumSize=new Size(830,640);StartPosition=FormStartPosition.CenterScreen;KeyPreview=true;BackColor=Paper;ForeColor=Ink;
   folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"CompassGain");
   try{if(File.Exists(SavePath))saved=Profile.Load(SavePath);}catch{restoreNotice="Saved profile could not be read. You can still calibrate again.";}
   head.Dock=DockStyle.Top;head.Height=108;head.BackColor=Paper;
   cap.Text="C O M P A S S   G A I N";cap.SetBounds(28,16,820,22);cap.Font=small;cap.ForeColor=Accent;title.SetBounds(24,40,850,57);title.Font=titleFont;title.ForeColor=Ink;
   head.Controls.AddRange(new Control[]{cap,title});bar.Dock=DockStyle.Bottom;bar.Height=65;bar.Padding=new Padding(18,9,0,0);bar.BackColor=Paper;bar.WrapContents=false;
   line.Dock=DockStyle.Bottom;line.Height=33;line.ForeColor=Ink2;line.BackColor=Paper;line.Padding=new Padding(23,4,6,0);line.Font=small;
   board.AccessibleName="Calibration target area";board.Dock=DockStyle.Fill;board.BackColor=Paper;Controls.Add(board);Controls.Add(line);Controls.Add(bar);Controls.Add(head);
   board.Paint+=PaintBoard;frame.Interval=14;frame.Tick+=(s,e)=>{if(active)board.Invalidate();};frame.Start();
   board.MouseMove+=(s,e)=>{if(state!=1||paused||!locked||raw)return;Point q=Cursor.Position;int dx=q.X-last.X,dy=q.Y-last.Y;last=q;if(active)Delta(dx,dy);};
   board.MouseDown+=(s,e)=>{if(state==1&&e.Button==MouseButtons.Left&&!raw&&active){Point q=Cursor.Position;Delta(q.X-last.X,q.Y-last.Y);last=q;ClickShot();}};
   KeyDown+=(s,e)=>{if(state!=1)return;if(e.KeyCode==Keys.Space&&!paused){e.Handled=true;if(!spaceHeld){spaceHeld=true;if(!active)ShowTarget();}}else if(e.KeyCode==Keys.Escape&&!paused){e.Handled=true;Pause();}};
   KeyPress+=(s,e)=>{if(state==1&&!paused&&(e.KeyChar==' '||e.KeyChar==(char)27))e.Handled=true;};
   KeyUp+=(s,e)=>{if(e.KeyCode==Keys.Space){spaceHeld=false;if(state==1&&!paused)e.Handled=true;}};
   Deactivate+=(s,e)=>{if(state==1&&!paused&&!closing)Pause();};Resize+=(s,e)=>{if(state==1&&board.ClientSize!=design&&!paused)Pause();board.Invalidate();};
   FormClosing+=(s,e)=>{closing=true;Unlock();};FormClosed+=(s,e)=>{frame.Dispose();if(probe!=IntPtr.Zero)Marshal.FreeHGlobal(probe);};Home();
  }
  Button Btn(string t,Action a,bool primary=false){var b=new Button{Text=t,Font=small,AutoSize=true,MinimumSize=new Size(0,34),Padding=new Padding(7,0,7,0),UseVisualStyleBackColor=false,FlatStyle=FlatStyle.Flat,BackColor=primary?Accent:Paper,ForeColor=primary?Color.White:Ink,TabStop=true,AccessibleName=t};b.FlatAppearance.BorderColor=primary?Accent:Soft;b.Click+=(s,e)=>a();bar.Controls.Add(b);return b;}
  void ClearBar(){while(bar.Controls.Count>0){var c=bar.Controls[0];bar.Controls.RemoveAt(0);if(c!=baseBox)c.Dispose();}}
  void Home(){state=0;active=false;paused=false;Unlock();ClearBar();board.BackColor=Paper;title.Text="Find your directional sensitivity";line.Text=restoreNotice!=""?restoreNotice:"Local only. This exercise does not change your mouse or any game.";
   Btn("Start calibration",()=>Start(false),true);if(saved!=null)Btn("Compare saved profile",()=>Start(true));
   var hint=new Label{Text="Base scale",AutoSize=true,Font=small,Margin=new Padding(15,10,0,0)};bar.Controls.Add(hint);baseBox.DropDownStyle=ComboBoxStyle.DropDownList;baseBox.Width=83;baseBox.Font=small;baseBox.Items.Clear();baseBox.Items.AddRange(new object[]{"0.125×","0.25×","0.5×","1×","2×"});double b0=saved!=null?saved.Base:.5;baseBox.SelectedIndex=Array.IndexOf(new double[]{.125,.25,.5,1,2},b0);if(baseBox.SelectedIndex<0)baseBox.SelectedIndex=2;bar.Controls.Add(baseBox);Btn("Import profile",ImportProfile);if(saved!=null){Btn("Reset",ResetProfile);}board.Invalidate();}
  double[] BaseOpts={.125,.25,.5,1,2};
  void ImportProfile(){using(var f=new OpenFileDialog{Filter="Compass Gain profile (*.json)|*.json",CheckFileExists=true})if(f.ShowDialog(this)==DialogResult.OK)try{
    var imported=Profile.Load(f.FileName);string here=Windows?"Windows relative raw":"Window pointer";if(imported.Input!=here){Notice("This profile was recorded using "+imported.Input+". Calibrate with the local input path instead.");return;}
    if(saved!=null&&MessageBox.Show(this,"Replace the saved profile with this file? Your exported files will not change.","Import profile",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
    Directory.CreateDirectory(folder);imported.Write(SavePath);saved=imported;restoreNotice="Imported. Choose Compare saved profile to test it.";Home();}catch(Exception e){Notice("Could not import: "+e.Message);}}
  void ResetProfile(){if(MessageBox.Show(this,"Remove the saved profile from this app? Exported files stay untouched.","Reset profile",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
   try{if(File.Exists(SavePath))File.Delete(SavePath);saved=null;restoreNotice="Profile reset. New sessions use neutral gain.";Home();}catch(Exception e){Notice(e.Message);}}
  void Notice(string t){MessageBox.Show(this,t,"Compass Gain",MessageBoxButtons.OK,MessageBoxIcon.Information);}
  bool Register(bool on){if(!Windows)return false;return RegisterRawInputDevices(new[]{new Rid{Page=1,Usage=2,Flags=(uint)(on?0:1),Target=on?Handle:IntPtr.Zero}},1,(uint)Marshal.SizeOf(typeof(Rid)));}
  protected override void WndProc(ref Message m){if(m.Msg==255&&state==1&&raw&&locked&&!paused){
    uint size=0,hs=(uint)Marshal.SizeOf(typeof(Rh));if(GetRawInputData(m.LParam,0x10000003,IntPtr.Zero,ref size,hs)==0&&size>=hs+24&&size<=1024){if(probe==IntPtr.Zero)probe=Marshal.AllocHGlobal(1024);MousePacket p;
    if(GetRawInputData(m.LParam,0x10000003,probe,ref size,hs)==size&&MousePacket.Decode(probe,(int)size,(int)hs,out p)){
      if(!p.Absolute){if((p.X!=0||p.Y!=0||p.Down)&&(sessionMouse==IntPtr.Zero||p.Device==sessionMouse)){if(p.Device!=IntPtr.Zero&&active)sessionMouse=p.Device;if(active){Delta(p.X,p.Y);if(p.Down)ClickShot();}}}
      else if(active&&(sessionMouse==IntPtr.Zero||p.Device==sessionMouse)){BeginInvoke(new Action(()=>{if(state==1&&!paused){Pause();line.Text="Absolute pointing device detected. Use a relative mouse, then resume.";}}));}
    }}}base.WndProc(ref m);}
  void Lock(){if(locked)return;oldClip=Cursor.Clip;origin=Cursor.Position;var rect=board.RectangleToScreen(board.ClientRectangle);Cursor.Clip=rect;var c=board.PointToScreen(new Point(board.Width/2,board.Height/2));Cursor.Position=c;last=c;Cursor.Hide();locked=true;board.Focus();}
  void Unlock(){if(locked){locked=false;try{Cursor.Clip=oldClip;Cursor.Position=origin;}finally{Cursor.Show();}}if(raw){Register(false);raw=false;}}
  void Start(bool prev){double baseNew=BaseOpts[Math.Max(0,baseBox.SelectedIndex)];state=1;working=false;paused=false;active=false;ix=0;shots.Clear();sessionMouse=IntPtr.Zero;rerun=prev;design=board.ClientSize;spaceHeld=false;
   bs=prev?saved.Base:baseNew;input=Windows?"Windows relative raw":"Window pointer";if(prev&&saved.Input!=input){Notice("This profile used a different input path. Calibrate here instead.");Home();return;}candidate=prev?saved:null;neutral.Base=bs;neutral.Input=input;
   if(Windows){raw=Register(true);if(!raw){Notice("Windows did not provide relative raw mouse input. No system or device settings were changed.");Home();return;}}
   double scale=Math.Min(design.Width,design.Height)*.43;tr=prev?Eng.Compare(rnd,scale):Eng.Training(rnd,scale);ClearBar();Lock();board.BackColor=Night;
   msg="Lift and recenter your mouse, then press Space.";RefreshStage();board.Invalidate();}
  void Pause(){if(state!=1||paused)return;paused=true;spaceHeld=false;active=false;Unlock();ClearBar();Btn("Resume",Resume,true);Btn("End session",()=>{if(MessageBox.Show(this,"End this incomplete session? The previously saved profile is unchanged.","End session",MessageBoxButtons.YesNo)==DialogResult.Yes)Home();});line.Text="Paused. Your last unfinished target will be retried.";board.Invalidate();}
  void Resume(){if(state!=1||!paused)return;if(board.Width<400||board.Height<270){Notice("Enlarge the window before resuming.");return;}
   if(board.Width<design.Width||board.Height<design.Height){Notice("The trial area is smaller. Enlarge the window to at least its original size, or end this session and restart.");return;}
   if(Windows){raw=Register(true);if(!raw){Notice("Windows raw input is unavailable.");return;}}paused=false;ClearBar();Lock();msg="Recenter your mouse, then press Space.";RefreshStage();board.Invalidate();}
  void Delta(double dx,double dy){var t=tr[ix];double x=move.x,y=move.y;move.Add(dx*bs,dy*bs,t.Candidate?candidate.Gains:neutral.Gains);
    if(dx==0&&dy==0)return;double vx=move.x-x,vy=move.y-y;route+=Math.Sqrt(vx*vx+vy*vy);peak=Math.Max(peak,(move.x*Math.Cos(t.A)+move.y*Math.Sin(t.A))/t.R);
    if(onset<0 && move.x*move.x+move.y*move.y>=4)onset=(Stopwatch.GetTimestamp()-ticks)*1000.0/Stopwatch.Frequency;}
  void RefreshStage(){var t=tr[ix];string name=t.Kind=="Settle"?"Warm up for the comparison":t.Kind=="Compare"?"Blind comparison":t.Kind=="Calibrate"?"Calibration":"Practice";title.Text=name;
    int n=tr.Take(ix+1).Count(q=>q.Kind==t.Kind),total=tr.Count(q=>q.Kind==t.Kind);
    cap.Text="C O M P A S S   G A I N     /     "+name.ToUpperInvariant()+"   "+n+" OF "+total;
    line.Text=(Windows?"Raw mouse counts":"Window-pointer input")+"   ·   "+bs.ToString("0.###",CultureInfo.InvariantCulture)+"× base   ·   Esc pauses and releases pointer";}
  void ShowTarget(){if(ix>=tr.Count||working)return;Lock();if(!raw){Point c=board.PointToScreen(new Point(board.Width/2,board.Height/2));Cursor.Position=c;last=c;}move=new Basis();peak=0;route=0;onset=-1;msg="";active=true;
    board.Refresh();ticks=Stopwatch.GetTimestamp();}
  void ClickShot(){if(!active||working)return;double ms=(Stopwatch.GetTimestamp()-ticks)*1000.0/Stopwatch.Frequency;
    active=false;if(move.Distance<2){msg="No mouse movement recorded. Recenter and press Space to retry.";board.Invalidate();return;}if(ms<100||ms>15000){msg=ms<100?"Early click. Recenter and press Space to retry.":"Long pause. Recenter and press Space to retry.";board.Invalidate();return;}Trial t=tr[ix];var shot=new Shot{T=t,B=move,Ms=ms,PeakRatio=peak,Path=route,Onset=onset};shots.Add(shot);ix++;working=true;
    if(ix==tr.Count){if(candidate==null){candidate=Eng.Choose(shots,input,bs);tr=Eng.Compare(rnd,Math.Min(design.Width,design.Height)*.43);ix=0;msg="Calibration complete. Next: a blind comparison. Press Space.";}
     else{Report();working=false;return;}}
    else{msg=t.Kind=="Practice"?(shot.Error<=t.Rad?"Hit. Recenter, then press Space.":"Misses count too. Recenter, then press Space."):"Recenter, then press Space for the next target.";}
    RefreshStage();working=false;board.Invalidate();}
  void Report(){state=2;Unlock();active=false;paused=false;board.BackColor=Paper;title.Text="Your comparison";cap.Text="C O M P A S S   G A I N     /     R E S U L T";ClearBar();Btn("Save profile",SaveProfile,true);Btn("Export profile",()=>ExportProfile(candidate));Btn("Export trials",ExportTrials);Btn("Back",Home);
   line.Text="No profile changes your system. Save only if you want to compare it again.";board.Invalidate();}
  void SaveProfile(){try{Directory.CreateDirectory(folder);candidate.Write(SavePath);saved=candidate;restoreNotice="Saved locally. Choose Compare saved profile to test it again.";line.Text=restoreNotice;}catch(Exception e){Notice("Could not save: "+e.Message);}}
  void ExportProfile(Profile p){using(var f=new SaveFileDialog{Filter="Compass Gain profile (*.json)|*.json",FileName="CompassGain-profile.json",OverwritePrompt=true})if(f.ShowDialog(this)==DialogResult.OK)try{p.Write(f.FileName);line.Text="Profile exported.";}catch(Exception e){Notice("Could not export: "+e.Message);}}
  void ExportTrials(){using(var f=new SaveFileDialog{Filter="Trial table (*.csv)|*.csv",FileName="CompassGain-trials.csv",OverwritePrompt=true})if(f.ShowDialog(this)==DialogResult.OK)try{using(var w=new StreamWriter(f.FileName,false,new UTF8Encoding(false))){
    w.WriteLine("phase,block,pair,direction,profile,angle_deg,target_x_px,target_y_px,target_radius_px,click_x_px,click_y_px,error_px,signed_radial_fraction,shot_ms,peak_radial_fraction,displayed_path_px,movement_onset_ms");foreach(var o in shots){var t=o.T;w.WriteLine(string.Join(",",new[]{t.Kind,(t.Rep+1).ToString(),t.Pair.ToString(),Dir[t.D],t.Candidate?"candidate":"neutral"}.Concat(new[]{t.A*180/Math.PI,t.X,t.Y,t.Rad,o.B.x,o.B.y,o.Error,o.Ratio-1,o.Ms,o.PeakRatio,o.Path,o.Onset}.Select(x=>x.ToString("0.0000",CultureInfo.InvariantCulture))).ToArray()));}}line.Text="Trial table exported.";}catch(Exception e){Notice("Could not export: "+e.Message);}}
  static readonly string[] Dir={"E","SE","S","SW","W","NW","N","NE"};
  static void TextAt(Graphics g,string s,float x,float y,Font font,Color col){using(var b=new SolidBrush(col))g.DrawString(s,font,b,x,y);}
  static void Center(Graphics g,string s,float x,float y,Font f,Color c){SizeF z=g.MeasureString(s,f);TextAt(g,s,x-z.Width/2,y-z.Height/2,f,c);}
  void PaintBoard(object sender,PaintEventArgs ev){Graphics g=ev.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;int w=board.Width,h=board.Height;if(w<=0||h<=0)return;
   if(state==0){cap.Text="C O M P A S S   G A I N";using(var fill=new SolidBrush(Night))g.FillRectangle(fill,20,12,w-40,Math.Min(155,h*.40f));TextAt(g,"A better fit for your own mouse.",40,28,large,Color.White);
    TextAt(g,"Move toward each target and click once, even if you miss.",42,76,norm,Soft);TextAt(g,"We compare your usual aim with a profile fitted to eight directions.",42,102,norm,Soft);
    float y=Math.Min(155,h*.40f)+32;string[] hd={"01   Find your range","02   Fit a profile","03   Compare blind"};string[] de={"4 practice targets. If the base scale feels wrong, press Esc and restart.","48 shots across eight directions. Stay quick, but do not trade accuracy for speed.","32 scored shots plus 8 practice shots. You won’t see which profile is active."};
    for(int i=0;i<3;i++){TextAt(g,hd[i],30,y,stat,Ink);TextAt(g,de[i],32,y+26,norm,Ink2);y+=65;}if(saved!=null&&y+26<h)TextAt(g,"Saved: "+saved.Model+"  •  "+saved.Input,32,y,small,Accent);return;}
   if(state==1){float cx=w/2f,cy=h/2f;if(paused){Center(g,"Paused",cx,cy-19,large,Color.White);Center(g,"Choose Resume when you are ready.",cx,cy+18,norm,Soft);return;}
    if(!active){using(var pen=new Pen(Soft,2)){g.DrawLine(pen,cx-6,cy,cx+6,cy);g.DrawLine(pen,cx,cy-6,cx,cy+6);}Center(g,msg,cx,cy+50,norm,Color.White);return;}
    Trial t=tr[ix];float tx=cx+(float)t.X,ty=cy+(float)t.Y,rad=(float)t.Rad;using(var b=new SolidBrush(Signal))g.FillEllipse(b,tx-rad,ty-rad,2*rad,2*rad);using(var b=new SolidBrush(Night))g.FillEllipse(b,tx-2,ty-2,4,4);
    float mx=(float)Eng.Clamp(cx+move.x,3,w-3),my=(float)Eng.Clamp(cy+move.y,3,h-3);using(var b=new SolidBrush(Color.White))g.FillEllipse(b,mx-3.8f,my-3.8f,7.6f,7.6f);using(var p=new Pen(Night,1))g.DrawEllipse(p,mx-4,my-4,8,8);return;}
   if(state==2)DrawResults(g,w,h);
  }
  void DrawResults(Graphics g,int w,int h){var a=shots.Where(o=>o.T.Kind=="Compare"&&!o.T.Candidate).ToList();var b=shots.Where(o=>o.T.Kind=="Compare"&&o.T.Candidate).ToList();
   double ea=Eng.Med(a.Select(o=>o.Error)),eb=Eng.Med(b.Select(o=>o.Error)),ma=Eng.Med(a.Select(o=>o.Ms)),mb=Eng.Med(b.Select(o=>o.Ms));
   int wins=a.Count(x=>b.First(y=>y.T.Pair==x.T.Pair).Error<x.Error);string verdict=candidate.Model=="Neutral"?"No consistent correction found":eb<ea*.95&&mb<=ma*1.05?"Promising here. Retest before keeping it.":eb>ea*1.05?"Neutral was more accurate in this session.":"No clear accuracy advantage in this session.";
   TextAt(g,verdict,22,7,large,Ink);TextAt(g,"16 matched targets per profile. Smaller errors are better; check speed alongside them.",24,46,small,Ink2);float x1=w*.39f,x2=w*.64f;TextAt(g,"Usual (neutral)",x1,80,stat,Ink);TextAt(g,candidate.Model+" profile",x2,80,stat,Accent);
   string[] names={"Median click error","Median shot time","Hits inside target","Crossed target’s far edge","Radial spread (MAD)"};Func<List<Shot>,string[]> metrics=l=>new[]{Eng.Med(l.Select(o=>o.Error)).ToString("0.0")+" px",Eng.Med(l.Select(o=>o.Ms)).ToString("0")+" ms",l.Count(o=>o.Error<=o.T.Rad)+" / "+l.Count,l.Count(o=>(o.PeakRatio-1)*o.T.R>o.T.Rad)+" / "+l.Count,(100*Eng.Med(l.Select(o=>Math.Abs(o.Ratio-Eng.Med(l.Select(z=>z.Ratio)))))).ToString("0.0")+"% distance"};var va=metrics(a);var vb=metrics(b);
   for(int i=0;i<5;i++){int y=111+i*27;TextAt(g,names[i],24,y,norm,Ink2);TextAt(g,va[i],x1,y,norm,Ink);TextAt(g,vb[i],x2,y,norm,Ink);}
   TextAt(g,"Profile closer on "+wins+" of 16 paired targets. One session is not proof.",24,252,small,Ink2);
   TextAt(g,"Directional gains",24,284,stat,Ink);float gap=(w-46)/8f;for(int i=0;i<8;i++){float xx=24+i*gap;TextAt(g,Dir[i],xx,318,small,Ink2);TextAt(g,candidate.Gains[i].ToString("0.000")+"×",xx,339,stat,Accent);if(!rerun)TextAt(g,shots.Count(o=>o.Useful&&o.T.Kind=="Calibrate"&&o.T.D==i)+" / 6",xx,368,small,Ink2);}
   double drift=Enumerable.Range(0,4).Max(i=>Math.Abs(candidate.Gains[i]-candidate.Gains[i+4]));
   if(drift>.001)TextAt(g,"Asymmetric return: up to "+(drift*100).ToString("0.0")+" px after a 100-base-pixel out-and-back on these eight axes.",24,396,small,Ink2);
   else if(!rerun)TextAt(g,"Counts show usable calibration shots by direction, not comparison scores.",24,396,small,Ink2);
  }
 }
 public static class Program{[STAThread] public static int Main(string[] args){if(args.Length>0&&args[0]=="--self-test")return Checks.Run();MainForm.Dpi();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new MainForm());return 0;}}
}
