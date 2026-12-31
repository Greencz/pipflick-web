/* Runs on the TV beside the app, see findNearby in src/tvShell/start/platform.ts. webos-service is part of the TV. */
const Service = require('webos-service');

const { find } = require('./finder');

const service = new Service('io.github.greencz.pipflick.finder');

service.register('find', message => {
    find({
        onFound: server => message.respond({ returnValue: true, server }),
        onDone: () => message.respond({ returnValue: true, isDone: true })
    });
});
