using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Web.WebView2.Core;
using Windows.ApplicationModel;
using Windows.ApplicationModel.Resources;
using Windows.Data.Json;
using Windows.Security.ExchangeActiveSyncProvisioning;
using Windows.Storage;
using Windows.System.UserProfile;
using Windows.UI.Core;
using Windows.UI.Xaml;
using Windows.UI.Xaml.Controls;

namespace PipFlick
{
    /// <summary>
    /// One WebView2 over the whole screen. It shows the first screen that lies in the app, and then the PipFlick somebody chose, as
    /// a page of its own and not inside of the first one: most servers at home have no https, and a page inside another one would
    /// not be allowed to be without it. What the pages ask for stands in page.js.
    /// </summary>
    public sealed partial class MainPage : Page
    {
        /// <summary>The names under .example belong to nobody. What the first screen remembers is kept under this one.</summary>
        private const string StartHost = "pipflick.example";
        private const string StartPage = "https://" + StartHost + "/index.html";
        private const string MessageStart = "pipflick:";

        /// <summary>The page gets the B button first. See PipFlickBack in page.js.</summary>
        private const int BackDelay = 150;

        /// <summary>What WebView2 still has to write down, a sign-in for example, before the app is gone.</summary>
        private const int ExitDelay = 500;

        private static readonly HttpClient Http = new HttpClient
        {
            // A disk that slept needs a moment
            Timeout = TimeSpan.FromSeconds(8),
            MaxResponseContentBufferSize = 256 * 1024,
        };

        private readonly Picture _picture = new Picture();
        private WebView2 _web;
        private bool _doesPageListen;
        private bool _isLeaving;

        public MainPage()
        {
            InitializeComponent();
            Loaded += OnLoaded;
            SystemNavigationManager.GetForCurrentView().BackRequested += OnBackRequested;
            Window.Current.Activated += (sender, e) => FocusPage();
            Application.Current.LeavingBackground += OnLeavingBackground;
        }

        private async void OnLoaded(object sender, RoutedEventArgs e)
        {
            Loaded -= OnLoaded;
            await OpenAsync();
        }

        private async Task OpenAsync()
        {
            try
            {
                var language = GlobalizationPreferences.Languages.FirstOrDefault() ?? "en-US";
                var arguments = $"--lang={language} --autoplay-policy=no-user-gesture-required";
                var device = GetDeviceName();
                if (device == "Xbox Series S")
                {
                    // Texts are missing there after a pause, https://github.com/jellyfin/jellyfin-xbox/issues/126
                    arguments += " --disable-gpu-rasterization";
                }

                Environment.SetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", arguments);
                Environment.SetEnvironmentVariable("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "00000000");

                _web = new WebView2();
                Root.Children.Insert(0, _web);
                await _web.EnsureCoreWebView2Async();

                var core = _web.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                // Its list of suggestions sends the keyboard away
                core.Settings.IsGeneralAutofillEnabled = false;
                // The web client knows an Xbox by this
                core.Settings.UserAgent += " WebView2 Xbox";

                var folder = Path.Combine(Package.Current.InstalledLocation.Path, "Web");
                core.SetVirtualHostNameToFolderMapping(StartHost, folder, CoreWebView2HostResourceAccessKind.Deny);
                await core.AddScriptToExecuteOnDocumentCreatedAsync(await GetScriptAsync(device));

                core.WebMessageReceived += OnMessage;
                core.NavigationStarting += OnNavigationStarting;
                core.NavigationCompleted += OnNavigationCompleted;
                core.NewWindowRequested += (sender, e) => e.Handled = true;
                core.ProcessFailed += OnProcessFailed;
                core.Navigate(StartPage);
            }
            catch (Exception)
            {
                Problem.Text = ResourceLoader.GetForCurrentView().GetString("CannotStart");
                Problem.Visibility = Visibility.Visible;
            }
        }

        private static string GetDeviceName()
        {
            try
            {
                var name = new EasClientDeviceInformation().SystemProductName;
                return name != null && name.StartsWith("Xbox", StringComparison.OrdinalIgnoreCase) ? name : "Xbox";
            }
            catch (Exception)
            {
                return "Xbox";
            }
        }

        private async Task<string> GetScriptAsync(string device)
        {
            var file = await Package.Current.InstalledLocation.GetFileAsync("page.js");
            var can = _picture.GetAbilities();
            can["name"] = JsonValue.CreateStringValue(device);
            return $"window.PipFlickXbox = {can.Stringify()};\n{await FileIO.ReadTextAsync(file)}";
        }

        private void FocusPage()
        {
            if (_web?.CoreWebView2 != null)
            {
                _web.Focus(FocusState.Programmatic);
            }
        }

        private void OpenStart(string word) => _web.CoreWebView2.Navigate($"{StartPage}#{word}");

        private void OnNavigationStarting(CoreWebView2 sender, CoreWebView2NavigationStartingEventArgs e)
        {
            // A new page has no film, whatever the last one had
            _doesPageListen = false;
            _picture.KeepAwake(false);
            _ = _picture.ResetAsync();
        }

        private void OnNavigationCompleted(CoreWebView2 sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            // Cancelled means that another page is on its way
            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled && !IsStart(sender.Source))
            {
                OpenStart("gone");
                return;
            }

            FocusPage();
        }

        private void OnProcessFailed(CoreWebView2 sender, CoreWebView2ProcessFailedEventArgs e)
        {
            switch (e.ProcessFailedKind)
            {
                case CoreWebView2ProcessFailedKind.BrowserProcessExited:
                    _ = Dispatcher.RunAsync(CoreDispatcherPriority.Low, async () =>
                    {
                        Root.Children.Remove(_web);
                        _web.Close();
                        await OpenAsync();
                    });
                    break;
                case CoreWebView2ProcessFailedKind.RenderProcessExited:
                    // The first screen opens the last PipFlick again
                    sender.Navigate(StartPage);
                    break;
            }
        }

        private async void OnBackRequested(object sender, BackRequestedEventArgs e)
        {
            if (_web?.CoreWebView2 == null)
            {
                return;
            }

            // Otherwise the console closes the app
            e.Handled = true;
            if (_doesPageListen)
            {
                await Task.Delay(BackDelay);
                await _web.ExecuteScriptAsync("window.PipFlickBack && window.PipFlickBack()");
            }
            else
            {
                // Something that is not a PipFlick, nobody should get stuck there
                OpenStart("servers");
            }
        }

        private async void OnLeavingBackground(object sender, LeavingBackgroundEventArgs e)
        {
            FocusPage();
            await _picture.RestoreAsync();
        }

        private async void OnMessage(CoreWebView2 sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            string message;
            try
            {
                message = e.TryGetWebMessageAsString();
            }
            catch (Exception)
            {
                // Not a text, so not for the app
                return;
            }

            if (message == null || !message.StartsWith(MessageStart, StringComparison.Ordinal))
            {
                return;
            }

            var parts = message.Substring(MessageStart.Length).Split(new[] { ' ' }, 2);
            JsonObject details = null;
            if (parts.Length > 1 && !JsonObject.TryParse(parts[1], out details))
            {
                return;
            }

            switch (parts[0])
            {
                case "hello":
                    _doesPageListen = true;
                    break;
                case "exit":
                    await ExitAsync();
                    break;
                case "servers":
                    OpenStart("servers");
                    break;
                case "awake":
                    _picture.KeepAwake(true);
                    break;
                case "rest":
                    _picture.KeepAwake(false);
                    break;
                case "picture" when details == null:
                    await _picture.ResetAsync();
                    break;
                case "picture":
                    await _picture.MatchAsync(new Film(details));
                    if (!_isLeaving)
                    {
                        sender.PostWebMessageAsString(MessageStart + "picture");
                    }

                    break;
                case "load" when details != null && IsStart(e.Source):
                    // Only for the first screen, or any page could look around the home
                    var answer = new JsonObject
                    {
                        ["id"] = JsonValue.CreateStringValue(details.GetNamedString("id", string.Empty)),
                        ["text"] = await LoadAsync(details.GetNamedString("url", string.Empty)),
                    };
                    sender.PostWebMessageAsJson(answer.Stringify());
                    break;
            }
        }

        private static bool IsStart(string address) =>
            Uri.TryCreate(address, UriKind.Absolute, out var uri) && uri.Scheme == "https" && uri.Host == StartHost;

        private static async Task<IJsonValue> LoadAsync(string address)
        {
            try
            {
                using (var response = await Http.GetAsync(new Uri(address)))
                {
                    if (response.StatusCode == HttpStatusCode.OK)
                    {
                        return JsonValue.CreateStringValue(await response.Content.ReadAsStringAsync());
                    }
                }
            }
            catch (Exception)
            {
                // Nobody there, too slow, or not an address
            }

            return JsonValue.CreateNullValue();
        }

        private async Task ExitAsync()
        {
            if (_isLeaving)
            {
                return;
            }

            _isLeaving = true;
            _picture.KeepAwake(false);
            await _picture.ResetAsync();
            _web.Close();
            await Task.Delay(ExitDelay);
            Application.Current.Exit();
        }
    }
}
