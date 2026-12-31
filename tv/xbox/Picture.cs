using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Windows.Data.Json;
using Windows.Graphics.Display.Core;
using Windows.System.Display;

namespace PipFlick
{
    /// <summary>What has to be known about a film to show it well. Comes from page.js.</summary>
    internal sealed class Film
    {
        public Film(JsonObject details)
        {
            Width = details.GetNamedNumber("width", 0);
            Rate = details.GetNamedNumber("rate", 0);
            Range = details.GetNamedString("range", string.Empty);
        }

        public double Width { get; }

        /// <summary>Pictures in a second.</summary>
        public double Rate { get; }

        /// <summary>VideoRangeType of the server: SDR, HDR10, HLG, DOVI, DOVIWithHDR10 and so on.</summary>
        public string Range { get; }
    }

    /// <summary>
    /// Switches the TV to the frame rate and the HDR of a film, and keeps the screen saver away. After FullScreenManager.cs of
    /// https://github.com/jellyfin/jellyfin-xbox (GPL-2.0). Everything here belongs to the thread of the window.
    /// </summary>
    internal sealed class Picture
    {
        /// <summary>A TV is black for a while after it switched. The film should not begin in the dark.</summary>
        private const int SettleTime = 2000;
        private const double SameRate = 0.5;
        private const int MostTries = 3;

        private readonly DisplayRequest _request = new DisplayRequest();
        private readonly SemaphoreSlim _turn = new SemaphoreSlim(1);
        private bool _isAwake;
        private bool _isChanged;
        private Film _film;

        /// <summary>Gets what the TV can show. Without a TV, on a computer, nothing is said and the web client decides.</summary>
        public JsonObject GetAbilities()
        {
            var can = new JsonObject();
            var modes = GetModes(HdmiDisplayInformation.GetForCurrentView());
            if (modes.Count > 0)
            {
                can["hdr10"] = JsonValue.CreateBooleanValue(modes.Any(mode => mode.IsSmpte2084Supported));
                can["dolbyVision"] = JsonValue.CreateBooleanValue(modes.Any(mode => mode.IsDolbyVisionLowLatencySupported));
                can["uhd"] = JsonValue.CreateBooleanValue(modes.Any(mode => mode.ResolutionWidthInRawPixels >= 3840));
            }

            return can;
        }

        public void KeepAwake(bool isAwake)
        {
            if (_isAwake == isAwake)
            {
                return;
            }

            try
            {
                if (isAwake)
                {
                    _request.RequestActive();
                }
                else
                {
                    _request.RequestRelease();
                }

                _isAwake = isAwake;
            }
            catch (Exception)
            {
                // Not while the app is in the background
            }
        }

        public Task MatchAsync(Film film)
        {
            _film = film;
            return InTurnAsync(SwitchAsync);
        }

        public Task ResetAsync()
        {
            _film = null;
            return InTurnAsync(SwitchAsync);
        }

        /// <summary>The console has its usual picture again after somebody was elsewhere.</summary>
        public Task RestoreAsync() => _film == null ? Task.CompletedTask : InTurnAsync(SwitchAsync);

        private static List<HdmiDisplayMode> GetModes(HdmiDisplayInformation hdmi) =>
            hdmi == null ? new List<HdmiDisplayMode>() : hdmi.GetSupportedDisplayModes().Where(mode => !mode.StereoEnabled).ToList();

        private static HdmiDisplayHdrOption GetHdr(string range, IReadOnlyCollection<HdmiDisplayMode> modes)
        {
            // Only profile 5 has nothing but Dolby Vision. A TV without it gets the film from the server without HDR.
            if (range == "DOVI")
            {
                return modes.Any(mode => mode.IsDolbyVisionLowLatencySupported) ? HdmiDisplayHdrOption.DolbyVisionLowLatency : HdmiDisplayHdrOption.None;
            }

            var isHdr = range.StartsWith("HDR", StringComparison.Ordinal) || range == "HLG"
                || (range.StartsWith("DOVIWith", StringComparison.Ordinal) && range != "DOVIWithSDR");
            return isHdr && modes.Any(mode => mode.IsSmpte2084Supported) ? HdmiDisplayHdrOption.Eotf2084 : HdmiDisplayHdrOption.None;
        }

        private static bool CanShow(HdmiDisplayMode mode, HdmiDisplayHdrOption hdr) =>
            hdr == HdmiDisplayHdrOption.None
            || (hdr == HdmiDisplayHdrOption.DolbyVisionLowLatency && mode.IsDolbyVisionLowLatencySupported)
            || (hdr == HdmiDisplayHdrOption.Eotf2084 && mode.IsSmpte2084Supported);

        /// <summary>How badly a frame rate fits: the same is best, then twice as many, then the one that is there already.</summary>
        private static double GetMisfit(HdmiDisplayMode mode, double rate, HdmiDisplayMode current)
        {
            var same = Math.Abs(mode.RefreshRate - rate);
            var twice = Math.Abs(mode.RefreshRate - (2 * rate));
            if (rate > 0 && same <= SameRate)
            {
                return same;
            }

            if (rate > 0 && twice <= SameRate)
            {
                return 1 + twice;
            }

            return 10 + Math.Abs(mode.RefreshRate - current.RefreshRate);
        }

        private static bool IsSame(HdmiDisplayMode one, HdmiDisplayMode other) =>
            one.ResolutionWidthInRawPixels == other.ResolutionWidthInRawPixels
            && one.ResolutionHeightInRawPixels == other.ResolutionHeightInRawPixels
            && Math.Abs(one.RefreshRate - other.RefreshRate) < 0.01;

        private async Task InTurnAsync(Func<Task> action)
        {
            await _turn.WaitAsync();
            try
            {
                await action();
            }
            catch (Exception)
            {
                // The film plays with the picture that is there
            }
            finally
            {
                _turn.Release();
            }
        }

        private async Task SwitchAsync()
        {
            var film = _film;
            var hdmi = HdmiDisplayInformation.GetForCurrentView();
            if (hdmi == null)
            {
                return;
            }

            if (film == null)
            {
                if (_isChanged)
                {
                    _isChanged = false;
                    await hdmi.SetDefaultDisplayModeAsync();
                }

                return;
            }

            var modes = GetModes(hdmi);
            var current = hdmi.GetCurrentDisplayMode();
            var hdr = GetHdr(film.Range, modes);
            var able = modes.Where(mode => CanShow(mode, hdr)).ToList();
            if (able.Count == 0 || current == null)
            {
                return;
            }

            // Never smaller than now, or the page would get smaller too, and no larger than the film needs
            var width = Math.Max(current.ResolutionWidthInRawPixels, Math.Min(film.Width, able.Max(mode => mode.ResolutionWidthInRawPixels)));
            var best = able
                .OrderBy(mode => mode.ResolutionWidthInRawPixels < width)
                .ThenBy(mode => GetMisfit(mode, film.Rate, current))
                .ThenBy(mode => Math.Abs(mode.ResolutionWidthInRawPixels - width))
                .ThenByDescending(mode => hdr != HdmiDisplayHdrOption.None && mode.ColorSpace == HdmiDisplayColorSpace.BT2020)
                .ThenByDescending(mode => mode.BitsPerPixel)
                .Take(MostTries)
                .ToList();

            if (!_isChanged && hdr == HdmiDisplayHdrOption.None && IsSame(best[0], current))
            {
                return;
            }

            foreach (var mode in best)
            {
                if (await hdmi.RequestSetCurrentDisplayModeAsync(mode, hdr))
                {
                    _isChanged = true;
                    await Task.Delay(SettleTime);
                    return;
                }
            }
        }
    }
}
