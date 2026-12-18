using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

static class Checks {
    static void Expect(bool ok, string description) {
        if (!ok) throw new Exception(description);
        Console.WriteLine("OK " + description);
    }

    static void Reject(Action test, string description) {
        try { test(); } catch (InvalidDataException) { Expect(true, description); return; }
        throw new Exception(description);
    }

    // Small synthetic fixtures. No game installation, network or real player profile needed.
    static void Fixture(string dir, string version) {
        Directory.CreateDirectory(dir);
        var lines = Launcher.Required.Select(name => {
            var path = Path.Combine(dir, name);
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            File.WriteAllText(path, version);
            using (var s = File.OpenRead(path)) return Launcher.Hash(s) + "  " + name;
        }).ToArray();
        File.WriteAllLines(Path.Combine(dir, "files.sha256"), lines);
    }

    static Asset Describe(string zip) {
        using (var s = File.OpenRead(zip))
            return new Asset {name = "APEX23-Windows-0.5.0.zip", size = s.Length, digest = "sha256:" + Launcher.Hash(s)};
    }

    static void Run(string root) {
        string game = Path.Combine(root, "Game"), old = Path.Combine(root, "Previous");
        string stage = Path.Combine(root, "stage"), zip = Path.Combine(root, "package.zip");
        var first = new Version("0.4.0");
        var next = new Version("0.5.0");
        Fixture(game, "0.4.0");
        Fixture(Path.Combine(root, "payload", "Game"), next.ToString());
        using (var z = ZipFile.Open(zip, ZipArchiveMode.Create)) {
            foreach (var name in Launcher.Required.Concat(new[]{"files.sha256"}))
                z.CreateEntryFromFile(Path.Combine(root, "payload", "Game", name), "Game/" + name);
        }
        var asset = Describe(zip);
        var release = new Release { tag_name = "v0.5.0", assets = new[]{asset} };
        Expect(Launcher.IsSlovenian("sl", null) && Launcher.IsSlovenian("en", new long[]{0x04090409, 0x04240424}) &&
            Launcher.IsSlovenian("de", new long[]{unchecked((long)0xF0A80424)}) && !Launcher.IsSlovenian("en", new long[]{0x04090409, 0x041A041A, 0x20000409}) &&
            !Launcher.IsSlovenian("hr", null) && !Launcher.IsSlovenian("", new long[0]), "launcher language");
        Expect(Launcher.PickLanguage("de", null) == "de" && Launcher.PickLanguage("it", new long[0]) == "it" && Launcher.PickLanguage("fr", null) == "fr" &&
            Launcher.PickLanguage("es", null) == "es" && Launcher.PickLanguage("de", new long[]{0x04240424}) == "sl" && Launcher.PickLanguage("hr", null) == "en" &&
            Launcher.PickLanguage("", null) == "en" && Launcher.PickLanguage(null, null) == "en", "launcher language choice");
        Expect(Launcher.Text("de", "Prekliči", "Cancel") == "Abbrechen" && Launcher.Text("sl", "Prekliči", "Cancel") == "Prekliči" &&
            Launcher.Text("en", "Prekliči", "Cancel") == "Cancel" && Launcher.Text("it", "x", "No such text") == "No such text", "launcher translations");
        // Every launcher language translates every message and keeps its format slots and edges.
        var english = Regex.Matches(File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Launcher.cs")),
            "\\bL\\(\"(?:[^\"\\\\]|\\\\.)*\",\\s*\"((?:[^\"\\\\]|\\\\.)*)\"\\)").Cast<Match>()
            .Select(m => Regex.Unescape(m.Groups[1].Value)).ToList();
        Expect(english.Count == 24, "launcher message count");
        Func<string, string> slots = x => string.Join(",", Regex.Matches(x, "\\{\\d\\}").Cast<Match>().Select(m => m.Value));
        foreach (var table in LauncherText.Table) {
            var bad = english.Where(en => {
                string text;
                return !table.Value.TryGetValue(en, out text) || text.Trim().Length == 0 || text == en || slots(en) != slots(text) ||
                    en.StartsWith(" ") != text.StartsWith(" ") || en.EndsWith(" ") != text.EndsWith(" ") || en.EndsWith("\n") != text.EndsWith("\n");
            }).ToList();
            Expect(bad.Count == 0 && table.Value.Count == english.Count, "launcher " + table.Key + " translates all " + english.Count + " messages" + (bad.Count > 0 ? ": " + bad[0] : ""));
        }
        Expect(Launcher.Select(release, first) == asset, "upgrade");
        release.assets = null;
        Expect(Launcher.Select(release, first) == null, "no assets");
        release.assets = new[]{asset, asset};
        Expect(Launcher.Select(release, first) == null, "ambiguous assets");
        release.assets = new[]{asset};
        Expect(!Launcher.RollBack(0, true, () => true) && Launcher.RollBack(1, true, () => false), "early crash policy");
        Expect(Launcher.RollBack(1, false, () => true) && !Launcher.RollBack(1, false, () => false), "delayed crash prompts");
        Expect(Launcher.Select(release, next) == null && Launcher.Select(release, new Version("0.10.0")) == null, "no reinstall or downgrade");
        release.prerelease = true;
        Expect(Launcher.Select(release, first) == null, "skip preview");
        release.prerelease = false;
        release.tag_name = "v../bad";
        Reject(() => Launcher.Select(release, first), "malformed tag");
        asset.digest = "sha256:" + new string('0', 64);
        Reject(() => Launcher.Unpack(zip, asset, stage, next), "hash mismatch");
        bool stopped = false;
        try { Launcher.Unpack(zip, Describe(zip), stage, next, new CancellationToken(true)); }
        catch (OperationCanceledException) { stopped = true; }
        Expect(stopped && !Directory.Exists(stage), "cancel before extraction");
        Launcher.Unpack(zip, Describe(zip), stage, next);
        Reject(() => Launcher.Verify(stage, first), "wrong internal version");
        Directory.Move(game, old);
        File.WriteAllText(Path.Combine(old, "custom.txt"), "keep");
        Launcher.Recover(root);
        Expect(Launcher.Local(game) == first, "interrupted swap");
        Expect(File.ReadAllText(Path.Combine(game, "custom.txt")) == "keep", "recovery keeps additional files");
        Reject(() => Launcher.Install(root, stage, s => {}), "modified current directory");
        File.Delete(Path.Combine(game, "custom.txt"));
        Reject(() => Launcher.Install(root, stage, s => { throw new InvalidDataException(); }), "launch failure");
        Expect(Launcher.Local(game) == first && Launcher.Local(stage) == next, "rollback");
        Launcher.Install(root, stage, dir => Expect(Launcher.Local(dir) == next, "new game activated"));
        Expect(Launcher.Local(old) == first, "previous retained");
        File.WriteAllText(Path.Combine(old, "custom.txt"), "user data");
        Fixture(stage, "0.6.0");
        Reject(() => Launcher.Install(root, stage, s => {}), "preserve user files");
        File.Delete(Path.Combine(old, "custom.txt"));
        Launcher.Install(root, stage, s => {});
        Expect(Launcher.Local(old) == next, "rotate backup");
        using (var archive = ZipFile.Open(zip, ZipArchiveMode.Update)) archive.CreateEntry("Game/../escape.txt");
        Reject(() => Launcher.Unpack(zip, Describe(zip), stage, next), "path traversal");
        Expect(!File.Exists(Path.Combine(root, "escape.txt")), "staging confined");
    }

    static void Main(string[] args) {
        var root = Path.GetFullPath(".apex-test-" + Guid.NewGuid().ToString("N"));
        try {
            Run(root);
            bool archive = args.Contains("--archive");
            if (archive && args.Contains("--live")) throw new ArgumentException("Choose either --archive or --live.");
            if (args.Contains("--live") || archive) {
                var release = Launcher.Latest(archive);
                Console.WriteLine("GitHub release: " + release.tag_name);
                var version = archive ? new Version("0.5.0") : new Version(File.ReadAllText("VERSION").Trim());
                if (archive) {
                    Expect(release.prerelease && Launcher.Select(release, new Version("0.4.0")) == null, "skip archived preview");
                    release.prerelease = false; // Test the historical download only, never install it.
                }
                Expect(release.tag_name == "v" + version, "published version");
                var asset = Launcher.Select(release, new Version("0.4.0"));
                Expect(Launcher.Select(release, version) == null && asset.name == "APEX23-Windows-" + version + ".zip", "live release");
                var zip = Path.Combine(root, "live.zip");
                Launcher.Download(version, asset, zip, CancellationToken.None, p => {});
                Expect(Describe(zip).digest == asset.digest && Describe(zip).size == asset.size, "live download digest and size");
                using (var z = ZipFile.OpenRead(zip)) {
                    var names = new HashSet<string>(z.Entries.Select(e => e.FullName), StringComparer.OrdinalIgnoreCase);
                    Expect(names.Count == z.Entries.Count && names.Remove("Apex23.exe") &&
                        names.Remove("Game/files.sha256"), "unique entries and outer launcher");
                    Expect(Launcher.Required.All(name => names.Contains("Game/" + name)), "game runtime");
                    using (var v = new StreamReader(z.GetEntry("Game/VERSION").Open()))
                        Expect(v.ReadToEnd().Trim() == version.ToString(), "internal version");
                    using (var reader = new StreamReader(z.GetEntry("Game/files.sha256").Open())) {
                        string line;
                        while ((line = reader.ReadLine()) != null) {
                            if (!names.Remove("Game/" + line.Substring(66))) throw new InvalidDataException();
                            using (var s = z.GetEntry("Game/" + line.Substring(66)).Open())
                                if (Launcher.Hash(s) != line.Substring(0, 64)) throw new InvalidDataException();
                        }
                        Expect(names.Count == 0, "live package files and checksums");
                    }
                }
            }
        } finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
}
