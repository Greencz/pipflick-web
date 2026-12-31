using Windows.ApplicationModel.Activation;
using Windows.UI.ViewManagement;
using Windows.UI.Xaml;

namespace PipFlick
{
    public sealed partial class App : Application
    {
        public App()
        {
            InitializeComponent();
            // The gamepad moves from button to button. Without this it would push a mouse pointer around.
            RequiresPointerMode = ApplicationRequiresPointerMode.WhenRequested;
            // The page has the whole 1920 x 1080 for itself, as on other TVs
            ApplicationViewScaling.TrySetDisableLayoutScaling(true);
        }

        protected override void OnLaunched(LaunchActivatedEventArgs args)
        {
            if (Window.Current.Content == null)
            {
                // Up to the edge of the TV. The page keeps its own distance.
                ApplicationView.GetForCurrentView().SetDesiredBoundsMode(ApplicationViewBoundsMode.UseCoreWindow);
                Window.Current.Content = new MainPage();
            }

            Window.Current.Activate();
        }
    }
}
