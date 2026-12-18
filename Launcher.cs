using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed class Asset {
    public string name { get; set; }
    public string digest { get; set; }
    public long size { get; set; }
}
internal sealed class Release {
    public string tag_name { get; set; }
    public bool draft { get; set; }
    public bool prerelease { get; set; }
    public Asset[] assets { get; set; }
}

internal static class Launcher {
    const string Title = "APEX 23";
    const string Repo = "Urh2006/APEX23";
    const long MaxBytes = 512L * 1024 * 1024;
    // The launcher runs before the game. Slovenian when Windows is Slovenian or a Slovenian keyboard is installed,
    // else the Windows display language when the launcher has its text (German, Italian, French, Spanish), else English.
    internal static readonly string Language = DetectLanguage();
    internal static readonly bool Slovenian = Language == "sl";
    // The low word of a keyboard layout handle is its language id; 0x24 is the primary language id of Slovenian.
    // Reading the handle avoids InputLanguage.Culture, which throws for layouts without a culture.
    internal static bool IsSlovenian(string uiLanguage, IEnumerable<long> keyboardLayouts) {
        return uiLanguage == "sl" || (keyboardLayouts ?? Enumerable.Empty<long>()).Any(h => (h & 0x3FF) == 0x24);
    }
    internal static string PickLanguage(string uiLanguage, IEnumerable<long> keyboardLayouts) {
        if (IsSlovenian(uiLanguage, keyboardLayouts)) return "sl";
        return uiLanguage != null && LauncherText.Table.ContainsKey(uiLanguage) ? uiLanguage : "en";
    }
    static string DetectLanguage() {
        string ui = "";
        try { ui = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName; } catch { }
        try { return PickLanguage(ui, InputLanguage.InstalledInputLanguages.Cast<InputLanguage>().Select(l => l.Handle.ToInt64()).ToList()); }
        catch { return PickLanguage(ui, null); }
    }
    internal static string L(string sl, string en) { return Text(Language, sl, en); }
    // The English text is the key; a missing translation falls back to English.
    internal static string Text(string language, string sl, string en) {
        if (language == "sl") return sl;
        Dictionary<string, string> table;
        string text;
        return LauncherText.Table.TryGetValue(language ?? "", out table) && table.TryGetValue(en, out text) ? text : en;
    }
    internal static readonly string[] Required = {
        "Apex23.exe", "VERSION", "src/index.html", "Microsoft.Web.WebView2.Core.dll",
        "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll", "nvdaControllerClient.dll"
    };

    internal static string Hash(Stream stream) {
        using (var h = SHA256.Create())
            return BitConverter.ToString(h.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
    }

    static Version Parse(string value) {
        if (value == null || !Regex.IsMatch(value, @"\A(0|[1-9][0-9]{0,5})(\.(0|[1-9][0-9]{0,5})){2}\z"))
            throw new InvalidDataException(L("Neveljavna različica.", "Invalid version."));
        return new Version(value);
    }

    internal static Version Local(string dir) {
        foreach (var name in Required)
            if (!File.Exists(Path.Combine(dir, name))) throw new InvalidDataException(L("Manjka ", "Missing ") + name);
        return Parse(File.ReadAllText(Path.Combine(dir, "VERSION")).Trim());
    }

    internal static Asset Select(Release release, Version current) {
        if (release == null || release.draft || release.prerelease || release.tag_name == null ||
            !release.tag_name.StartsWith("v", StringComparison.Ordinal)) return null;
        if (release.tag_name == "v0.4") return null; // Legacy release without launcher.
        var next = Parse(release.tag_name.Substring(1));
        if (next <= current) return null;
        var expected = "APEX23-Windows-" + next + ".zip";
        var matches = (release.assets ?? new Asset[0]).Where(a => a != null && a.name == expected).ToArray();
        if (matches.Length != 1) return null;
        var file = matches[0];
        if (file.size < 1 || file.size > MaxBytes ||
            !Regex.IsMatch(file.digest ?? "", @"\Asha256:[0-9a-f]{64}\z"))
            throw new InvalidDataException(L("Neveljaven paket.", "Invalid package."));
        return file;
    }

    static HttpWebResponse Get(string url, int timeout, bool asset, CancellationToken cancel = default(CancellationToken)) {
        // The Framework compiler can use legacy defaults that reject SystemDefault.
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        // Never send credentials. Only allow the GitHub release CDN redirect.
        for (int i = 0; i < 2; i++) {
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = "APEX23-Windows";
            req.AllowAutoRedirect = false;
            req.Timeout = req.ReadWriteTimeout = timeout;
            cancel.ThrowIfCancellationRequested();
            HttpWebResponse res;
            using (cancel.Register(req.Abort)) res = (HttpWebResponse)req.GetResponse();
            if (res.StatusCode == HttpStatusCode.OK) return res;
            using (res) {
                Uri dest;
                if (!asset || res.StatusCode != HttpStatusCode.Found ||
                    !Uri.TryCreate(res.Headers["Location"], UriKind.Absolute, out dest) ||
                    dest.Scheme != "https" || !dest.IsDefaultPort || dest.UserInfo.Length != 0 ||
                    (dest.Host != "release-assets.githubusercontent.com" && dest.Host != "objects.githubusercontent.com")) break;
                url = dest.AbsoluteUri;
            }
        }
        throw new InvalidDataException(L("Nedovoljena preusmeritev.", "Redirect not allowed."));
    }

    internal static Release Latest(bool testArchive = false) {
        string path = testArchive ? "tags/v0.5.0" : "latest";
        using (var response = Get("https://api.github.com/repos/" + Repo + "/releases/" + path, 3500, false))
        using (var reader = new StreamReader(response.GetResponseStream())) {
            char[] json = new char[262144];
            int n = reader.ReadBlock(json, 0, json.Length);
            if (n == json.Length) throw new InvalidDataException();
            return new JavaScriptSerializer().Deserialize<Release>(new string(json, 0, n));
        }
    }

    internal static void Download(Version next, Asset asset, string zip, CancellationToken cancel, Action<int> progress) {
        string url = "https://github.com/" + Repo + "/releases/download/v" + next + "/" + asset.name;
        using (var response = Get(url, 15000, true, cancel))
        using (cancel.Register(response.Close))
        using (var source = response.GetResponseStream())
        using (var output = new FileStream(zip, FileMode.CreateNew, FileAccess.Write)) {
            var buffer = new byte[65536];
            int last = -1;
            var clock = Stopwatch.StartNew();
            int n;
            while ((n = source.Read(buffer, 0, buffer.Length)) > 0) {
                cancel.ThrowIfCancellationRequested();
                if (clock.Elapsed.TotalMinutes > 10 || output.Length + n > asset.size)
                    throw new InvalidDataException(L("Prenos je presegel omejitev.", "The download took too long or was larger than expected."));
                output.Write(buffer, 0, n);
                int percent = (int)(100 * output.Length / asset.size);
                if (last != percent) progress(last = percent);
            }
        }
    }

    static string SafeName(string name) {
        foreach (var part in name.Split('/')) {
            if (!Regex.IsMatch(part, @"\A[A-Za-z0-9_-][A-Za-z0-9_.-]*\z") || part.EndsWith(".") ||
                Regex.IsMatch(part, @"\A(con|prn|aux|nul|com\d|lpt\d)(\.|\z)", RegexOptions.IgnoreCase))
                throw new InvalidDataException(L("Neveljavna pot.", "Invalid path."));
        }
        return name.Replace('/', Path.DirectorySeparatorChar);
    }

    static IEnumerable<string> Files(string dir) {
        if ((File.GetAttributes(dir) & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException();
        foreach (var f in Directory.GetFiles(dir)) {
            if ((File.GetAttributes(f) & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException();
            yield return f;
        }
        foreach (var child in Directory.GetDirectories(dir))
            foreach (var f in Files(child)) yield return f;
    }

    // Reject partial releases, and never prune a backup containing extra or edited files.
    internal static void Verify(string dir, Version expected, CancellationToken cancel = default(CancellationToken), bool allowExtra = false) {
        var files = new HashSet<string>(Files(dir), StringComparer.OrdinalIgnoreCase);
        var manifest = Path.Combine(dir, "files.sha256");
        if (!files.Remove(manifest) || new FileInfo(manifest).Length > 2097152) throw new InvalidDataException();
        foreach (var line in File.ReadLines(manifest)) {
            cancel.ThrowIfCancellationRequested();
            if (line.Length < 67 || line.Substring(64, 2) != "  ") throw new InvalidDataException();
            var file = Path.Combine(dir, SafeName(line.Substring(66)));
            if (!files.Remove(file)) throw new InvalidDataException();
            using (var s = File.OpenRead(file))
                if (Hash(s) != line.Substring(0, 64)) throw new InvalidDataException(L("Vsebina se ne ujema.", "Contents do not match."));
        }
        if ((!allowExtra && files.Count != 0) || Local(dir) != expected) throw new InvalidDataException(L("Napačna vsebina paketa.", "Wrong package contents."));
    }

    internal static void Unpack(string zip, Asset asset, string stage, Version next, CancellationToken cancel = default(CancellationToken)) {
        cancel.ThrowIfCancellationRequested();
        using (var stream = File.OpenRead(zip)) {
            if (stream.Length != asset.size || "sha256:" + Hash(stream) != asset.digest)
                throw new InvalidDataException(L("Kontrolna vsota paketa ni pravilna.", "The package checksum is wrong."));
            stream.Position = 0;
            using (var archive = new ZipArchive(stream, ZipArchiveMode.Read)) {
                if (archive.Entries.Count > 8192) throw new InvalidDataException();
                long total = 0;
                foreach (var e in archive.Entries) {
                    cancel.ThrowIfCancellationRequested();
                    if (e.FullName == "Apex23.exe") continue; // Stable bootstrap stays installed.
                    if (!e.FullName.StartsWith("Game/", StringComparison.Ordinal) || e.Length > MaxBytes ||
                        (total += e.Length) > 2 * MaxBytes) throw new InvalidDataException();
                    string path = Path.Combine(stage, SafeName(e.FullName.Substring(5)));
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    using (var source = e.Open())
                    using (var dest = new FileStream(path, FileMode.CreateNew, FileAccess.Write)) {
                        var buffer = new byte[65536];
                        int n;
                        while ((n = source.Read(buffer, 0, buffer.Length)) != 0) {
                            cancel.ThrowIfCancellationRequested();
                            if (dest.Length + n > e.Length) throw new InvalidDataException();
                            dest.Write(buffer, 0, n);
                        }
                    }
                }
            }
        }
        Verify(stage, next, cancel);
    }

    internal static void Recover(string root) {
        var current = Path.Combine(root, "Game");
        var old = Path.Combine(root, "Previous");
        if (!Directory.Exists(current) && Directory.Exists(old)) {
            Verify(old, Local(old), allowExtra: true);
            Directory.Move(old, current);
        }
    }

    internal static void Install(string root, string stage, Action<string> start) {
        var current = Path.Combine(root, "Game");
        var old = Path.Combine(root, "Previous");
        try {
            Verify(current, Local(current));
            if (Directory.Exists(old)) Verify(old, Local(old));
        } catch (InvalidDataException ex) {
            throw new InvalidDataException(L("Datoteke v Game ali Previous so spremenjene. Shrani svoje spremembe in razširi celoten ZIP v prazno mapo.", "Files in Game or Previous were changed. Save your changes and extract the complete ZIP into an empty folder."), ex);
        }
        if (Directory.Exists(old)) {
            string retired = Path.Combine(Path.GetDirectoryName(stage), "retired");
            Directory.Move(old, retired);
            Directory.Delete(retired, true);
        }
        Directory.Move(current, old);
        try {
            Directory.Move(stage, current);
            try { start(current); }
            catch {
                // Never remove files added during the first play session.
                Verify(current, Local(current));
                for (int attempt = 0; ; attempt++) {
                    try { Directory.Move(current, stage); break; }
                    catch (IOException) { if (attempt == 4) throw; }
                    catch (UnauthorizedAccessException) { if (attempt == 4) throw; }
                    Thread.Sleep(250);
                }
                throw;
            }
        } catch { Recover(root); throw; }
    }

    internal static bool RollBack(int code, bool early, Func<bool> ask) {
        return code != 0 && (early || ask());
    }

    static void Play(string dir, bool updated = false) {
        using (var game = Process.Start(new ProcessStartInfo(Path.Combine(dir, "Apex23.exe")) {
            WorkingDirectory = dir, UseShellExecute = false
        })) {
            bool early = game.WaitForExit(10000);
            if (!early) game.WaitForExit();
            if (updated && RollBack(game.ExitCode, early, () => MessageBox.Show(
                L("Igra se je po posodobitvi nepričakovano zaprla. Povrnem prejšnjo različico?", "The game closed unexpectedly after the update. Restore the previous version?"), Title,
                MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes))
                throw new InvalidDataException(L("Prejšnja različica je obnovljena.", "The previous version was restored."));
            if (!updated && game.ExitCode != 0)
                MessageBox.Show(L("Igra se je nepričakovano zaprla. Če obstaja mapa Previous, lahko v njej zaženeš Apex23.exe.", "The game closed unexpectedly. If there is a Previous folder, you can run Apex23.exe from it."), Title);
        }
    }

    static bool Offer(string root, Version current) {
        var check = Task.Run(() => Latest());
        if (!check.Wait(4000)) return false;
        var release = check.Result;
        Asset asset;
        try { asset = Select(release, current); }
        catch (InvalidDataException) { return false; }
        if (asset == null) return false;
        var next = Parse(release.tag_name.Substring(1));
        if (MessageBox.Show(string.Format(L("Na voljo je APEX 23 {0}. Prenesem in namestim posodobitev z GitHuba ({1} MB)? Če izbereš Ne, se bo zagnala različica {2}.",
            "APEX 23 {0} is available. Download and install the update from GitHub ({1} MB)? If you choose No, version {2} will start."),
            next, Math.Ceiling(asset.size / 1048576.0), current),
            Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes)
            return false;
        var temp = Path.Combine(root, ".apex-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        try {
            var zip = Path.Combine(temp, "update.zip");
            var stage = Path.Combine(temp, "next");
            using (var cancel = new CancellationTokenSource())
            using (var form = new Form { Text = Title, ClientSize = new Size(410, 115), StartPosition = FormStartPosition.CenterScreen }) {
                var status = new Label { Text = L("Prenašam posodobitev …", "Downloading update …"), Dock = DockStyle.Top, Height = 35 };
                var bar = new ProgressBar { AccessibleName = L("Prenos posodobitve", "Update download"), Dock = DockStyle.Top };
                var stop = new Button { Text = L("Prekliči", "Cancel"), Dock = DockStyle.Bottom, Height = 35 };
                form.Controls.AddRange(new Control[]{bar, status, stop});
                form.CancelButton = stop;
                bool done = false;
                Exception error = null;
                stop.Click += (o, e) => form.Close();
                form.FormClosing += (o, e) => {
                    if (!done) { e.Cancel = true; cancel.Cancel(); stop.Enabled = false; status.Text = L("Preklicujem …", "Cancelling …"); }
                };
                form.Shown += async (o, e) => {
                    stop.Focus();
                    try {
                        await Task.Run(() => {
                            Download(next, asset, zip, cancel.Token, percent => form.BeginInvoke(new Action(() => {
                                bar.Value = percent;
                                if (!cancel.IsCancellationRequested)
                                    status.Text = percent == 100 ? L("Preverjam datoteke …", "Checking files …") : L("Preneseno ", "Downloaded ") + percent + " %";
                            })));
                            cancel.Token.ThrowIfCancellationRequested();
                            Unpack(zip, asset, stage, next, cancel.Token);
                        });
                    } catch (Exception ex) { error = ex; }
                    done = true;
                    form.Close();
                };
                form.ShowDialog();
                if (cancel.IsCancellationRequested) return false;
                if (error != null) throw error;
            }
            File.Delete(zip);
            Install(root, stage, dir => Play(dir, true));
            return true;
        } finally {
            try { Directory.Delete(temp, true); } catch (IOException) {} catch (UnauthorizedAccessException) {}
        }
    }

    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string game = Path.Combine(root, "Game");
        using (var gate = new Mutex(false, @"Local\APEX23-Windows-Launcher")) {
            try {
                try { if (!gate.WaitOne(0)) { MessageBox.Show(L("APEX 23 že deluje.", "APEX 23 is already running."), Title); return; } }
                catch (AbandonedMutexException) {}
                Recover(root);
                var version = Local(game);
                if (!args.Contains("--offline")) {
                    try { if (Offer(root, version)) return; }
                    catch (AggregateException) { /* GitHub unavailable. Play offline. */ }
                    catch (InvalidDataException ex) {
                        MessageBox.Show(ex.Message + L(" Zaganjam nameščeno igro.", " Starting the installed game."), Title);
                    }
                    catch (Exception) {
                        MessageBox.Show(L("Posodobitev ni uspela. Preveri povezavo, prostor in dovoljenja za pisanje. Zaganjam nameščeno igro.", "The update failed. Check the connection, free space and write permissions. Starting the installed game."), Title);
                    }
                }
                Play(game);
            } catch (Exception ex) {
                MessageBox.Show(L("Igre ni mogoče zagnati. Razširi celoten paket ZIP v svojo mapo.\n", "The game cannot start. Extract the complete ZIP package into its own folder.\n") + ex.Message, Title);
            }
        }
    }
}

// Launcher messages in German, Italian, French and Spanish, keyed by the English text passed to Launcher.L.
internal static class LauncherText {
    internal static readonly Dictionary<string, Dictionary<string, string>> Table = new Dictionary<string, Dictionary<string, string>> {
        { "de", new Dictionary<string, string> {
            { "Invalid version.", "Ungültige Version." },
            { "Missing ", "Es fehlt " },
            { "Invalid package.", "Ungültiges Paket." },
            { "Redirect not allowed.", "Umleitung nicht erlaubt." },
            { "The download took too long or was larger than expected.", "Der Download hat zu lange gedauert oder war größer als erwartet." },
            { "Invalid path.", "Ungültiger Pfad." },
            { "Contents do not match.", "Der Inhalt stimmt nicht überein." },
            { "Wrong package contents.", "Falscher Paketinhalt." },
            { "The package checksum is wrong.", "Die Prüfsumme des Pakets ist falsch." },
            { "Files in Game or Previous were changed. Save your changes and extract the complete ZIP into an empty folder.", "Dateien in Game oder Previous wurden geändert. Sichere deine Änderungen und entpacke das vollständige ZIP in einen leeren Ordner." },
            { "The game closed unexpectedly after the update. Restore the previous version?", "Das Spiel wurde nach dem Update unerwartet beendet. Vorherige Version wiederherstellen?" },
            { "The previous version was restored.", "Die vorherige Version wurde wiederhergestellt." },
            { "The game closed unexpectedly. If there is a Previous folder, you can run Apex23.exe from it.", "Das Spiel wurde unerwartet beendet. Wenn es einen Ordner Previous gibt, kannst du Apex23.exe darin starten." },
            { "APEX 23 {0} is available. Download and install the update from GitHub ({1} MB)? If you choose No, version {2} will start.", "APEX 23 {0} ist verfügbar. Update von GitHub herunterladen und installieren ({1} MB)? Wenn du Nein wählst, startet Version {2}." },
            { "Downloading update …", "Update wird heruntergeladen …" },
            { "Update download", "Update-Download" },
            { "Cancel", "Abbrechen" },
            { "Cancelling …", "Wird abgebrochen …" },
            { "Checking files …", "Dateien werden geprüft …" },
            { "Downloaded ", "Heruntergeladen " },
            { "APEX 23 is already running.", "APEX 23 läuft bereits." },
            { " Starting the installed game.", " Das installierte Spiel wird gestartet." },
            { "The update failed. Check the connection, free space and write permissions. Starting the installed game.", "Das Update ist fehlgeschlagen. Prüfe Verbindung, freien Speicher und Schreibrechte. Das installierte Spiel wird gestartet." },
            { "The game cannot start. Extract the complete ZIP package into its own folder.\n", "Das Spiel kann nicht starten. Entpacke das vollständige ZIP-Paket in einen eigenen Ordner.\n" }
        } },
        { "it", new Dictionary<string, string> {
            { "Invalid version.", "Versione non valida." },
            { "Missing ", "Manca " },
            { "Invalid package.", "Pacchetto non valido." },
            { "Redirect not allowed.", "Reindirizzamento non consentito." },
            { "The download took too long or was larger than expected.", "Il download è durato troppo o era più grande del previsto." },
            { "Invalid path.", "Percorso non valido." },
            { "Contents do not match.", "Il contenuto non corrisponde." },
            { "Wrong package contents.", "Contenuto del pacchetto errato." },
            { "The package checksum is wrong.", "Il checksum del pacchetto è errato." },
            { "Files in Game or Previous were changed. Save your changes and extract the complete ZIP into an empty folder.", "I file in Game o Previous sono stati modificati. Salva le tue modifiche ed estrai lo ZIP completo in una cartella vuota." },
            { "The game closed unexpectedly after the update. Restore the previous version?", "Il gioco si è chiuso inaspettatamente dopo l’aggiornamento. Ripristinare la versione precedente?" },
            { "The previous version was restored.", "La versione precedente è stata ripristinata." },
            { "The game closed unexpectedly. If there is a Previous folder, you can run Apex23.exe from it.", "Il gioco si è chiuso inaspettatamente. Se esiste una cartella Previous, puoi avviare Apex23.exe da lì." },
            { "APEX 23 {0} is available. Download and install the update from GitHub ({1} MB)? If you choose No, version {2} will start.", "È disponibile APEX 23 {0}. Scaricare e installare l’aggiornamento da GitHub ({1} MB)? Se scegli No, verrà avviata la versione {2}." },
            { "Downloading update …", "Download dell’aggiornamento …" },
            { "Update download", "Download dell’aggiornamento" },
            { "Cancel", "Annulla" },
            { "Cancelling …", "Annullamento …" },
            { "Checking files …", "Controllo dei file …" },
            { "Downloaded ", "Scaricato " },
            { "APEX 23 is already running.", "APEX 23 è già in esecuzione." },
            { " Starting the installed game.", " Avvio il gioco installato." },
            { "The update failed. Check the connection, free space and write permissions. Starting the installed game.", "L’aggiornamento non è riuscito. Controlla la connessione, lo spazio libero e i permessi di scrittura. Avvio il gioco installato." },
            { "The game cannot start. Extract the complete ZIP package into its own folder.\n", "Il gioco non può avviarsi. Estrai il pacchetto ZIP completo in una cartella dedicata.\n" }
        } },
        { "fr", new Dictionary<string, string> {
            { "Invalid version.", "Version non valide." },
            { "Missing ", "Fichier manquant : " },
            { "Invalid package.", "Paquet non valide." },
            { "Redirect not allowed.", "Redirection non autorisée." },
            { "The download took too long or was larger than expected.", "Le téléchargement a pris trop de temps ou était plus volumineux que prévu." },
            { "Invalid path.", "Chemin non valide." },
            { "Contents do not match.", "Le contenu ne correspond pas." },
            { "Wrong package contents.", "Contenu du paquet incorrect." },
            { "The package checksum is wrong.", "La somme de contrôle du paquet est incorrecte." },
            { "Files in Game or Previous were changed. Save your changes and extract the complete ZIP into an empty folder.", "Des fichiers de Game ou Previous ont été modifiés. Sauvegardez vos modifications et extrayez le ZIP complet dans un dossier vide." },
            { "The game closed unexpectedly after the update. Restore the previous version?", "Le jeu s’est fermé de manière inattendue après la mise à jour. Restaurer la version précédente ?" },
            { "The previous version was restored.", "La version précédente a été restaurée." },
            { "The game closed unexpectedly. If there is a Previous folder, you can run Apex23.exe from it.", "Le jeu s’est fermé de manière inattendue. S’il existe un dossier Previous, vous pouvez y lancer Apex23.exe." },
            { "APEX 23 {0} is available. Download and install the update from GitHub ({1} MB)? If you choose No, version {2} will start.", "APEX 23 {0} est disponible. Télécharger et installer la mise à jour depuis GitHub ({1} Mo) ? Si vous choisissez Non, la version {2} démarrera." },
            { "Downloading update …", "Téléchargement de la mise à jour …" },
            { "Update download", "Téléchargement de la mise à jour" },
            { "Cancel", "Annuler" },
            { "Cancelling …", "Annulation …" },
            { "Checking files …", "Vérification des fichiers …" },
            { "Downloaded ", "Téléchargé " },
            { "APEX 23 is already running.", "APEX 23 est déjà en cours d’exécution." },
            { " Starting the installed game.", " Lancement du jeu installé." },
            { "The update failed. Check the connection, free space and write permissions. Starting the installed game.", "La mise à jour a échoué. Vérifiez la connexion, l’espace libre et les droits d’écriture. Lancement du jeu installé." },
            { "The game cannot start. Extract the complete ZIP package into its own folder.\n", "Le jeu ne peut pas démarrer. Extrayez le paquet ZIP complet dans son propre dossier.\n" }
        } },
        { "es", new Dictionary<string, string> {
            { "Invalid version.", "Versión no válida." },
            { "Missing ", "Falta " },
            { "Invalid package.", "Paquete no válido." },
            { "Redirect not allowed.", "Redirección no permitida." },
            { "The download took too long or was larger than expected.", "La descarga tardó demasiado o era más grande de lo esperado." },
            { "Invalid path.", "Ruta no válida." },
            { "Contents do not match.", "El contenido no coincide." },
            { "Wrong package contents.", "Contenido del paquete incorrecto." },
            { "The package checksum is wrong.", "La suma de comprobación del paquete es incorrecta." },
            { "Files in Game or Previous were changed. Save your changes and extract the complete ZIP into an empty folder.", "Se han modificado archivos en Game o Previous. Guarda tus cambios y extrae el ZIP completo en una carpeta vacía." },
            { "The game closed unexpectedly after the update. Restore the previous version?", "El juego se cerró inesperadamente tras la actualización. ¿Restaurar la versión anterior?" },
            { "The previous version was restored.", "Se ha restaurado la versión anterior." },
            { "The game closed unexpectedly. If there is a Previous folder, you can run Apex23.exe from it.", "El juego se cerró inesperadamente. Si existe una carpeta Previous, puedes ejecutar Apex23.exe desde ella." },
            { "APEX 23 {0} is available. Download and install the update from GitHub ({1} MB)? If you choose No, version {2} will start.", "APEX 23 {0} está disponible. ¿Descargar e instalar la actualización desde GitHub ({1} MB)? Si eliges No, se iniciará la versión {2}." },
            { "Downloading update …", "Descargando la actualización …" },
            { "Update download", "Descarga de la actualización" },
            { "Cancel", "Cancelar" },
            { "Cancelling …", "Cancelando …" },
            { "Checking files …", "Comprobando archivos …" },
            { "Downloaded ", "Descargado " },
            { "APEX 23 is already running.", "APEX 23 ya se está ejecutando." },
            { " Starting the installed game.", " Iniciando el juego instalado." },
            { "The update failed. Check the connection, free space and write permissions. Starting the installed game.", "La actualización ha fallado. Comprueba la conexión, el espacio libre y los permisos de escritura. Iniciando el juego instalado." },
            { "The game cannot start. Extract the complete ZIP package into its own folder.\n", "El juego no puede iniciarse. Extrae el paquete ZIP completo en su propia carpeta.\n" }
        } }
    };
}
