import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import React, { type FC, type MouseEvent, type PropsWithChildren, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { setTitleHidden, useStatistics } from 'apps/modern/features/statistics/api';
import type { Period, PersonStatistics, WatchedTitle } from 'apps/modern/features/statistics/types';
import { formatMinutes } from 'apps/modern/features/statistics/utils';
import WatchBars from 'apps/modern/features/statistics/WatchBars';
import { listNames } from 'apps/modern/features/watchTogether/utils';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const PERIODS: Period[] = [ 'Week', 'Month', 'Year', 'Ever' ];
const FEW_TITLES = 5;

const Section: FC<PropsWithChildren<{ title: string, help?: string }>> = ({ title, help, children }) => (
    <Stack component='section' sx={{ mb: 5 }}>
        <Typography variant='h2' sx={{ mb: help ? 0.5 : 1.5, fontSize: '1.25rem', fontWeight: 700 }}>{title}</Typography>
        {help && <Typography variant='body2' sx={{ mb: 1.5, color: 'text.secondary' }}>{help}</Typography>}
        {children}
    </Stack>
);

const PersonRow: FC<{ person: PersonStatistics, place: number, most: number, isOwn: boolean }> = ({ person, place, most, isOwn }) => {
    const titles = person.Titles.map(i => i.Title);
    return (
        <Stack component='li' direction='row' spacing={2} sx={{ py: 1.25 }}>
            <Typography sx={{ width: '1.5em', flexShrink: 0, textAlign: 'right', fontWeight: 700, color: 'text.secondary' }}>{place}</Typography>
            <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                <Stack direction='row' spacing={1} sx={{ justifyContent: 'space-between' }}>
                    <Typography noWrap sx={{ fontWeight: 600 }}>{isOwn ? globalize.translate('StatisticsYou') : person.Name}</Typography>
                    <Typography sx={{ flexShrink: 0 }}>{formatMinutes(person.Minutes)}</Typography>
                </Stack>
                <span className={isOwn ? 'watchMeter watchMeter-own' : 'watchMeter'} aria-hidden>
                    {person.Minutes > 0 && <span style={{ width: `${100 * person.Minutes / most}%` }} />}
                </span>
                {!!titles.length && <Typography variant='body2' sx={{ mt: 0.75, color: 'text.secondary' }}>{globalize.translate('StatisticsWatched', listNames(titles))}</Typography>}
                {person.MinutesTogether > 0 && <Typography variant='body2' sx={{ mt: 0.25 }}>{globalize.translate('StatisticsTogether', formatMinutes(person.MinutesTogether))}</Typography>}
            </Stack>
        </Stack>
    );
};

const TitleRow: FC<{ title: WatchedTitle, onError: () => void }> = ({ title, onError }) => {
    const { api } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const { ItemId: itemId, IsHidden: isHidden } = title;

    const onToggle = useCallback(() => {
        if (!api) return;
        setIsBusy(true);
        setTitleHidden(api, itemId, !isHidden).catch((err: unknown) => {
            console.error('[Statistics] could not hide it', err);
            onError();
        }).finally(() => setIsBusy(false));
    }, [ api, isHidden, itemId, onError ]);

    return (
        <Stack component='li' direction='row' spacing={2} sx={{ alignItems: 'center', minHeight: 52 }}>
            <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                {title.IsInLibrary ?
                    <Typography component={Link} to={`/details?id=${itemId}`} noWrap sx={{ color: 'inherit', fontWeight: 600, textDecoration: 'none' }}>{title.Title}</Typography> :
                    <Typography noWrap sx={{ fontWeight: 600 }}>{title.Title}</Typography>}
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{formatMinutes(title.Minutes)}</Typography>
            </Stack>
            <Button
                variant='text'
                color='inherit'
                disabled={isBusy}
                onClick={onToggle}
                startIcon={isHidden ? <VisibilityOff /> : <Visibility />}
                aria-label={globalize.translate(isHidden ? 'StatisticsShowTitle' : 'StatisticsHideTitle', title.Title)}
                sx={{ minHeight: 44, flexShrink: 0, opacity: isHidden ? 1 : 0.75 }}
            >
                {globalize.translate(isHidden ? 'StatisticsHidden' : 'StatisticsHide')}
            </Button>
        </Stack>
    );
};

const Statistics: FC = () => {
    const { user } = useApi();
    const [ period, setPeriod ] = useState<Period>('Month');
    const { data, isError } = useStatistics(period);
    const [ hasFailed, setHasFailed ] = useState(false);
    const [ isAll, setIsAll ] = useState(false);

    const onPeriod = useCallback((_: MouseEvent, value: Period | null) => {
        if (value) setPeriod(value);
    }, []);
    const onError = useCallback(() => setHasFailed(true), []);
    const onAll = useCallback(() => setIsAll(true), []);

    const own = data?.People.find(i => i.UserId === user?.Id)?.Minutes ?? 0;
    const most = Math.max(1, ...data?.People.map(i => i.Minutes) ?? []);
    const hasFriends = !!data && data.People.length > 1;

    return (
        <Page id='statisticsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Statistics')} isBackButtonEnabled>
            <div className='socialPage' style={{ maxWidth: '45em' }}>
                <Typography variant='h1' sx={{ mb: 2, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Statistics')}</Typography>
                <ToggleButtonGroup exclusive value={period} onChange={onPeriod} aria-label={globalize.translate('StatisticsPeriod')} sx={{ mb: 4, maxWidth: '100%' }}>
                    {PERIODS.map(i => <ToggleButton key={i} value={i} sx={{ minHeight: 44, px: 2, textTransform: 'none' }}>{globalize.translate(`Statistics${i}`)}</ToggleButton>)}
                </ToggleButtonGroup>
                {(hasFailed || isError) && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
                {!data && !isError && <LoadingComponent />}
                {data && (
                    <>
                        <Section title={globalize.translate('StatisticsYouWatched', formatMinutes(own))} help={data.CountingSince ? undefined : globalize.translate('StatisticsEmpty')}>
                            {own > 0 && <WatchBars times={data.Times} isByMonth={data.IsByMonth} label={globalize.translate(data.IsByMonth ? 'StatisticsByMonth' : 'StatisticsByDay')} />}
                        </Section>
                        <Section title={globalize.translate('StatisticsFriends')} help={hasFriends ? undefined : globalize.translate('StatisticsNoFriends')}>
                            {hasFriends ? (
                                <Stack component='ol' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                                    {data.People.map((person, i) => <PersonRow key={person.UserId} person={person} place={i + 1} most={most} isOwn={person.UserId === user?.Id} />)}
                                </Stack>
                            ) : <Button variant='contained' component={Link} to='/friends' sx={{ alignSelf: 'flex-start', minHeight: 44 }}>{globalize.translate('FriendsAdd')}</Button>}
                        </Section>
                        {!!data.Titles.length && (
                            <Section title={globalize.translate('StatisticsTitles')} help={globalize.translate('StatisticsTitlesHelp')}>
                                <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                                    {data.Titles.filter((_, i) => isAll || i < FEW_TITLES).map(title => <TitleRow key={title.ItemId} title={title} onError={onError} />)}
                                </Stack>
                                {!isAll && data.Titles.length > FEW_TITLES && (
                                    <Button variant='text' color='inherit' onClick={onAll} sx={{ alignSelf: 'flex-start', minHeight: 44 }}>{globalize.translate('RequestsShowAll', data.Titles.length)}</Button>
                                )}
                            </Section>
                        )}
                    </>
                )}
            </div>
        </Page>
    );
};

export default Statistics;
