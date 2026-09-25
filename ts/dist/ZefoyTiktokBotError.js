"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZefoyTiktokBotError = void 0;
class ZefoyTiktokBotError extends Error {
    isZefoyTiktokBotError = true;
    sdk = 'ZefoyTiktokBot';
    code;
    ctx;
    status = -1;
    // `err.notFound` rather than a magic number at every call site.
    get notFound() { return 404 === this.status; }
    constructor(code, msg, ctx) {
        super(msg);
        this.code = code;
        this.ctx = ctx;
    }
}
exports.ZefoyTiktokBotError = ZefoyTiktokBotError;
//# sourceMappingURL=ZefoyTiktokBotError.js.map