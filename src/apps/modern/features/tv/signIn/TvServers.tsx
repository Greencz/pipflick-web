import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

export interface TvServer {
    Id: string
    Name?: string
    ManualAddress?: string
    LocalAddress?: string
    RemoteAddress?: string
    /** Missing for one that was only found and never opened. */
    DateLastAccessed?: number
}

const getAddress = (server: TvServer) => (server.ManualAddress ?? server.LocalAddress ?? server.RemoteAddress ?? '').replace(/^https?:\/\//, '');

interface TvServerRowProps {
    server: TvServer
    onChoose: (server: TvServer) => void
    onForget?: (server: TvServer) => void
}

const TvServerRow: FC<TvServerRowProps> = ({ server, onChoose, onForget }) => {
    const onClick = useCallback(() => onChoose(server), [ onChoose, server ]);
    const onForgetClick = useCallback(() => onForget?.(server), [ onForget, server ]);
    return (
        <div className='tvServers-row'>
            <button type='button' className='tvServers-choice' onClick={onClick}>
                <b>{server.Name || 'PipFlick'}</b>
                <span>{getAddress(server)}</span>
            </button>
            {onForget && <button type='button' className='tvSignIn-button' onClick={onForgetClick}>{globalize.translate('TvServersForget')}</button>}
        </div>
    );
};

export interface TvServersProps {
    servers: TvServer[]
    onChoose: (server: TvServer) => void
    onForget: (server: TvServer) => void
    onAddress: () => void
}

/** Which PipFlick this TV opens: one it knows, one that answers in the same home, or any other by its address. */
const TvServers: FC<TvServersProps> = ({ servers, onChoose, onForget, onAddress }) => {
    const known = servers.filter(server => server.DateLastAccessed);
    const found = servers.filter(server => !server.DateLastAccessed);
    return (
        <section className='tvServers'>
            <div className='tvServers-words'>
                <div className='tvServers-robins' aria-hidden='true' />
                <h1>{globalize.translate('TvServersTitle')}</h1>
                <p className='tvServers-help'>{globalize.translate('TvServersHelp')}</p>
            </div>
            <div className='tvServers-list'>
                {known.length > 0 && <h2>{globalize.translate('TvServersKnown')}</h2>}
                {known.map(server => <TvServerRow key={server.Id} server={server} onChoose={onChoose} onForget={onForget} />)}
                {found.length > 0 && <h2>{globalize.translate('TvServersFound')}</h2>}
                {found.map(server => <TvServerRow key={server.Id} server={server} onChoose={onChoose} />)}
                <h2>{globalize.translate('TvServersElsewhere')}</h2>
                <div className='tvServers-row'>
                    <button type='button' className='tvServers-choice' onClick={onAddress}>
                        <b>{globalize.translate('TvServersAddress')}</b>
                        <span>{globalize.translate('TvServersExample')}</span>
                    </button>
                </div>
            </div>
        </section>
    );
};

export default TvServers;
