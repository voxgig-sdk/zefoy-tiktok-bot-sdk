"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_path_1 = __importDefault(require("node:path"));
const Fs = __importStar(require("node:fs"));
const node_test_1 = require("node:test");
const node_assert_1 = __importDefault(require("node:assert"));
const live_runner_1 = require("../../live-runner");
const live_entity_1 = require("../../live-entity");
const __1 = require("../../..");
const utility_1 = require("../../utility");
(0, utility_1.loadEnvLocal)(__dirname + '/../../../.env.local');
(0, node_test_1.describe)('EngagementEntity', async () => {
    // Per-test live pacing. Delay is read from sdk-test-control.json's
    // `test.live.delayMs`; only sleeps when ZEFOY_TIKTOK_BOT_TEST_LIVE=TRUE.
    (0, node_test_1.afterEach)((0, utility_1.liveDelay)('ZEFOY_TIKTOK_BOT_TEST_LIVE'));
    (0, node_test_1.test)('instance', async () => {
        const testsdk = __1.ZefoyTiktokBotSDK.test();
        const ent = testsdk.Engagement();
        (0, node_assert_1.default)(null != ent);
    });
    (0, node_test_1.test)('validate', async (t) => {
        if (null == __1.config.feature?.validate) {
            t.skip('feature not present in this SDK: validate');
            return;
        }
        const client = __1.ZefoyTiktokBotSDK.test(undefined, { feature: { validate: { active: true } } });
        await node_assert_1.default.rejects(client.Engagement().create({ "amount": "x", "type": "x", "url": "x" }), (err) => 'validate_failed' === err.code);
    });
    (0, node_test_1.test)('basic', async (t) => {
        const live = 'TRUE' === process.env.ZEFOY_TIKTOK_BOT_TEST_LIVE;
        for (const op of ['create']) {
            if (!live && (0, utility_1.maybeSkipControl)(t, 'entityOp', 'engagement.' + op, live))
                return;
        }
        const setup = basicSetup();
        if (setup.live) {
            return (0, live_entity_1.runLiveEntity)(setup, { "active": true, "alias": { "field": {} }, "fields": { "amount": { "a": true, "h": "Amount", "n": "amount", "r": false, "sh": "The amount of engagement to acquire (if applicable)", "t": "`$INTEGER`", "key$": "amount", "index$": 0 }, "estimatedTime": { "a": true, "h": "Estimated Time", "n": "estimatedTime", "r": false, "sh": "Estimated time to complete in seconds", "t": "`$INTEGER`", "key$": "estimatedTime", "index$": 1 }, "message": { "a": true, "h": "Message", "n": "message", "r": false, "sh": "Response message", "t": "`$STRING`", "key$": "message", "index$": 2 }, "status": { "a": true, "h": "Status", "n": "status", "r": false, "sh": "Current status of the boost request", "t": "`$STRING`", "key$": "status", "index$": 3 }, "success": { "a": true, "h": "Success", "n": "success", "r": false, "sh": "Indicates if the request was successful", "t": "`$BOOLEAN`", "key$": "success", "index$": 4 }, "type": { "a": true, "h": "Type", "n": "type", "op": { "create": { "req": true, "type": "`$STRING`" } }, "r": false, "sh": "The type of engagement boosted", "t": "`$STRING`", "key$": "type", "index$": 5 }, "url": { "a": true, "h": "Url", "n": "url", "r": true, "sh": "The TikTok video or profile URL to boost", "t": "`$STRING`", "key$": "url", "index$": 6 } }, "name": "engagement", "op": { "create": { "input": "data", "name": "create", "points": [{ "a": true, "bf": ["amount", "type", "url"], "co": { "id": "POST /api/boost", "source": "openapi3", "version": 2 }, "g": {}, "k": "http", "m": "POST", "o": "/api/boost", "q": {}, "r": {}, "rs": { "kind": "json", "media": "application/json" }, "s": [{ "lit": "api" }, { "lit": "boost" }], "t": { "req": "`reqdata`", "res": "`body`" }, "index$": 0 }], "key$": "create" } }, "relations": { "ancestors": [] }, "key$": "engagement", "name__orig": "engagement", "Name": "Engagement", "name_": "engagement", "name-": "engagement", "NAME": "ENGAGEMENT", "index$": 0 }, { "active": true, "entity": "engagement", "key$": "BasicEngagementFlow", "kind": "basic", "name": "BasicEngagementFlow", "param": {}, "step": [{ "a": true, "d": {}, "i": { "ref": "engagement_ref01" }, "m": {}, "o": "create", "s": [], "v": [], "index$": 0 }] }, 'Engagement', { "POST /api/boost": { "protocol": "http", "requestBody": { "required": true, "content": { "application/json": { "schema": { "type": "object", "required": ["url", "type"], "properties": { "url": { "type": "string", "description": "The TikTok video or profile URL to boost", "example": "https://www.tiktok.com/@username/video/1234567890123456789", "key$": "url" }, "type": { "type": "string", "enum": ["likes", "followers", "shares", "views"], "description": "The type of engagement to boost", "example": "likes", "key$": "type" }, "amount": { "type": "integer", "description": "The amount of engagement to acquire (if applicable)", "minimum": 1, "example": 100, "key$": "amount" } }, "index$": 1 } } } }, "parameters": [] } }, { strict: LIVE_STRICT, t });
        }
        const client = setup.client;
        const struct = setup.struct;
        const isempty = struct.isempty;
        const select = struct.select;
        // CREATE
        const engagement_ref01_ent = client.Engagement();
        let engagement_ref01_data = setup.data.new.engagement['engagement_ref01'];
        engagement_ref01_data = (await engagement_ref01_ent.create(engagement_ref01_data)).data();
        (0, node_assert_1.default)(null != engagement_ref01_data);
    });
});
// main.kit.test.live.strict is true (the default is true): a live
// request that fails, or a live test missing an input it needs,
// fails the test.
// An account with no record for a test to read skips it either way.
const LIVE_STRICT = true;
function basicSetup(extra) {
    // TODO: fix test def options
    const options = {}; // null
    // TODO: needs test utility to resolve path
    const entityDataFile = node_path_1.default.resolve(__dirname, '../../../../.sdk/test/entity/engagement/EngagementTestData.json');
    // TODO: file ready util needed?
    const entityDataSource = Fs.readFileSync(entityDataFile).toString('utf8');
    // TODO: need a xlang JSON parse utility in voxgig/struct with better error msgs
    const entityData = JSON.parse(entityDataSource);
    options.entity = entityData.existing;
    let client = __1.ZefoyTiktokBotSDK.test(options, extra);
    const struct = client.utility().struct;
    const merge = struct.merge;
    const transform = struct.transform;
    let idmap = transform(['engagement01', 'engagement02', 'engagement03'], {
        '`$PACK`': ['', {
                '`$KEY`': '`$COPY`',
                '`$VAL`': ['`$FORMAT`', 'upper', '`$COPY`']
            }]
    });
    const env = (0, utility_1.envOverride)({
        'ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID': idmap,
        'ZEFOY_TIKTOK_BOT_TEST_LIVE': 'FALSE',
        'ZEFOY_TIKTOK_BOT_TEST_EXPLAIN': 'FALSE',
        'ZEFOY_TIKTOK_BOT_APIKEY': '',
    });
    idmap = env['ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID'];
    const live = 'TRUE' === env.ZEFOY_TIKTOK_BOT_TEST_LIVE;
    const transport = (0, live_runner_1.createLiveTransport)();
    if (live) {
        const rawIds = process.env['ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID'];
        idmap = rawIds && rawIds.trim() ? JSON.parse(rawIds) : {};
        if (!idmap || Array.isArray(idmap) || typeof idmap !== 'object') {
            throw new Error('Live ENTID must be a JSON object');
        }
        client = new __1.ZefoyTiktokBotSDK(merge([
            // FIRST, so the generated fields below win: sdk-test-control.json's
            // test.client.options adds to the live client, it does not redirect it.
            (0, utility_1.liveClientOptions)(),
            {
                apikey: env.ZEFOY_TIKTOK_BOT_APIKEY,
            },
            // 'extra || {}', not a bare 'extra': struct.merge returns UNDEFINED when the
            // last entry is undefined, and basicSetup is normally called with no
            // argument at all - so a bare 'extra' silently discarded the apikey
            // and server values above and handed the SDK undefined. Harmless
            // while there was nothing in that object; not harmless now.
            extra || {},
            { system: { fetch: transport.fetch } }
        ]));
    }
    const setup = {
        idmap,
        env,
        options,
        client,
        struct,
        data: entityData,
        explain: 'TRUE' === env.ZEFOY_TIKTOK_BOT_TEST_EXPLAIN,
        live,
        transport,
        now: Date.now(),
    };
    return setup;
}
//# sourceMappingURL=EngagementEntity.test.js.map