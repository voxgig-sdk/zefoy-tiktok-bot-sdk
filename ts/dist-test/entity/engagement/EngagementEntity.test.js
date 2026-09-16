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
// AFTER the imports on purpose: TypeScript hoists `import` above any
// statement in the emitted CommonJS, so a loader placed above them would
// run only after every imported module had already been evaluated - and
// anything reading process.env at module scope would miss these values.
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
    (0, node_test_1.test)('basic', async (t) => {
        const live = 'TRUE' === process.env.ZEFOY_TIKTOK_BOT_TEST_LIVE;
        for (const op of ['create']) {
            if (!live && (0, utility_1.maybeSkipControl)(t, 'entityOp', 'engagement.' + op, live))
                return;
        }
        const setup = basicSetup();
        if (setup.live) {
            return (0, live_entity_1.runLiveEntity)(setup, { "active": true, "alias": { "field": {} }, "fields": [{ "active": true, "name": "amount", "req": false, "short": "The amount of engagement to acquire (if applicable)", "type": "`$INTEGER`", "index$": 0 }, { "active": true, "name": "estimatedTime", "req": false, "short": "Estimated time to complete in seconds", "type": "`$INTEGER`", "index$": 1 }, { "active": true, "name": "message", "req": false, "short": "Response message", "type": "`$STRING`", "index$": 2 }, { "active": true, "name": "status", "req": false, "short": "Current status of the boost request", "type": "`$STRING`", "index$": 3 }, { "active": true, "name": "success", "req": false, "short": "Indicates if the request was successful", "type": "`$BOOLEAN`", "index$": 4 }, { "active": true, "name": "type", "op": { "create": { "req": true, "type": "`$STRING`" } }, "req": false, "short": "The type of engagement boosted", "type": "`$STRING`", "index$": 5 }, { "active": true, "name": "url", "req": true, "short": "The TikTok video or profile URL to boost", "type": "`$STRING`", "index$": 6 }], "name": "engagement", "op": { "create": { "input": "data", "name": "create", "points": [{ "active": true, "args": {}, "contract": { "id": "POST /api/boost", "json": "{\"operationId\":\"boostEngagement\",\"parameters\":[],\"protocol\":\"http\",\"requestBody\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"amount\":{\"description\":\"The amount of engagement to acquire (if applicable)\",\"example\":100,\"minimum\":1,\"type\":\"integer\"},\"type\":{\"description\":\"The type of engagement to boost\",\"enum\":[\"likes\",\"followers\",\"shares\",\"views\"],\"example\":\"likes\",\"type\":\"string\"},\"url\":{\"description\":\"The TikTok video or profile URL to boost\",\"example\":\"https://www.tiktok.com/@username/video/1234567890123456789\",\"type\":\"string\"}},\"required\":[\"url\",\"type\"],\"type\":\"object\"}}},\"required\":true},\"responses\":{\"200\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"estimatedTime\":{\"description\":\"Estimated time to complete in seconds\",\"example\":300,\"type\":\"integer\"},\"message\":{\"description\":\"Response message\",\"example\":\"Engagement boost initiated successfully\",\"type\":\"string\"},\"status\":{\"description\":\"Current status of the boost request\",\"example\":\"processing\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":true,\"type\":\"boolean\"},\"type\":{\"description\":\"The type of engagement boosted\",\"example\":\"likes\",\"type\":\"string\"}},\"type\":\"object\"}}},\"description\":\"Engagement boost request successfully processed\"},\"400\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Bad request - Invalid parameters\"},\"401\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Unauthorized - Invalid or missing session ID\"},\"403\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Forbidden - Cloudflare protection or rate limit exceeded\"},\"429\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Too many requests - Rate limit exceeded\"},\"500\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Internal server error\"}},\"security\":[{\"sessionAuth\":[]}],\"securitySchemes\":{\"cloudflareAuth\":{\"description\":\"Cloudflare clearance cookie required for bypassing Cloudflare protection\",\"in\":\"cookie\",\"name\":\"cf_clearance\",\"type\":\"apiKey\"},\"sessionAuth\":{\"description\":\"Session ID obtained from zefoy.com cookies. You need to manually obtain this from the browser's cookie tab when visiting zefoy.com\",\"in\":\"cookie\",\"name\":\"PHPSESSID\",\"type\":\"apiKey\"}},\"securitySource\":\"operation\"}", "source": "openapi3", "version": 1 }, "kind": "http", "method": "POST", "orig": "/api/boost", "segments": [{ "lit": "api" }, { "lit": "boost" }], "select": {}, "transform": { "req": "`reqdata`", "res": "`body`" }, "index$": 0 }], "key$": "create" } }, "relations": { "ancestors": [] }, "key$": "engagement", "name__orig": "engagement", "Name": "Engagement", "name_": "engagement", "name-": "engagement", "NAME": "ENGAGEMENT", "index$": 0 }, { "active": true, "entity": "engagement", "key$": "BasicEngagementFlow", "kind": "basic", "name": "BasicEngagementFlow", "param": {}, "step": [{ "active": true, "data": {}, "input": { "ref": "engagement_ref01" }, "match": {}, "op": "create", "spec": [], "valid": [], "index$": 0 }] }, 'Engagement');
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