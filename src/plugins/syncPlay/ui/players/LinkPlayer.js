/**
 * Module that manages the player of addresses from the internet.
 * @module plugins/syncPlay/ui/players/LinkPlayer
 */

import NoActivePlayer from './NoActivePlayer';
import * as Helper from '../../core/Helper';

/**
 * Class that manages the player of addresses from the internet, see features/watchTogether/links/linkStage.
 */
class LinkPlayer extends NoActivePlayer {
    static type = 'linkstage';

    localBindToPlayer() {
        super.localBindToPlayer();
        this.player.listener = this;
    }

    localUnbindFromPlayer() {
        super.localUnbindFromPlayer();
        if (this.player.listener === this) this.player.listener = undefined;
    }

    /**
     * Tells the group that the picture stands still.
     * @param {boolean} isAd Whether it is most likely an advertisement, for which everybody waits.
     */
    onHold(isAd) {
        this.playbackCore.onBuffering(isAd);
    }

    isPlaybackActive() {
        return this.player.isActive();
    }

    isPlaying() {
        return this.player.isPlaying();
    }

    currentTime() {
        return this.player.getTime();
    }

    hasPlaybackRate() {
        return this.player.speedSteps !== 'none';
    }

    getSpeedSteps() {
        return this.player.speedSteps;
    }

    setPlaybackRate(value) {
        this.player.setRate(value);
    }

    getPlaybackRate() {
        return this.player.getRate();
    }

    getBufferedSeconds() {
        return this.player.getBufferedSeconds();
    }

    getPicture() {
        return this.player.getPicture();
    }

    getCurrentItemId() {
        return this.player.getLinkId();
    }

    localUnpause() {
        this.player.play();
    }

    localPause() {
        this.player.pause();
    }

    localSeek(positionTicks) {
        this.player.seek(positionTicks / Helper.TicksPerMillisecond);
    }

    localStop() {
        return this.player.close();
    }

    localSendCommand() {
        // The page has its own controls.
    }

    localSetRepeatMode() {
        // The queue of the group knows it.
    }

    localSetQueueShuffleMode() {
        // The queue of the group knows it.
    }
}

export default LinkPlayer;
