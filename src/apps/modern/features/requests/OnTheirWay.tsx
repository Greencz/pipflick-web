import ButtonBase from '@mui/material/ButtonBase';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import AskDialog from './AskDialog';
import MediaPoster from './MediaPoster';
import PlayButton from './PlayButton';
import Progress from './Progress';
import type { FoundMedia, MediaRequest } from './types';
import { describeWish, getDownloadDetails, getEpisodesText, getNextTryText, getProgressText, isLive } from './utils';

import './requests.scss';

/** What comes below the first line, when there is more to say. */
const getMore = (request: MediaRequest) => {
    if (request.State !== 'OnItsWay') return '';
    if (request.Problem === 'Slow') return getNextTryText(request.DateNextTry);
    return request.Problem === 'None' && request.Step === 'Searching' ? globalize.translate('RequestSearchingHelp') : '';
};

const Coming: FC<{ request: MediaRequest, onOpen: (request: MediaRequest) => void }> = ({ request, onOpen }) => {
    const onClick = useCallback(() => onOpen(request), [ onOpen, request ]);
    const isHere = request.State === 'Arrived';
    const isTroubled = isLive(request) && request.Problem !== 'None';
    const isMoving = request.State === 'OnItsWay' && request.Step === 'Downloading' && typeof request.Progress === 'number';
    const text = [ isMoving && globalize.translate('RequestPercent', request.Progress), isMoving && !isTroubled ? getDownloadDetails(request) : getProgressText(request) ].filter(Boolean).join(' · ');
    const more = getMore(request);
    const episodes = getEpisodesText(request);
    return (
        <Paper component='li' sx={{ display: 'flex', alignItems: 'center', borderRadius: 4, overflow: 'hidden' }}>
            <ButtonBase onClick={onClick} sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1.5, p: 1.5, textAlign: 'left', font: 'inherit' }}>
                <span className='poster' style={{ width: '3.4em', flexShrink: 0, marginBottom: '-0.5em' }}><MediaPoster title={request.Title} url={request.PosterUrl} /></span>
                <Stack component='span' sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography component='span' sx={{ fontWeight: 650, overflowWrap: 'anywhere' }}>{request.Title}</Typography>
                    <Typography component='span' variant='body2' className={isTroubled ? 'isTroubled' : undefined} sx={{ color: isHere ? 'success.light' : 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{text}</Typography>
                    {episodes && <Typography component='span' variant='body2' sx={{ color: 'success.light' }}>{episodes}</Typography>}
                    {more && <Typography component='span' variant='body2' sx={{ color: 'text.secondary' }}>{more}</Typography>}
                    {isMoving && <span style={{ marginTop: 6 }}><Progress value={request.Progress ?? 0} title={request.Title} /></span>}
                </Stack>
            </ButtonBase>
            {(isHere || episodes) && request.ItemId && <Stack sx={{ pr: 1.5, flexShrink: 0 }}><PlayButton request={request} /></Stack>}
        </Paper>
    );
};

/** What this user waits for, and what just came. */
const OnTheirWay: FC<{ requests?: MediaRequest[] }> = ({ requests }) => {
    const { user } = useApi();
    const [ open, setOpen ] = useState<FoundMedia>();
    const mine = useMemo(() => requests?.filter(i => i.UserId === user?.Id && (isLive(i) || (i.State === 'Arrived' && i.IsNews && !!i.ItemId))) ?? [], [ requests, user?.Id ]);
    const onOpen = useCallback((request: MediaRequest) => setOpen(describeWish(request, requests, user?.Id)), [ requests, user?.Id ]);
    const onClose = useCallback(() => setOpen(undefined), []);
    if (!mine.length && !open) return null;
    return (
        <section aria-labelledby='on-their-way-title'>
            <Typography id='on-their-way-title' variant='h2' sx={{ mb: 1.25, fontSize: '1.1rem', fontWeight: 700 }}>{globalize.translate('RequestsOnTheirWay')}</Typography>
            <ul className='waitingStrip'>
                {mine.map(request => <Coming key={request.Id} request={request} onOpen={onOpen} />)}
            </ul>
            {open && <AskDialog media={open} onClose={onClose} />}
        </section>
    );
};

export default OnTheirWay;
