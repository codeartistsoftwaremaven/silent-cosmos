using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Reflection;

[assembly: AssemblyTitle("Silent Cosmos")]
[assembly: AssemblyVersion("3.2.0.0")]

static class Launcher {
    const string Host = "127.0.0.1:4187";
    const string Origin = "http://" + Host + "/";
    static readonly Dictionary<string,string> Files = new Dictionary<string,string>(StringComparer.Ordinal);
    static readonly Dictionary<string,string> Mime = new Dictionary<string,string> {
        {".html","text/html; charset=utf-8"}, {".js","text/javascript; charset=utf-8"},
        {".css","text/css; charset=utf-8"}, {".png","image/png"}, {".svg","image/svg+xml"},
        {".webp","image/webp"}, {".jpg","image/jpeg"}, {".jpeg","image/jpeg"},
        {".woff2","font/woff2"}, {".txt","text/plain; charset=utf-8"}
    };
    static void Serve(object state) {
        using (var client = (TcpClient)state) {
            try {
                client.ReceiveTimeout = 4000;
                client.SendTimeout = 10000;
                var stream = client.GetStream();
                var buffer = new byte[16384];
                int n=0;
                while (n<buffer.Length) {
                    int count=stream.Read(buffer,n,buffer.Length-n);
                    if(count<=0)return;
                    n+=count;
                    if(n>=4 && buffer[n-4]==13 && buffer[n-3]==10 && buffer[n-2]==13 && buffer[n-1]==10)break;
                }
                var headers=Encoding.ASCII.GetString(buffer,0,n).Split(new string[]{"\r\n"},StringSplitOptions.None);
                var req=headers[0].Split(' ');
                bool local=Array.Exists(headers,h=>h.Equals("Host: "+Host,StringComparison.OrdinalIgnoreCase));
                string file=null;
                bool found=local && req.Length==3 && (req[0]=="GET"||req[0]=="HEAD") &&
                    Files.TryGetValue(req[1].Split('?')[0],out file);
                var data=found?File.ReadAllBytes(file):new byte[0];
                string head="HTTP/1.1 "+(found?"200 OK":"404 Not Found")+"\r\nConnection: close\r\nCache-Control: no-cache\r\n"+
                    "X-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\nX-Frame-Options: DENY\r\n"+
                    "Content-Type: "+(found?Mime[Path.GetExtension(file)]:"text/plain")+"\r\nContent-Length: "+data.Length+"\r\n\r\n";
                var hbytes=Encoding.ASCII.GetBytes(head);
                stream.Write(hbytes,0,hbytes.Length);
                if(found && req[0]=="GET")stream.Write(data,0,data.Length);
            } catch(IOException) {} catch(SocketException) {}
        }
    }
    [STAThread]
    static int Main(string[] args) {
        bool test=Array.IndexOf(args,"--self-test")>=0;
        var listener = new TcpListener(IPAddress.Loopback,4187);
        try {
            string root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"dist");
            foreach(string path in Directory.GetFiles(root,"*",SearchOption.AllDirectories)) {
                if(Mime.ContainsKey(Path.GetExtension(path)))Files.Add(path.Substring(root.Length).Replace('\\','/'),path);
            }
            Files.Add("/",Files["/index.html"]);
            listener.ExclusiveAddressUse=true;
            listener.Start(32);
            var loop=new Thread(delegate(){
                try {while(true)ThreadPool.QueueUserWorkItem(Serve,listener.AcceptTcpClient());}
                catch(SocketException) {} catch(ObjectDisposedException) {}
            });
            loop.IsBackground=true;
            loop.Start();
            if(test){
                using(var web=new WebClient()){
                    web.Proxy=null;
                    foreach(var entry in Files)if(web.DownloadData(Origin+entry.Key.Substring(1)).Length!=new FileInfo(entry.Value).Length)return 3;
                    if(!web.DownloadString(Origin).Contains("id=\"root\""))return 4;
                }
                return 0;
            }
            string edge=null;
            foreach(var dir in new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles,Environment.SpecialFolder.LocalApplicationData}){
                var path=Path.Combine(Environment.GetFolderPath(dir),@"Microsoft\Edge\Application\msedge.exe");
                if(File.Exists(path)){edge=path;break;}
            }
            if(edge==null)throw new FileNotFoundException("请先安装 Microsoft Edge。");
            var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SilentCosmos","Profile");
            Directory.CreateDirectory(profile);
            var options="--user-data-dir=\""+profile+"\" --no-first-run --no-default-browser-check --disable-background-mode --app="+Origin;
            using(var app=Process.Start(new ProcessStartInfo(edge,options){ UseShellExecute=false }))app.WaitForExit();
            return 0;
        } catch(Exception e) {
            if(!test)MessageBox.Show(e is SocketException?"本地端口 4187 已占用，请关闭其他游戏窗口后重试。":e.Message,"寂静星海");
            return 1;
        } finally {listener.Stop();}
    }
}
