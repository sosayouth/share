using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Drawing;
using System.Windows.Forms;
using System.Text;
using System.Web.Script.Serialization;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Collections.Generic;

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
                mode = ChooseMode(root, node, app);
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
    private static string ChooseMode(string root, string node, string app)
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
            form.ClientSize = new Size(510, 414);
            form.Font = new Font("Malgun Gothic", 10F);
            form.BackColor = Color.White;
            string selected = null;
            var title = new Label { Text = "SHARE", Font = new Font("Malgun Gothic", 24F, FontStyle.Bold), Location = new Point(24, 16), AutoSize = true, ForeColor = Color.FromArgb(16,44,66) };
            form.Controls.Add(title);
            form.Controls.Add(new Label { Text = "사용할 연결 방식을 선택하세요.", Location = new Point(24, 68), AutoSize = true });
            var lan = new Button { Text = "교육·회의 모드  |  다른 PC · 스마트폰 참여", Location = new Point(24, 108), Size = new Size(462, 52), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(16,44,66), ForeColor = Color.White };
            var local = new Button { Text = "한 PC 시험 모드  |  다른 기기 접속 불가", Location = new Point(24, 171), Size = new Size(462, 52) };
            var check = new Button { Text = "기관망 설정 점검  |  서버 실행 없이 확인", Location = new Point(24, 234), Size = new Size(462, 43) };
            var setup = new Button { Text = "기관망 최초 설정 / 변경 (전산 담당자)", Location = new Point(24, 286), Size = new Size(462, 43) };
            var note = new Label { Text = "교육·회의 모드는 기관 승인 및 신뢰된 HTTPS 인증서가 필요합니다.\r\n인증서 경고를 무시하거나 방화벽을 변경하지 않습니다.", Location = new Point(24, 342), Size = new Size(462, 60) };
            lan.Click += delegate { if (!File.Exists(Path.Combine(root, "LAN_PROFILE.json")) && !ConfigureLan(form, root, node, app)) return; selected = "--lan"; form.Close(); };
            local.Click += delegate { selected = "--local"; form.Close(); };
            check.Click += delegate { selected = "--lan-ready"; form.Close(); };
            setup.Click += delegate { ConfigureLan(form, root, node, app); };
            form.Controls.AddRange(new Control[] { lan, local, check, setup, note });
            form.ShowDialog();
            return selected;
        }
    }
    private static bool IsPrivate(string ip)
    {
        System.Net.IPAddress parsed;
        if (!System.Net.IPAddress.TryParse(ip, out parsed) || parsed.AddressFamily != AddressFamily.InterNetwork) return false;
        byte[] b = parsed.GetAddressBytes();
        return b[0] == 10 || (b[0] == 172 && b[1] >= 16 && b[1] <= 31) || (b[0] == 192 && b[1] == 168);
    }
    private sealed class NetworkChoice
    {
        public string Name, Address;
        public override string ToString() { return Name + "  |  " + Address; }
    }
    private static bool ConfigureLan(Form owner, string root, string node, string app)
    {
        string profile = Path.Combine(root, "LAN_PROFILE.json");
        using (var form = new Form())
        {
            form.Text = "SHARE - 기관망 설정";
            form.StartPosition = FormStartPosition.CenterParent;
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.MaximizeBox = false;
            form.MinimizeBox = false;
            form.AutoScaleMode = AutoScaleMode.Dpi;
            form.ClientSize = new Size(600, 420);
            form.Font = new Font("Malgun Gothic", 10F);
            var network = new ComboBox { Location = new Point(20, 42), Size = new Size(560, 30), DropDownStyle = ComboBoxStyle.DropDownList };
            try {
                var seen = new HashSet<string>();
                foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (adapter.OperationalStatus != OperationalStatus.Up) continue;
                    foreach (var a in adapter.GetIPProperties().UnicastAddresses)
                    {
                        string ip = a.Address.ToString();
                        if (IsPrivate(ip) && seen.Add(ip)) network.Items.Add(new NetworkChoice { Name = adapter.Name, Address = ip });
                    }
                }
            } catch (Exception e) { MessageBox.Show(owner, e.Message, "네트워크 조회 실패"); return false; }
            var host = new TextBox { Location = new Point(20, 110), Width = 560 };
            var cert = new TextBox { Location = new Point(20, 177), Width = 450 };
            var key = new TextBox { Location = new Point(20, 244), Width = 450 };
            var certBrowse = new Button { Text = "찾아보기", Location = new Point(478, 175), Size = new Size(102, 30) };
            var keyBrowse = new Button { Text = "찾아보기", Location = new Point(478, 242), Size = new Size(102, 30) };
            Action<TextBox> browse = delegate(TextBox box) { using (var dialog = new OpenFileDialog()) { dialog.CheckFileExists = true; dialog.Filter = "PEM 파일 (*.pem;*.crt;*.key)|*.pem;*.crt;*.key|모든 파일 (*.*)|*.*"; if (dialog.ShowDialog(form) == DialogResult.OK) box.Text = dialog.FileName; } };
            certBrowse.Click += delegate { browse(cert); };
            keyBrowse.Click += delegate { browse(key); };
            var approved = new CheckBox { Text = "기관 전산 담당자가 네트워크 및 TCP 8788 사용을 승인했습니다.", Location = new Point(20, 294), Size = new Size(560, 35) };
            var save = new Button { Text = "검증 후 저장", Location = new Point(302, 350), Size = new Size(145, 45) };
            var cancel = new Button { Text = "취소", Location = new Point(455, 350), Size = new Size(125, 45), DialogResult = DialogResult.Cancel };
            form.CancelButton = cancel;
            form.Controls.AddRange(new Control[] {
                new Label { Text = "1. 승인된 네트워크 선택", Location = new Point(20, 16), AutoSize = true }, network,
                new Label { Text = "2. 인증서 DNS 이름 (IP 인증서라면 비워 두세요)", Location = new Point(20, 84), AutoSize = true }, host,
                new Label { Text = "3. 기관 TLS 인증서 체인 (PEM)", Location = new Point(20, 151), AutoSize = true }, cert, certBrowse,
                new Label { Text = "4. 기관 TLS 개인키 파일 (PEM)", Location = new Point(20, 218), AutoSize = true }, key, keyBrowse,
                approved, save, cancel });
            var serializer = new JavaScriptSerializer();
            if (File.Exists(profile))
            {
                try {
                    var current = serializer.Deserialize<Dictionary<string, object>>(File.ReadAllText(profile, Encoding.UTF8));
                    for (int i = 0; i < network.Items.Count; i++) if (((NetworkChoice)network.Items[i]).Address == Convert.ToString(current["bind"])) network.SelectedIndex = i;
                    host.Text = Convert.ToString(current["host"]); cert.Text = Convert.ToString(current["certPath"]); key.Text = Convert.ToString(current["keyPath"]);
                } catch { /* Invalid previous profile may be replaced only by explicit validated save. */ }
            }
            bool saved = false;
            save.Click += delegate {
                var choice = network.SelectedItem as NetworkChoice;
                if (choice == null || !approved.Checked || String.IsNullOrWhiteSpace(cert.Text) || String.IsNullOrWhiteSpace(key.Text)) {
                    MessageBox.Show(form, "네트워크, 승인 여부 및 인증서 파일을 확인하세요.", "입력 확인"); return;
                }
                var data = new Dictionary<string, object> { {"format","SHARE_LAN_PROFILE_V1"}, {"approved",true}, {"bind",choice.Address}, {"host",host.Text.Trim()}, {"certPath",cert.Text.Trim()}, {"keyPath",key.Text.Trim()} };
                string json = serializer.Serialize(data);
                save.Enabled = false;
                try {
                    var start = new ProcessStartInfo { FileName=node, WorkingDirectory=app, Arguments="portable-start.mjs --lan-validate-input", UseShellExecute=false, CreateNoWindow=true, RedirectStandardInput=true, RedirectStandardOutput=true, RedirectStandardError=true, StandardOutputEncoding=Encoding.UTF8, StandardErrorEncoding=Encoding.UTF8 };
                    start.EnvironmentVariables.Remove("NODE_OPTIONS"); start.EnvironmentVariables.Remove("NODE_PATH"); start.EnvironmentVariables["SHARE_LAN"]="0";
                    using (var child = Process.Start(start))
                    {
                        if (child == null) throw new InvalidOperationException("설정 검증을 시작하지 못했습니다.");
                        var bytes = Encoding.UTF8.GetBytes(json);
                        child.StandardInput.BaseStream.Write(bytes, 0, bytes.Length); child.StandardInput.Close();
                        var output = child.StandardOutput.ReadToEndAsync(); var error = child.StandardError.ReadToEndAsync();
                        if (!child.WaitForExit(15000)) { child.Kill(); throw new InvalidOperationException("설정 검증 시간 초과. DNS 및 네트워크를 확인하세요."); }
                        if (child.ExitCode != 0 || !output.Result.Contains("SHARE_LAN_PROFILE_VALID ")) throw new InvalidOperationException(error.Result.Trim());
                    }
                    if (File.Exists(profile) && MessageBox.Show(form, "기존 기관망 설정을 교체하시겠습니까?", "설정 변경", MessageBoxButtons.YesNo) != DialogResult.Yes) return;
                    string temp = Path.Combine(root, ".LAN_PROFILE." + Guid.NewGuid().ToString("N") + ".tmp");
                    try { File.WriteAllText(temp,json + "\r\n",new UTF8Encoding(false)); if (File.Exists(profile)) File.Replace(temp,profile,null); else File.Move(temp,profile); }
                    finally { if (File.Exists(temp)) File.Delete(temp); }
                    saved = true; form.Close();
                } catch (Exception e) { MessageBox.Show(form, e.Message, "기관망 설정 검증 실패", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
                finally { save.Enabled = true; }
            };
            form.ShowDialog(owner);
            return saved;
        }
    }
    private static void PauseOnError()
    {
        try { if (!Console.IsInputRedirected) { Console.WriteLine("Press Enter to close."); Console.ReadLine(); } }
        catch { }
    }
}
