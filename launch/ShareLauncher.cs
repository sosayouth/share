using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Drawing;
using System.Windows.Forms;

internal static class ShareLauncher
{
    private const string ExpectedNode = "f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825";

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length > 1) return 2;
            string mode = args.Length == 0 ? "" : args[0].ToLowerInvariant();
            if (mode != "" && mode != "--check" && mode != "--ready" && mode != "--no-browser" && mode != "--lan" && mode != "--lan-check" && mode != "--lan-ready" && mode != "--local")
                return 2;
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string node = Path.Combine(root, "runtime", "node.exe");
            string app = Path.Combine(root, "app");
            if (!Environment.Is64BitOperatingSystem)
                throw new InvalidOperationException("Windows x64 is required.");
            if (!File.Exists(node)) throw new InvalidOperationException("Bundled runtime is missing.");
            string hash;
            using (var stream = File.OpenRead(node))
            using (var sha = SHA256.Create())
                hash = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
            if (!String.Equals(hash, ExpectedNode, StringComparison.Ordinal))
                throw new InvalidOperationException("Bundled runtime integrity check failed.");
            if (mode == "")
            {
                mode = ChooseMode();
                if (mode == null) return 0;
            }
            bool preflight = mode == "--check" || mode == "--ready";
            var info = new ProcessStartInfo
            {
                FileName = node,
                WorkingDirectory = app,
                Arguments = preflight ? "preflight.mjs" + (mode == "--ready" ? " --ready" : "") : "portable-start.mjs" + (mode == "--local" ? "" : " " + mode),
                UseShellExecute = false
            };
            info.EnvironmentVariables.Remove("NODE_OPTIONS");
            info.EnvironmentVariables.Remove("NODE_PATH");
            info.EnvironmentVariables["SHARE_LAN"] = "0";
            // Both launcher and child receive Ctrl+C in the shared console.
            // Keep this launcher alive while the child shuts down.
            ConsoleCancelEventHandler keepLauncher = delegate(object sender, ConsoleCancelEventArgs e) { e.Cancel = true; };
            Console.CancelKeyPress += keepLauncher;
            try
            {
                using (var child = Process.Start(info))
                {
                    if (child == null) throw new InvalidOperationException("SHARE could not start.");
                    child.WaitForExit();
                    int code = child.ExitCode;
                    if ((mode == "--local" || mode == "--lan" || mode == "--lan-ready") && (code != 0 || mode == "--lan-ready")) PauseOnError();
                    return code;
                }
            }
            finally { Console.CancelKeyPress -= keepLauncher; }
        }
        catch (Exception e)
        {
            Console.Error.WriteLine("SHARE: " + e.Message);
            if (args.Length == 0) PauseOnError();
            return 1;
        }
    }
    private static string ChooseMode()
    {
        Application.EnableVisualStyles();
        using (var form = new Form())
        {
            form.Text = "SHARE - 시작";
            form.StartPosition = FormStartPosition.CenterScreen;
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.MaximizeBox = false;
            form.MinimizeBox = false;
            form.AutoScaleMode = AutoScaleMode.Dpi;
            form.ClientSize = new Size(510, 360);
            form.Font = new Font("Malgun Gothic", 10F);
            form.BackColor = Color.White;
            string selected = null;
            var title = new Label { Text = "SHARE", Font = new Font("Malgun Gothic", 24F, FontStyle.Bold), Location = new Point(24, 16), AutoSize = true, ForeColor = Color.FromArgb(16,44,66) };
            form.Controls.Add(title);
            form.Controls.Add(new Label { Text = "사용할 연결 방식을 선택하세요.", Location = new Point(24, 68), AutoSize = true });
            var lan = new Button { Text = "교육·회의 모드  |  다른 PC · 스마트폰 참여", Location = new Point(24, 108), Size = new Size(462, 52), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(16,44,66), ForeColor = Color.White };
            var local = new Button { Text = "한 PC 시험 모드  |  다른 기기 접속 불가", Location = new Point(24, 171), Size = new Size(462, 52) };
            var check = new Button { Text = "기관망 설정 점검  |  서버 실행 없이 확인", Location = new Point(24, 234), Size = new Size(462, 43) };
            var note = new Label { Text = "교육·회의 모드는 기관 승인 및 신뢰된 HTTPS 인증서가 필요합니다.\r\n인증서 경고를 무시하거나 방화벽을 변경하지 않습니다.", Location = new Point(24, 290), Size = new Size(462, 60) };
            lan.Click += delegate { selected = "--lan"; form.Close(); };
            local.Click += delegate { selected = "--local"; form.Close(); };
            check.Click += delegate { selected = "--lan-ready"; form.Close(); };
            form.Controls.AddRange(new Control[] { lan, local, check, note });
            form.ShowDialog();
            return selected;
        }
    }
    private static void PauseOnError()
    {
        try { if (!Console.IsInputRedirected) { Console.WriteLine("Press Enter to close."); Console.ReadLine(); } }
        catch { }
    }
}
