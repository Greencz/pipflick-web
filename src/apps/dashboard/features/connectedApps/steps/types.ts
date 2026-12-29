import type { ConnectedApps } from '../types';

export interface StepProps {
    apps: ConnectedApps
    /** Goes to the next screen. */
    onNext: () => void
}
