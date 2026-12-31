/** The part of Google's Cast Application Framework for receivers (v3) that is used here. It comes from a script of Google's. */
declare namespace cast.framework {
    interface Media {
        contentId: string
        contentType: string
        streamType: string
        duration?: number
        hlsSegmentFormat?: string
        hlsVideoSegmentFormat?: string
        metadata?: Record<string, unknown>
    }

    interface PlayerEvent {
        type: string
        endedReason?: string
        ended?: boolean
        isBuffering?: boolean
        detailedErrorCode?: number
        error?: unknown
    }

    interface PlayerManager {
        setMediaElement(element: HTMLMediaElement): void
        addEventListener(type: string | string[], listener: (event: PlayerEvent) => void): void
        load(request: messages.LoadRequestData): Promise<void>
        play(): void
        pause(): void
        stop(): void
        seek(seconds: number): void
        getPlayerState(): string
        getCurrentTimeSec(): number
        getDurationSec(): number
    }

    interface Volume {
        level: number
        muted: boolean
    }

    interface MessageEvent {
        senderId: string
        data: unknown
    }

    class CastReceiverContext {
        static getInstance(): CastReceiverContext;
        getPlayerManager(): PlayerManager;
        start(options: CastReceiverOptions): void;
        addCustomMessageListener(namespace: string, listener: (event: MessageEvent) => void): void;
        sendCustomMessage(namespace: string, senderId: string | undefined, data: unknown): void;
        addEventListener(type: string, listener: () => void): void;
        getDeviceCapabilities(): Record<string, boolean> | null;
        getSystemVolume(): Volume | null;
        setSystemVolumeMuted(isMuted: boolean): void;
        canDisplayType(mimeType: string, codecs?: string, width?: number, height?: number): boolean;
        setLoggerLevel(level: number): void;
    }

    class CastReceiverOptions {
        mediaElement?: HTMLMediaElement;
        useShakaForHls?: boolean;
        playbackConfig?: PlaybackConfig;
        supportedCommands?: number;
    }

    class PlaybackConfig {
        autoResumeDuration?: number;
    }

    const LoggerLevel: { NONE: number };

    namespace messages {
        class LoadRequestData {
            media: Media;
            autoplay: boolean;
            currentTime?: number;
        }
        const Command: Record<'ALL_BASIC_MEDIA', number>;
    }

    namespace system {
        const DeviceCapabilities: Record<'DISPLAY_SUPPORTED' | 'IS_HDR_SUPPORTED', string>;
    }
}
