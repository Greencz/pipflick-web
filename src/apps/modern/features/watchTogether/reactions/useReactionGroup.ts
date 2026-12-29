import { useWatchGroups } from '../api';
import { useWatchTogether } from '../useWatchTogether';

/** The group this device is watching with, when there is somebody to react to. */
export const useReactionGroup = () => {
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const group = groups?.find(i => i.Id === connectedId);
    return group && group.Members.filter(member => member.IsConnected).length > 1 ? group : undefined;
};
