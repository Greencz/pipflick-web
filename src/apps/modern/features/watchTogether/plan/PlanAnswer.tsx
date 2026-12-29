import Check from '@mui/icons-material/Check';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useState } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { answerPlan } from './api';

interface PlanAnswerProps {
    groupId: string
    /** What was said before. */
    answer?: boolean
    isSmall?: boolean
    /** Another button is the next step, and this is only for changing one's mind. */
    isQuiet?: boolean
    onAnswered?: (isComing: boolean) => void
}

/** Whether somebody comes. Anybody can change their mind. */
const PlanAnswer: FC<PlanAnswerProps> = ({ groupId, answer, isSmall, isQuiet, onAnswered }) => {
    const { api } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const say = useCallback((isComing: boolean) => {
        setIsBusy(true);
        answerPlan(api!, groupId, isComing).then(() => {
            toast(globalize.translate(isComing ? 'PlanYouCome' : 'PlanYouDont'));
            onAnswered?.(isComing);
        }).catch((err: unknown) => {
            console.error('[PlanAnswer] could not answer', err);
            toast(globalize.translate('WatchTogetherFailed'));
        }).finally(() => setIsBusy(false));
    }, [ api, groupId, onAnswered ]);
    const onYes = useCallback(() => say(true), [ say ]);
    const onNo = useCallback(() => say(false), [ say ]);
    const minHeight = isSmall ? 44 : 48;
    return (
        <Stack direction='row' spacing={1} useFlexGap sx={{ flexGrow: 1, flexWrap: 'wrap' }}>
            <Button variant={answer === false || isQuiet ? 'outlined' : 'contained'} size='large' aria-pressed={answer === true} startIcon={answer === true ? <Check /> : undefined} onClick={onYes} disabled={isBusy} sx={{ flexGrow: 1, minHeight }}>
                {globalize.translate('PlanYes')}
            </Button>
            <Button variant={answer === false ? 'contained' : 'outlined'} size='large' aria-pressed={answer === false} startIcon={answer === false ? <Check /> : undefined} onClick={onNo} disabled={isBusy} sx={{ flexGrow: 1, minHeight }}>
                {globalize.translate('PlanNo')}
            </Button>
        </Stack>
    );
};

export default PlanAnswer;
