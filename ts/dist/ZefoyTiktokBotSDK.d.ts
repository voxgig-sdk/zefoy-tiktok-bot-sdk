import { EngagementEntity } from './entity/EngagementEntity';
export type * from './ZefoyTiktokBotTypes';
import { inspect } from 'node:util';
import type { Context, Feature } from './types';
import { config } from './Config';
import { ZefoyTiktokBotEntityBase } from './ZefoyTiktokBotEntityBase';
import { Utility } from './utility/Utility';
import { BaseFeature } from './feature/base/BaseFeature';
declare const stdutil: Utility;
type DirectResult = {
    ok: false;
    err: any;
    status?: undefined;
    headers?: undefined;
    data?: undefined;
} | {
    ok: boolean;
    status: number;
    headers: any;
    data: any;
    err?: any;
};
declare class ZefoyTiktokBotSDK {
    _mode: string;
    _options: any;
    _utility: Utility;
    _features: Feature[];
    _rootctx: Context;
    constructor(options?: any);
    options(): any;
    utility(): any;
    prepare(fetchargs?: any): Promise<any>;
    direct(fetchargs?: any): Promise<DirectResult>;
    _rawRequest(fetchargs?: any): Promise<DirectResult>;
    graphql(query: string, variables?: any, ctrl?: any): Promise<any>;
    Engagement(entopts?: Record<string, any>): EngagementEntity;
    static test(testoptsarg?: any, sdkoptsarg?: any): ZefoyTiktokBotSDK;
    tester(testopts?: any, sdkopts?: any): ZefoyTiktokBotSDK;
    toJSON(): {
        name: string;
    };
    toString(): string;
    [inspect.custom](): string;
}
declare const SDK: typeof ZefoyTiktokBotSDK;
export { stdutil, config, BaseFeature, ZefoyTiktokBotEntityBase, ZefoyTiktokBotSDK, SDK, };
export type { DirectResult };
