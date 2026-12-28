import React, { type FC, type PropsWithChildren } from 'react';

import BrandMark from 'branding/BrandMark';

interface EmptyStateProps {
    title?: string
    /** Two robins for everything about other people. */
    kind?: 'alone' | 'together'
}

/** What a page shows while there is nothing on it: a robin, what this is about and what to do. */
const EmptyState: FC<PropsWithChildren<EmptyStateProps>> = ({ title, kind = 'alone', children }) => (
    <div className='emptyState'>
        <BrandMark kind={kind} size={132} />
        {title && <h2>{title}</h2>}
        {children}
    </div>
);

export default EmptyState;
