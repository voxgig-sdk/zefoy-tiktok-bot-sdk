import { ZefoyTiktokBotEntityBase } from '../ZefoyTiktokBotEntityBase';
import type { ZefoyTiktokBotSDK } from '../ZefoyTiktokBotSDK';
import type { Control } from '../types';
import type { Engagement, EngagementCreateData } from '../ZefoyTiktokBotTypes';
declare class EngagementEntity extends ZefoyTiktokBotEntityBase<Engagement> {
    constructor(client: ZefoyTiktokBotSDK, entopts: any);
    make(this: EngagementEntity): EngagementEntity;
    create(this: any, reqdata?: EngagementCreateData, ctrl?: Control): Promise<EngagementEntity>;
}
export { EngagementEntity };
