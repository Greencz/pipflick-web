/** The page that a TV opens when somebody sends a film to it with Google Cast. */
import { getDeviceProfile } from './deviceProfile';
import { NAMESPACE, obey, readMessage } from './messages';
import { makePlayer } from './player';
import { screen } from './screen';
import { makeServer } from './server';
import { makeSubtitles, readLook } from './subtitles';
import { setLanguage } from './texts';

const { framework } = cast;
const context = framework.CastReceiverContext.getInstance();
const manager = context.getPlayerManager();
const video = document.getElementById('film') as HTMLVideoElement;
const subtitles = makeSubtitles(document.getElementById('subtitles')!, () => video.currentTime);

const player = makePlayer({
    context,
    manager,
    screen,
    subtitles,
    getProfile: (bitrate, isBurnedIn) => {
        const profile = getDeviceProfile(bitrate);
        return isBurnedIn ? { ...profile, SubtitleProfiles: [] } : profile;
    },
    // To everybody who is connected, so that a second phone knows as well
    sender: { send: (type, data) => context.sendCustomMessage(NAMESPACE, undefined, { type, data }) }
});

let access = '';

context.addCustomMessageListener(NAMESPACE, ({ data }) => {
    const message = readMessage(data);
    if (!message) {
        console.warn('[cast] a message without an address or a key');
        return;
    }
    setLanguage(message.language);
    const key = JSON.stringify(message.access);
    if (key !== access) {
        access = key;
        player.setServer(makeServer(message.access));
    }
    if (message.options.items) {
        player.setBitrate(message.maxBitrate ?? 0);
        player.setBurnedIn(message.subtitleBurnIn === 'all');
        subtitles.setLook(readLook(message.subtitleLook, message.subtitleAppearance));
    }
    const isKnown = obey(player, message, isMuted => context.setSystemVolumeMuted(isMuted ?? !context.getSystemVolume()?.muted));
    if (!isKnown) console.warn('[cast] unknown command', message.command);
});

screen.showReady();
manager.setMediaElement(video);

// It would write down addresses with keys in them
context.setLoggerLevel(framework.LoggerLevel.NONE);

const options = new framework.CastReceiverOptions();
options.useShakaForHls = true;
options.playbackConfig = new framework.PlaybackConfig();
// Starts as soon as so many seconds are there. Google waits for twice as many.
options.playbackConfig.autoResumeDuration = 5;
options.supportedCommands = framework.messages.Command.ALL_BASIC_MEDIA;
context.start(options);
