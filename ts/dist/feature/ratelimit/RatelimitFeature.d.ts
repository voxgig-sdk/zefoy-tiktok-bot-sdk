import type { Context, FeatureOptions } from '../../types';
import type { ZefoyTiktokBotSDK } from '../../ZefoyTiktokBotSDK';
import { BaseFeature } from '../base/BaseFeature';
declare class RatelimitFeature extends BaseFeature {
    version: string;
    name: string;
    active: boolean;
    _client?: ZefoyTiktokBotSDK;
    _options: any;
    _tokens: number;
    _last: number;
    init(ctx: Context, options: FeatureOptions): void | Promise<any>;
    _acquire(this: any, ctx: any, signal?: any): Promise<void>;
    _now(this: any): number;
    _sleep(this: any, ms: number, signal?: any): Promise<void>;
    _track(this: any, ctx: any, waitMs: number): void;
}
export { RatelimitFeature };
