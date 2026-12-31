/* Asks everybody in the home who a PipFlick is. Only what the Node of a TV from 2020 knows. */
const dgram = require('dgram');

const QUESTION = 'who is JellyfinServer?';
const PORT = 7359;
const USUAL_PORT = 8096;
const EVERYBODY = '255.255.255.255';
/** Milliseconds after which nobody answers any more. */
const TIME = 3000;
const REPEAT = 1000;

/**
 * What the server calls itself can be an address inside a container. The one it answered from always works, but not its port. With
 * https only its own name works, because the certificate is for that.
 */
const getAddresses = (address, sender) => {
    const atHome = `http://${sender}:${USUAL_PORT}`;
    if (address.startsWith('https:')) return [ address, atHome ];
    const match = /^http:\/\/[^/:]+(:\d+)?(\/.*)?$/.exec(address);
    return Array.from(new Set(match ? [ `http://${sender}${match[1] || ''}${match[2] || ''}`, address, atHome ] : [ atHome ]));
};

/** Without a network there is nobody to find. */
const onProblem = err => {
    if (err) console.warn('[Finder]', err.message);
};

/** @param to Another address than everybody, for a test. */
const find = ({ onFound, onDone, to = EVERYBODY, port = PORT, time = TIME }) => {
    const seen = new Set();
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let timer;
    const ask = () => socket.send(QUESTION, port, to, onProblem);
    const end = () => {
        clearInterval(timer);
        socket.close();
        onDone();
    };
    socket.on('error', onProblem);
    socket.on('message', (data, { address }) => {
        try {
            const { Id, Name, Address } = JSON.parse(data.toString());
            if (!Id || seen.has(Id)) return;
            seen.add(Id);
            onFound({ Id, Name: Name || 'PipFlick', Addresses: getAddresses(Address || '', address) });
        } catch (err) {
            onProblem(err);
        }
    });
    socket.bind(() => {
        socket.setBroadcast(true);
        ask();
        timer = setInterval(ask, REPEAT);
        setTimeout(end, time);
    });
};

module.exports = { find, getAddresses };
