import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import globalize from 'lib/globalize';

import type { AppFolder, AppKind } from './types';
import { getFolderText, isFolderFine } from './utils';

const PathBox: FC<{ title: string, path?: string | null, note?: string }> = ({ title, path, note }) => (
    <Box sx={{ flex: '1 1 0', minWidth: 0, p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
        <Typography variant='body2' sx={{ color: 'text.secondary' }}>{title}</Typography>
        <Typography component='code' sx={{ display: 'block', mt: 0.5, fontFamily: 'monospace', fontWeight: 600, overflowWrap: 'anywhere' }}>{path || globalize.translate('ConnectedAppsFolderNowhere')}</Typography>
        {note && <Typography variant='body2' sx={{ mt: 0.5, color: 'text.secondary', overflowWrap: 'anywhere' }}>{note}</Typography>}
    </Box>
);

const Steps: FC<{ title: string, steps: string[] }> = ({ title, steps }) => (
    <div>
        <Typography variant='h3' sx={{ mt: 1, mb: 1, fontSize: '1.05rem', fontWeight: 600 }}>{title}</Typography>
        <Stack component='ol' spacing={1} sx={{ m: 0, pl: 3 }}>
            {steps.map(step => <Typography component='li' key={step} sx={{ overflowWrap: 'anywhere' }}>{step}</Typography>)}
        </Stack>
    </div>
);

/** How to give two containers the same folder. */
const HowToFix: FC<{ viewer: AppKind, folder: AppFolder }> = ({ viewer, folder: { Source, Folder, Match, OtherFolder } }) => {
    const what = globalize.translate(Source === 'Radarr' ? 'ConnectedAppsOfFilms' : 'ConnectedAppsOfSeries');
    if (viewer === 'Bazarr') {
        return <Steps title={globalize.translate('ConnectedAppsFixTitle')} steps={[ 1, 2, 3 ].map(i => globalize.translate(`ConnectedAppsFixBazarr${i}`, Source, Folder))} />;
    }
    if (OtherFolder && (Match === 'NotInLibrary' || Match === 'NoLibrary')) {
        return (
            <div>
                <Steps title={globalize.translate('ConnectedAppsFixTitle')} steps={[ 1, 2 ].map(i => globalize.translate(`ConnectedAppsFixLibrary${i}`, what, OtherFolder))} />
                <Button component={Link} to='/dashboard/libraries' variant='outlined' color='inherit' sx={{ minHeight: 44, mt: 2 }}>{globalize.translate('ConnectedAppsToLibraries')}</Button>
            </div>
        );
    }
    return (
        <Stack spacing={1.5}>
            <Steps title={globalize.translate('ConnectedAppsFixUnraid')} steps={[ '1', Match === 'Different' ? 'Other' : '2', '3', '4' ].map(i => globalize.translate(`ConnectedAppsFixFolder${i}`, Source, Folder, what))} />
            <Typography>{globalize.translate('ConnectedAppsFixCompose')}</Typography>
            <Typography component='code' sx={{ display: 'block', p: 1.5, borderRadius: 2, bgcolor: 'action.hover', fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{`- /mnt/user/…:${Folder}`}</Typography>
        </Stack>
    );
};

const ShortReport: FC<{ text: string, folder: AppFolder }> = ({ text, folder: { Folder, OtherFolder, Match } }) => (
    <Alert severity={Match === 'Unproven' ? 'warning' : 'success'}>
        <Typography component='code' sx={{ display: 'block', mb: 0.5, fontFamily: 'monospace', fontWeight: 600, overflowWrap: 'anywhere' }}>{[ ...new Set([ Folder, OtherFolder || Folder ]) ].join(' = ')}</Typography>
        {text}
    </Alert>
);

interface FolderReportProps {
    /** Who is compared with Radarr or Sonarr: Bazarr, or PipFlick when it is one of those two. */
    viewer: AppKind
    folder: AppFolder
    /** With what happens otherwise and how to change it. */
    isFull?: boolean
    /** One line is enough as long as everything is fine. */
    isShort?: boolean
}

/** The same folder from both sides, whether it really is the same, and how sure that is. */
const FolderReport: FC<FolderReportProps> = ({ viewer, folder, isFull, isShort }) => {
    const { Source, Folder, OtherFolder, Library, Match, LibraryFolders } = folder;
    const isFine = isFolderFine(folder);
    const isUnknown = Match === 'NotChecked';
    const isLost = Match === 'NotSeen';
    const isUnproven = Match === 'Unproven';
    const other = viewer === 'Bazarr' ? 'Bazarr' : 'PipFlick';

    const text = getFolderText(viewer, folder) + (isFine && OtherFolder && OtherFolder !== Folder ? ` ${globalize.translate('ConnectedAppsFolderOtherName')}` : '');

    if (isShort && isFine) return <ShortReport text={text} folder={folder} />;

    const what = globalize.translate(Source === 'Radarr' ? 'ConnectedAppsOfFilms' : 'ConnectedAppsOfSeries');
    let note: string | undefined;
    if (Library) note = globalize.translate('ConnectedAppsFolderLibrary', Library);
    else if (isLost && LibraryFolders.length) note = globalize.translate('ConnectedAppsFolderLooked', LibraryFolders.join(', '));

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <PathBox title={globalize.translate('ConnectedAppsFolderTheirs', Source, what)} path={Folder} />
                <PathBox title={globalize.translate('ConnectedAppsFolderOurs', other)} path={isLost && viewer !== 'Bazarr' ? undefined : OtherFolder} note={note} />
            </Stack>
            <Alert severity={isFine && !isUnproven ? 'success' : 'warning'} icon={isUnproven ? false : undefined}>
                {text}
                {!isFine && !isUnknown && (
                    <Typography variant='inherit' sx={{ mt: 1 }}>{globalize.translate(viewer === 'Bazarr' ? 'ConnectedAppsBazarrFolderElse' : `ConnectedApps${Source}FolderElse`)}</Typography>
                )}
            </Alert>
            {isFull && !isFine && !isUnknown && <HowToFix viewer={viewer} folder={folder} />}
        </Stack>
    );
};

export default FolderReport;
