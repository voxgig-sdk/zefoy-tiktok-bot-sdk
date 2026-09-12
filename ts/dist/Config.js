"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FEATURE_PLUGINS = exports.config = void 0;
const TestFeature_1 = require("./feature/test/TestFeature");
const FEATURE_CLASS = {
    test: TestFeature_1.TestFeature,
};
// Per-feature plugin DEFINITIONS (voxgig/plugin `Definition` values), from
// the model's active plugin groups. A feature that takes a `plugins` option
// (secrets over sekreto) reads its own entry; a feature with no plugins has
// none. Named imports above make each definition statically reachable, so
// an SDK carries exactly the plugin modules its model selects — the same
// leanness the old side-effect registry imports bought, without a registry.
const FEATURE_PLUGINS = {};
exports.FEATURE_PLUGINS = FEATURE_PLUGINS;
class Config {
    makeFeature(fn) {
        const fc = FEATURE_CLASS[fn];
        const fi = new fc();
        // TODO: errors etc
        return fi;
    }
    // False for a feature added at runtime via options.extend (station's
    // adopt path) - the constructor uses this to skip makeFeature for names
    // no generated class backs.
    hasFeature(fn) {
        return null != FEATURE_CLASS[fn];
    }
    main = {
        name: 'ZefoyTiktokBot',
        slug: "zefoy-tiktok-bot",
        version: "0.0.1",
        target: "ts",
    };
    feature = {
        test: {
            "options": {
                "active": false
            },
            "transport": "base"
        },
    };
    options = {
        base: "https://zefoy.com",
        auth: {
            prefix: '',
        },
        headers: {
            "content-type": "application/json"
        },
        entity: {
            engagement: {},
        }
    };
    entity = {
        "engagement": {
            "fields": [
                {
                    "name": "amount",
                    "short": "The amount of engagement to acquire (if applicable)",
                    "type": "`$INTEGER`"
                },
                {
                    "name": "estimatedTime",
                    "short": "Estimated time to complete in seconds",
                    "type": "`$INTEGER`"
                },
                {
                    "name": "message",
                    "short": "Response message",
                    "type": "`$STRING`"
                },
                {
                    "name": "status",
                    "short": "Current status of the boost request",
                    "type": "`$STRING`"
                },
                {
                    "name": "success",
                    "short": "Indicates if the request was successful",
                    "type": "`$BOOLEAN`"
                },
                {
                    "name": "type",
                    "op": {
                        "create": {
                            "req": true,
                            "type": "`$STRING`"
                        }
                    },
                    "short": "The type of engagement boosted",
                    "type": "`$STRING`"
                },
                {
                    "name": "url",
                    "req": true,
                    "short": "The TikTok video or profile URL to boost",
                    "type": "`$STRING`"
                }
            ],
            "name": "engagement",
            "op": {
                "create": {
                    "input": "data",
                    "name": "create",
                    "points": [
                        {
                            "args": {},
                            "kind": "http",
                            "method": "POST",
                            "orig": "/api/boost",
                            "segments": [
                                {
                                    "lit": "api"
                                },
                                {
                                    "lit": "boost"
                                }
                            ],
                            "select": {},
                            "transform": {
                                "req": "`reqdata`",
                                "res": "`body`"
                            },
                            "parts": [
                                "api",
                                "boost"
                            ]
                        }
                    ]
                }
            },
            "relations": {
                "ancestors": []
            }
        }
    };
}
const config = new Config();
exports.config = config;
//# sourceMappingURL=Config.js.map