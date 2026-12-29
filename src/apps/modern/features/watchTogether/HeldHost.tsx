import React, { type FC } from 'react';

import CardStack from './CardStack';
import HeldCard from './HeldCard';
import { useHeldStart } from './heldStart';

/** For the dashboard, where invitations stay away. Whoever is in a group there still hears that the film has started. */
const HeldHost: FC = () => {
    const item = useHeldStart();
    return item ? <CardStack><HeldCard item={item} /></CardStack> : null;
};

export default HeldHost;
