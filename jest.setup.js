require('@testing-library/jest-dom');

// jsdom n'expose pas TextEncoder/TextDecoder, dont react-router (v7) a besoin.
const { TextEncoder, TextDecoder } = require('node:util');
Object.assign(global, { TextEncoder, TextDecoder });
