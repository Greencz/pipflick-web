import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import AddLink from '@mui/icons-material/AddLink';
import React, { type FC, useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useItems, useLists, usePeople } from 'apps/modern/features/social/api';
import type { SavedList } from 'apps/modern/features/social/types';
import { getListName } from 'apps/modern/features/social/utils';
import { useWatchGroups } from 'apps/modern/features/watchTogether/api';
import PersonDot from 'apps/modern/features/watchTogether/PersonDot';
import { getMyAnswer } from 'apps/modern/features/watchTogether/plan/describePlan';
import { startPlan } from 'apps/modern/features/watchTogether/plan/startPlan';
import { usePlanTime } from 'apps/modern/features/watchTogether/plan/usePlanTime';
import type { WatchGroup } from 'apps/modern/features/watchTogether/types';
import { describeGroup, getGroupName, isOthersLive } from 'apps/modern/features/watchTogether/utils';
import { watchTogether } from 'apps/modern/features/watchTogether/watchTogether';
import BrandMark from 'branding/BrandMark';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getItemBackdropImageUrl } from 'utils/jellyfin-apiclient/backdropImage';

import { getHomeGroups, getHomeLists } from './utils';

import './togetherRow.scss';

const PICTURE_WIDTH = 700;
const POSTERS = 3;

/** What comes next says more than what was. */
const getPictureId = (group: WatchGroup) => (group.Plan && !group.IsLive ? group.Plan.Pick?.ItemId : group.ItemId);

const GroupCard: FC<{ group: WatchGroup, item?: BaseItemDto }> = ({ group, item }) => {
    const { api, user, __legacyApiClient__: apiClient } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const picture = item && apiClient ? getItemBackdropImageUrl(apiClient, item, { maxWidth: PICTURE_WIDTH }) : undefined;

    const run = useCallback((action: Promise<void>) => {
        setIsBusy(true);
        action.catch((err: unknown) => {
            console.error('[TogetherRow] could not start', err);
            toast(globalize.translate('WatchTogetherFailed'));
        }).finally(() => setIsBusy(false));
    }, []);
    const onContinue = useCallback(() => run(watchTogether.connect(group.Id)), [ group.Id, run ]);
    const onStart = useCallback(() => run(startPlan(api!, user!.Id!, group)), [ api, group, run, user ]);
    const onOpen = useCallback(() => watchTogether.openPanel(undefined, group.Id), [ group.Id ]);

    const onVote = useCallback(() => watchTogether.openPanel(undefined, group.Id, 'choose'), [ group.Id ]);

    const isLive = isOthersLive(group, user?.Id);
    const isNow = usePlanTime(group.Plan) && !isLive;
    const { Plan: plan } = group;
    const isAsked = !!plan && getMyAnswer(plan, user?.Id) === undefined;

    const chooseLabel = group.SuggestionCount ? globalize.translate('ChooseCount', group.SuggestionCount) : globalize.translate('Choose');
    // At most two, the most urgent first
    const actions = [
        isNow && { key: 'start', label: plan!.Pick ? globalize.translate('PlanStart') : chooseLabel, onClick: onStart },
        isLive && { key: 'join', label: globalize.translate('WatchTogetherJoin'), onClick: onContinue },
        !isNow && !isLive && isAsked && { key: 'answer', label: globalize.translate('PlanAsk'), onClick: onOpen },
        !!group.SuggestionCount && (!isNow || !!plan!.Pick) && { key: 'choose', label: chooseLabel, onClick: onVote },
        !isLive && group.ItemId && !plan && { key: 'continue', label: globalize.translate('WatchTogetherContinue'), onClick: onContinue },
        !isNow && !isLive && !!plan && !isAsked && { key: 'open', label: globalize.translate('PlanShow'), onClick: onOpen }
    ].filter(i => !!i).slice(0, 2);
    const buttons = actions.map(({ key, label, onClick }, i) => (
        <button key={key} type='button' className={`togetherCard-action${i ? ' togetherCard-second' : ''}`} disabled={isBusy} onClick={onClick}>{label}</button>
    ));
    // Long words on a button leave no room beside it for the name, or for the time of a plan
    const isBelow = !!plan || actions.length > 1 || actions[0]?.key === 'choose';

    return (
        <li className={`togetherCard${isBelow ? ' togetherCard-group' : ''}`}>
            {picture && <img className='togetherCard-picture' src={picture} alt='' loading='lazy' />}
            <span className='togetherCard-shade' />
            <span className='togetherCard-people'>
                {group.Members.filter(i => i.UserId !== user?.Id).slice(0, 4).map(i => (
                    <PersonDot key={i.UserId} name={i.Name} color={i.Color} size={36} />
                ))}
            </span>
            <div className='togetherCard-body'>
                <div>
                    <h3 className='togetherCard-name'>{globalize.translate('WatchTogetherWith', getGroupName(group, user?.Id))}</h3>
                    <p className='togetherCard-about'>{describeGroup(group, user?.Id)}</p>
                </div>
                {!isBelow && buttons}
            </div>
            {isBelow && <div className='togetherCard-actions'>{buttons}</div>}
        </li>
    );
};

const ListCard: FC<{ list: SavedList }> = ({ list }) => {
    const { api, user } = useApi();
    // All of them, because films that were deleted are still in the list
    const { data: items } = useItems(list.ItemIds);

    if (items && !items.length) return null;

    return (
        <li className='togetherCard'>
            <span className='togetherCard-people'><BrandMark kind='together' size={56} /></span>
            <span className='togetherCard-posters'>
                {api && items?.slice(0, POSTERS).map(item => item.ImageTags?.Primary && (
                    <img
                        key={item.Id}
                        src={getImageApi(api).getItemImageUrlById(item.Id!, 'Primary', { fillWidth: 160, quality: 90, tag: item.ImageTags.Primary })}
                        alt=''
                        loading='lazy'
                    />
                ))}
            </span>
            <div className='togetherCard-body'>
                <div>
                    <h3 className='togetherCard-name'>{getListName(list, user?.Id)}</h3>
                    <p className='togetherCard-about'>{items && globalize.translate('HomeTogetherList', items.length)}</p>
                </div>
                <Link className='togetherCard-action' to={`/lists?id=${list.Id}`}>{globalize.translate('HomeTogetherPick')}</Link>
            </div>
        </li>
    );
};

const StartCard: FC<{ hasLink: boolean }> = ({ hasLink }) => {
    const onStart = useCallback(() => watchTogether.openPanel(), []);
    return (
        <li className='togetherCard togetherCard-start'>
            <div className='togetherCard-body'>
                <BrandMark kind='together' size={72} />
                <div>
                    <h3 className='togetherCard-name'>{globalize.translate('HomeTogetherNew')}</h3>
                    <p className='togetherCard-about'>{globalize.translate('HomeTogetherNewHelp')}</p>
                </div>
            </div>
            <div className='togetherCard-actions'>
                <button type='button' className='togetherCard-action' onClick={onStart}>{globalize.translate('HomeTogetherChoose')}</button>
                {hasLink && <button type='button' className='togetherCard-action' onClick={watchTogether.openLinkPanel}>{globalize.translate('WatchLink')}</button>}
            </div>
        </li>
    );
};

/** Who to watch with: what they are in the middle of together and what they saved for each other. */
const TogetherRow: FC = () => {
    const { user } = useApi();
    const { data: groups } = useWatchGroups();
    const { data: lists } = useLists();
    const { data: people } = usePeople();

    const shownGroups = useMemo(() => getHomeGroups(groups ?? [], user?.Id), [ groups, user?.Id ]);
    const shownLists = useMemo(() => getHomeLists(lists ?? []), [ lists ]);
    const { data: items } = useItems(useMemo(() => shownGroups.flatMap(i => getPictureId(i) ?? []), [ shownGroups ]));

    if (!people || !lists || user?.Policy?.SyncPlayAccess === 'None') return null;

    const hasFriends = people.some(i => i.State === 'Friend');
    // Behind other cards nobody would find it
    const isLinkAbove = hasFriends && shownGroups.length + shownLists.length > 0;

    return (
        <section className='togetherRow' aria-labelledby='together-title'>
            <div className='togetherRow-head padded-left padded-right'>
                <h2 id='together-title' className='sectionTitle sectionTitle-cards'>{globalize.translate('HomeTogether')}</h2>
                {isLinkAbove && (
                    <button type='button' className='togetherRow-link' onClick={watchTogether.openLinkPanel}><AddLink fontSize='small' />{globalize.translate('WatchLink')}</button>
                )}
            </div>
            <ul className='togetherRow-cards padded-left padded-right focuscontainer-x'>
                {shownGroups.map(group => <GroupCard key={group.Id} group={group} item={items?.find(i => i.Id === getPictureId(group))} />)}
                {shownLists.map(list => <ListCard key={list.Id} list={list} />)}
                {hasFriends && <StartCard hasLink={!isLinkAbove} />}
                {!hasFriends && !shownGroups.length && !shownLists.length && (
                    <li className='togetherCard togetherCard-invite'>
                        <div className='togetherCard-body'>
                            <BrandMark kind='together' size='6.5rem' />
                            <div>
                                <h3 className='togetherCard-name'>{globalize.translate('HomeTogetherNoFriends')}</h3>
                                <p className='togetherCard-about'>{globalize.translate('FriendsHelp')}</p>
                                <Link className='togetherCard-action' to='/friends'>{globalize.translate('FriendsAdd')}</Link>
                            </div>
                        </div>
                    </li>
                )}
            </ul>
        </section>
    );
};

export default TogetherRow;
