import { Context } from './Context';
declare class ZefoyTiktokBotError extends Error {
    isZefoyTiktokBotError: boolean;
    sdk: string;
    code: string;
    ctx: Context;
    status: number;
    get notFound(): boolean;
    constructor(code: string, msg: string, ctx: Context);
}
export { ZefoyTiktokBotError };
