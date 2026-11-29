const { createAppServer } = require('../dist/index');

const { server } = createAppServer();

module.exports = server;
