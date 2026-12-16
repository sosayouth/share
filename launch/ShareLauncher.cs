using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;

internal static class ShareLauncher
{
    private const string ExpectedNode = "f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825";

    private static int Main(string[] args)
    {
        try
        {
            if (args.Length > 1) return 2;
            string mode = args.Length == 0 ? "" : args[0].ToLowerInvariant();
            if (mode != "" && mode != "--check" && mode != "--ready" && mode != "--no-browser" && mode != "--lan" && mode != "--lan-check")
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
            bool preflight = mode == "--check" || mode == "--ready";
            var info = new ProcessStartInfo
            {
                FileName = node,
                WorkingDirectory = app,
                Arguments = preflight ? "preflight.mjs" + (mode == "--ready" ? " --ready" : "") : "portable-start.mjs" + (mode == "" ? "" : " " + mode),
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
                    if ((mode == "" || mode == "--lan") && code != 0) PauseOnError();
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
    private static void PauseOnError()
    {
        try { if (!Console.IsInputRedirected) { Console.WriteLine("Press Enter to close."); Console.ReadLine(); } }
        catch { }
    }
}
