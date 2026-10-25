"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const node_assert_1 = require("node:assert");
const __1 = require("..");
const struct = __1.stdutil.struct;
function err(code, msg) {
    const e = new Error(msg);
    e.code = code;
    return e;
}
// Transport-shaped response with a re-readable body + header iterator.
function resp(status, data, headers) {
    const h = {};
    for (const k of Object.keys(headers || {})) {
        h[k.toLowerCase()] = headers[k];
    }
    return {
        status,
        statusText: status < 400 ? 'OK' : 'ERR',
        body: 'body',
        json: async () => data,
        headers: {
            get: (k) => h[String(k).toLowerCase()],
            forEach: (cb) => Object.keys(h).forEach((k) => cb(h[k], k)),
        },
    };
}
function base(over) {
    return {
        utility: __1.stdutil,
        error: err,
        ctrl: {},
        out: {},
        op: { name: 'load', entity: 'x' },
        ...over,
    };
}
// A utility view whose fetcher is overridden (for makeRequest tests).
function utilWith(fetcher) {
    return Object.assign(Object.create(__1.stdutil), { fetcher });
}
(0, node_test_1.describe)('pipeline:makePoint + makeSpec', () => {
    const allow = { op: 'load,list,create,update,remove', method: 'GET,PUT,POST,PATCH,DELETE' };
    (0, node_test_1.test)('makePoint rejects a disallowed operation', () => {
        const ctx = base({ op: { name: 'nope', points: [] }, options: { allow: { op: 'load' } } });
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(ctx).code, 'point_op_allow');
    });
    (0, node_test_1.test)('makePoint rejects an operation with no endpoints', () => {
        const ctx = base({ op: { name: 'load', points: [] }, options: { allow } });
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(ctx).code, 'point_no_points');
    });
    (0, node_test_1.test)('makePoint returns the single point', () => {
        const point = { method: 'GET', parts: ['a'] };
        const ctx = base({ op: { name: 'load', points: [point] }, options: { allow } });
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(ctx), point);
    });
    (0, node_test_1.test)('makePoint short-circuits a feature-supplied point', () => {
        const preset = { method: 'GET' };
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(base({ out: { point: preset } })), preset);
    });
    (0, node_test_1.test)('an allow list names whole operations, in any case', () => {
        const point = { method: 'GET', parts: ['a'] };
        const op = { name: 'load', points: [point] };
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(base({ op, options: { allow: { op: 'reload,unload' } } })).code, 'point_op_allow');
        (0, node_assert_1.strictEqual)(__1.stdutil.makePoint(base({ op, options: { allow: { op: 'list, LOAD' } } })), point);
    });
    (0, node_test_1.test)('an allow list names whole methods', () => {
        const ctx = base({
            op: { name: 'update', points: [] },
            point: { method: 'pu', parts: ['a'] },
            options: { allow: { method: 'GET,PUT' }, base: 'http://x' },
        });
        (0, node_assert_1.strictEqual)(__1.stdutil.makeSpec(ctx).code, 'spec_method_allow');
    });
    (0, node_test_1.test)('makeSpec short-circuits a feature-supplied spec', () => {
        const preset = { method: 'GET' };
        (0, node_assert_1.strictEqual)(__1.stdutil.makeSpec(base({ out: { spec: preset } })), preset);
    });
});
(0, node_test_1.describe)('pipeline:direct', () => {
    (0, node_test_1.test)('direct and graphql answer a method allow.method refuses with a result map', async () => {
        const sdk = __1.ZefoyTiktokBotSDK.test({}, { allow: { method: 'GET' } });
        const direct = await sdk.direct({ path: '/a', method: 'POST' });
        (0, node_assert_1.strictEqual)(direct.ok, false);
        (0, node_assert_1.strictEqual)(direct.err.code, 'spec_method_allow');
        const graphql = await sdk.graphql('{ a }');
        (0, node_assert_1.strictEqual)(graphql.ok, false);
        (0, node_assert_1.strictEqual)(graphql.err.code, 'spec_method_allow');
    });
});
(0, node_test_1.describe)('pipeline:makeResponse', () => {
    (0, node_test_1.test)('guards missing spec / response / result', async () => {
        const u = __1.stdutil;
        (0, node_assert_1.strictEqual)((await u.makeResponse(base({ spec: null, response: {}, result: {} }))).code, 'response_no_spec');
        (0, node_assert_1.strictEqual)((await u.makeResponse(base({ spec: {}, response: null, result: {} }))).code, 'response_no_response');
        (0, node_assert_1.strictEqual)((await u.makeResponse(base({ spec: {}, response: {}, result: null }))).code, 'response_no_result');
    });
    (0, node_test_1.test)('a 4xx response sets result.err and copies headers', async () => {
        const ctx = base({ spec: { step: 's' }, response: resp(404, undefined, { 'x-a': '1' }), result: { ok: false } });
        await __1.stdutil.makeResponse(ctx);
        (0, node_assert_1.ok)(null != ctx.result.err);
        (0, node_assert_1.strictEqual)(ctx.result.status, 404);
        (0, node_assert_1.strictEqual)(ctx.result.headers['x-a'], '1');
    });
    (0, node_test_1.test)('a 2xx response parses the body and marks ok', async () => {
        const ctx = base({ spec: { step: 's' }, response: resp(200, { v: 1 }), result: { ok: false } });
        await __1.stdutil.makeResponse(ctx);
        (0, node_assert_1.strictEqual)(ctx.result.ok, true);
        (0, node_assert_1.deepStrictEqual)(ctx.result.body, { v: 1 });
    });
    (0, node_test_1.test)('records to ctrl.explain when explain is on', async () => {
        const ctx = base({ ctrl: { explain: {} }, spec: { step: 's' }, response: resp(200, { v: 2 }), result: { ok: false } });
        await __1.stdutil.makeResponse(ctx);
        (0, node_assert_1.ok)(null != ctx.ctrl.explain.result);
    });
    (0, node_test_1.test)('a body-parse exception is captured on result.err', async () => {
        const throwing = resp(200, undefined);
        throwing.json = async () => { throw new Error('bad json'); };
        const ctx = base({ spec: { step: 's' }, response: throwing, result: { ok: false } });
        await __1.stdutil.makeResponse(ctx);
        (0, node_assert_1.ok)(null != ctx.result.err);
    });
    (0, node_test_1.test)('short-circuits when a feature already supplied the response', async () => {
        const preset = resp(299);
        const ctx = base({ out: { response: preset }, spec: {}, response: {}, result: {} });
        (0, node_assert_1.strictEqual)(await __1.stdutil.makeResponse(ctx), preset);
    });
});
(0, node_test_1.describe)('pipeline:makeResult', () => {
    (0, node_test_1.test)('guards missing spec / result', () => {
        const u = __1.stdutil;
        (0, node_assert_1.strictEqual)(u.makeResult(base({ spec: null, result: {} })).code, 'result_no_spec');
        (0, node_assert_1.strictEqual)(u.makeResult(base({ spec: {}, result: null })).code, 'result_no_result');
    });
    (0, node_test_1.test)('list op wraps resdata into entity instances', () => {
        const made = [];
        const entity = { make: () => ({ data: (d) => made.push(d) }) };
        const ctx = base({
            op: { name: 'list', entity: 'x' }, entity,
            spec: { step: 's' }, result: { resdata: [{ a: 1 }, { a: 2 }] },
        });
        const r = __1.stdutil.makeResult(ctx);
        (0, node_assert_1.strictEqual)(r.resdata.length, 2);
        (0, node_assert_1.strictEqual)(made.length, 2);
    });
    (0, node_test_1.test)('an empty list yields an empty resdata array', () => {
        const ctx = base({ op: { name: 'list', entity: 'x' }, entity: { make: () => ({ data: () => { } }) }, spec: { step: 's' }, result: { resdata: [] } });
        const r = __1.stdutil.makeResult(ctx);
        (0, node_assert_1.deepStrictEqual)(r.resdata, []);
    });
    (0, node_test_1.test)('short-circuits on a preset result', () => {
        const preset = { ok: true };
        (0, node_assert_1.strictEqual)(__1.stdutil.makeResult(base({ out: { result: preset }, spec: {}, result: {} })), preset);
    });
});
(0, node_test_1.describe)('pipeline:makeRequest', () => {
    (0, node_test_1.test)('guards a missing spec', async () => {
        (0, node_assert_1.strictEqual)((await __1.stdutil.makeRequest(base({ spec: null }))).code, 'request_no_spec');
    });
    (0, node_test_1.test)('a null transport result becomes a response error', async () => {
        const ctx = base({ utility: utilWith(async () => null), spec: { step: 's', method: 'GET', headers: {} } });
        const r = await __1.stdutil.makeRequest(ctx);
        (0, node_assert_1.ok)(null != r.err);
    });
    (0, node_test_1.test)('an Error transport result is carried on the response', async () => {
        const boom = err('boom', 'boom');
        const ctx = base({ utility: utilWith(async () => boom), spec: { step: 's', method: 'GET', headers: {} } });
        const r = await __1.stdutil.makeRequest(ctx);
        (0, node_assert_1.strictEqual)(r.err, boom);
    });
    (0, node_test_1.test)('a normal transport response is wrapped', async () => {
        const ctx = base({ utility: utilWith(async () => resp(200, { a: 1 })), spec: { step: 's', method: 'GET', headers: {} } });
        const r = await __1.stdutil.makeRequest(ctx);
        (0, node_assert_1.strictEqual)(r.status, 200);
    });
    (0, node_test_1.test)('records the fetchdef to ctrl.explain', async () => {
        const ctx = base({
            ctrl: { explain: {} },
            utility: utilWith(async () => resp(200, {})),
            spec: { step: 's', method: 'GET', headers: {} },
        });
        await __1.stdutil.makeRequest(ctx);
        (0, node_assert_1.ok)(null != ctx.ctrl.explain.fetchdef);
    });
    (0, node_test_1.test)('a fetchdef error surfaces as a response error', async () => {
        const u = Object.assign(Object.create(__1.stdutil), {
            makeFetchDef: () => err('fetchdef_boom', 'boom'),
        });
        const ctx = base({ utility: u, spec: { step: 's', method: 'GET', headers: {} } });
        const r = await __1.stdutil.makeRequest(ctx);
        (0, node_assert_1.ok)(null != r.err);
    });
    (0, node_test_1.test)('short-circuits a feature-supplied request', async () => {
        const preset = resp(201);
        (0, node_assert_1.strictEqual)(await __1.stdutil.makeRequest(base({ out: { request: preset }, spec: {} })), preset);
    });
});
(0, node_test_1.describe)('pipeline:makeFetchDef', () => {
    (0, node_test_1.test)('guards a missing spec', () => {
        (0, node_assert_1.strictEqual)(__1.stdutil.makeFetchDef(base({ spec: null })).code, 'fetchdef_no_spec');
    });
    (0, node_test_1.test)('serialises an object body to JSON and inits a missing result', () => {
        const ctx = base({
            result: null,
            spec: { step: 's', method: 'POST', headers: {}, base: 'http://h', prefix: '', suffix: '', parts: ['a'], body: { x: 1 } },
        });
        const fd = __1.stdutil.makeFetchDef(ctx);
        (0, node_assert_1.strictEqual)(typeof fd.body, 'string');
        (0, node_assert_1.ok)(fd.url.includes('http://h'));
        (0, node_assert_1.ok)(null != ctx.result); // result was lazily created
    });
});
(0, node_test_1.describe)('pipeline:makeError + done', () => {
    (0, node_test_1.test)('done returns resdata on success', () => {
        (0, node_assert_1.strictEqual)(__1.stdutil.done(base({ result: { ok: true, resdata: 42 } })), 42);
    });
    (0, node_test_1.test)('done throws the error when not ok', () => {
        let threw = false;
        try {
            __1.stdutil.done(base({ result: { ok: false } }));
        }
        catch (e) {
            threw = true;
        }
        (0, node_assert_1.strictEqual)(threw, true);
    });
    (0, node_test_1.test)('done cleans ctrl.explain on success', () => {
        const ctx = base({ ctrl: { explain: { result: { err: 'x' } } }, result: { ok: true, resdata: 7 } });
        (0, node_assert_1.strictEqual)(__1.stdutil.done(ctx), 7);
    });
    (0, node_test_1.test)('makeError returns resdata instead of throwing when ctrl.throw is false', () => {
        const ctx = base({ ctrl: { throw: false }, result: { ok: false, resdata: 'fallback' } });
        (0, node_assert_1.strictEqual)(__1.stdutil.makeError(ctx), 'fallback');
    });
    (0, node_test_1.test)('makeError records to ctrl.explain', () => {
        const ctx = base({ ctrl: { throw: false, explain: {} }, result: { ok: false } });
        __1.stdutil.makeError(ctx);
        (0, node_assert_1.ok)(null != ctx.ctrl.explain.err);
    });
});
(0, node_test_1.describe)('pipeline:featureAdd ordering', () => {
    function client() { return { _features: [{ name: 'a' }, { name: 'b' }] }; }
    (0, node_test_1.test)('appends by default', () => {
        const c = client();
        __1.stdutil.featureAdd({ client: c, utility: __1.stdutil }, { name: 'z', _options: {} });
        (0, node_assert_1.strictEqual)(c._features.map((f) => f.name).join(','), 'a,b,z');
    });
    (0, node_test_1.test)('__before__ inserts ahead of the named feature', () => {
        const c = client();
        __1.stdutil.featureAdd({ client: c, utility: __1.stdutil }, { name: 'z', _options: { __before__: 'b' } });
        (0, node_assert_1.strictEqual)(c._features.map((f) => f.name).join(','), 'a,z,b');
    });
    (0, node_test_1.test)('__after__ inserts behind the named feature', () => {
        const c = client();
        __1.stdutil.featureAdd({ client: c, utility: __1.stdutil }, { name: 'z', _options: { __after__: 'a' } });
        (0, node_assert_1.strictEqual)(c._features.map((f) => f.name).join(','), 'a,z,b');
    });
    (0, node_test_1.test)('__replace__ swaps the named feature', () => {
        const c = client();
        __1.stdutil.featureAdd({ client: c, utility: __1.stdutil }, { name: 'z', _options: { __replace__: 'a' } });
        (0, node_assert_1.strictEqual)(c._features.map((f) => f.name).join(','), 'z,b');
    });
});
(0, node_test_1.describe)('pipeline:feature order', () => {
    function resolve(feature) {
        const ctx = { utility: __1.stdutil, options: { feature }, config: { options: {} } };
        return __1.stdutil.makeOptions(ctx);
    }
    (0, node_test_1.test)('map form is ordered test-first (test is the base transport)', () => {
        const o = resolve({ metrics: { active: true }, test: { active: true } });
        (0, node_assert_1.strictEqual)(o.__derived__.featureorder.join(','), 'test,metrics');
    });
    (0, node_test_1.test)('array form preserves the explicit developer-specified order', () => {
        const o = resolve([{ name: 'metrics', active: true }, { name: 'test', active: true }]);
        (0, node_assert_1.strictEqual)(o.__derived__.featureorder.join(','), 'metrics,test');
        // the array is normalized to a map for merge/init, opts preserved
        (0, node_assert_1.strictEqual)(o.feature.metrics.active, true);
        (0, node_assert_1.strictEqual)(o.feature.test.active, true);
    });
    (0, node_test_1.test)('map form with no test orders names deterministically', () => {
        const o = resolve({ retry: { active: true }, cache: { active: true } });
        (0, node_assert_1.strictEqual)(o.__derived__.featureorder.join(','), 'cache,retry');
    });
});
(0, node_test_1.describe)('pipeline:makeOptions', () => {
    (0, node_test_1.test)('clients built from one options object keep its maps and see its edits', () => {
        const probe = { x: 1 };
        const testopts = { active: true };
        const options = { entity: { probe }, feature: { test: testopts } };
        const first = new __1.ZefoyTiktokBotSDK(options);
        (0, node_assert_1.strictEqual)(options.entity.probe, probe);
        (0, node_assert_1.strictEqual)(options.feature.test, testopts);
        probe.x = 2;
        const second = new __1.ZefoyTiktokBotSDK(options);
        (0, node_assert_1.strictEqual)(second.options().entity.probe.x, 2);
        (0, node_assert_1.strictEqual)(first.options().entity.probe.x, 1);
    });
    (0, node_test_1.test)('a config option does not reach the caller\'s maps', () => {
        const options = { entity: { probe: { x: 1 } } };
        const ctx = { utility: __1.stdutil, options, config: { options: { entity: { probe: { y: 5 } } } } };
        const o = __1.stdutil.makeOptions(ctx);
        (0, node_assert_1.strictEqual)(o.entity.probe.x, 1);
        (0, node_assert_1.strictEqual)(o.entity.probe.y, 5);
        (0, node_assert_1.deepStrictEqual)(options, { entity: { probe: { x: 1 } } });
    });
});
// A cookie credential as prepareAuth writes it: `<scheme>=K` for the probe
// key, with no scheme prefix and nothing else in the bag.
const COOKIE_PAIR = /^[^=;]+=K$/;
(0, node_test_1.describe)('pipeline:prepareAuth', () => {
    function authCtx(options, spec) {
        return base({ client: { options: () => options }, spec });
    }
    function bags() {
        return { headers: {}, query: {} };
    }
    // `basic: false` is explicit: an HTTP Basic API's generated config carries
    // `auth.basic: true`, and a client that merges it in takes the Basic
    // branch, which base64-joins the key with a password rather than placing
    // the key as it is.
    function auth(prefix) {
        return { prefix, basic: false };
    }
    // Run prepareAuth with both containers present and see which one the
    // generated utility writes to, and under what name. Null means this SDK
    // places no credential at all — a public API — which the cases below then
    // assert instead.
    // `pair` is the `<scheme>=` lead-in of a COOKIE credential, which rides the
    // header bag under the key `cookie` rather than taking a header of its own.
    function probe(options) {
        const ctx = authCtx(options, bags());
        __1.stdutil.prepareAuth(ctx);
        for (const where of ['headers', 'query']) {
            const name = Object.keys(ctx.spec[where])[0];
            if (null == name)
                continue;
            const value = ctx.spec[where][name];
            const pair = COOKIE_PAIR.test(String(value)) && 'cookie' === name && 'headers' === where
                ? String(value).slice(0, -1)
                : '';
            return { where, name, value, pair };
        }
        return null;
    }
    const CRED = probe({ apikey: 'K', auth: auth('Bearer') });
    // Every credential this SDK could possibly place: both credentials and
    // Basic switched on, so whichever branch the API has, something lands
    // unless the API is public.
    const ANY = probe({ apikey: 'K', secret: 'S', auth: { prefix: 'Bearer', basic: true } });
    function placed(options, seed) {
        const spec = bags();
        // Seed what prepareAuth would have written: CRED.pair is the `<scheme>=`
        // lead-in for a cookie and '' for a header or query credential.
        if (null != CRED && null != seed)
            spec[CRED.where][CRED.name] = CRED.pair + seed;
        const ctx = authCtx(options, spec);
        __1.stdutil.prepareAuth(ctx);
        return null == CRED ? undefined : ctx.spec[CRED.where][CRED.name];
    }
    (0, node_test_1.test)('guards a missing spec', () => {
        (0, node_assert_1.strictEqual)(__1.stdutil.prepareAuth(authCtx({ auth: auth(''), apikey: 'K' }, null)).code, 'auth_no_spec');
    });
    // Without this the cases below cannot fail for an SDK whose credential the
    // probe misses: every one of them takes the public-API path instead.
    (0, node_test_1.test)('the probe finds the credential this SDK places', () => {
        (0, node_assert_1.strictEqual)(null != CRED, null != ANY);
    });
    (0, node_test_1.test)('the apikey is placed where this API puts it', () => {
        if (null == CRED) {
            // A public API places nothing, and that is the whole assertion.
            (0, node_assert_1.strictEqual)(placed({ apikey: 'K', auth: auth('Bearer') }), undefined);
            return;
        }
        (0, node_assert_1.ok)('headers' === CRED.where || 'query' === CRED.where);
        if ('' !== CRED.pair) {
            // A cookie credential is a `<scheme>=<key>` pair, and the scheme name
            // leaves no room for the option's prefix.
            (0, node_assert_1.ok)(COOKIE_PAIR.test(String(CRED.value)), String(CRED.value));
            return;
        }
        // A header credential is prefix-joined; a query credential is the raw
        // key, because a query parameter has nowhere to put a scheme name.
        (0, node_assert_1.strictEqual)(CRED.value, 'headers' === CRED.where ? 'Bearer K' : 'K');
    });
    (0, node_test_1.test)('a raw apikey (empty prefix) goes in as-is', () => {
        const raw = null == CRED ? undefined : CRED.pair + 'K';
        (0, node_assert_1.strictEqual)(placed({ apikey: 'K', auth: auth('') }), raw);
    });
    (0, node_test_1.test)('an empty apikey drops the credential', () => {
        (0, node_assert_1.strictEqual)(placed({ apikey: '', auth: auth('Bearer') }, 'stale'), undefined);
    });
    (0, node_test_1.test)('a public API (no auth block) drops the credential', () => {
        (0, node_assert_1.strictEqual)(placed({ apikey: 'K' }, 'stale'), undefined);
    });
    (0, node_test_1.test)('a missing apikey option drops the credential', () => {
        (0, node_assert_1.strictEqual)(placed({ auth: auth('Bearer') }, 'stale'), undefined);
    });
    // HTTP Basic joins the key with a password, which may be empty (RFC 7617):
    // Lob documents its key as the user with a blank password. An SDK for an
    // API that is not HTTP Basic has no such branch, and the first placement
    // below tells the two apart.
    (0, node_test_1.test)('HTTP Basic sends the key with a blank password', () => {
        if (null == CRED || 'headers' !== CRED.where || '' !== CRED.pair)
            return;
        const basic = { prefix: 'Basic', basic: true };
        const b64 = (s) => Buffer.from(s).toString('base64');
        if (placed({ apikey: 'K', secret: 'S', auth: basic }) !== 'Basic ' + b64('K:S'))
            return;
        (0, node_assert_1.strictEqual)(placed({ apikey: 'K', auth: basic }), 'Basic ' + b64('K:'));
        (0, node_assert_1.strictEqual)(placed({ apikey: 'K', secret: '', auth: basic }), 'Basic ' + b64('K:'));
        (0, node_assert_1.strictEqual)(placed({ apikey: '', secret: 'S', auth: basic }, 'stale'), undefined);
    });
});
(0, node_test_1.describe)('pipeline:prepareQuery', () => {
    // The generated config lists path parameters as args.params. A match field
    // that fills the path must not be sent again as a query parameter, which a
    // strict server rejects.
    (0, node_test_1.test)('a path parameter stays out of the query', () => {
        const point = { args: { params: [{ name: 'id', kind: 'param' }] } };
        const ctx = base({ point, reqmatch: { id: 'i1', q: 'x' } });
        (0, node_assert_1.deepStrictEqual)(__1.stdutil.prepareQuery(ctx), { q: 'x' });
    });
    (0, node_test_1.test)('an action is never a query parameter', () => {
        const ctx = base({ point: { args: { params: [] } }, reqmatch: { $action: 'go', q: 'x' } });
        (0, node_assert_1.deepStrictEqual)(__1.stdutil.prepareQuery(ctx), { q: 'x' });
    });
    // A query argument's orig is the name the API definition gives it, which
    // the model may have renamed for the caller.
    (0, node_test_1.test)('a query argument goes out under its orig', () => {
        const point = { args: { query: [{ name: 'item_id', orig: 'itemIds', kind: 'query' }] } };
        const ctx = base({ point, reqmatch: { item_id: ['i1'], q: 'x' } });
        (0, node_assert_1.deepStrictEqual)(__1.stdutil.prepareQuery(ctx), { itemIds: ['i1'], q: 'x' });
    });
});
(0, node_test_1.describe)('pipeline:result helpers', () => {
    (0, node_test_1.test)('resultHeaders with no forEach yields an empty map', () => {
        const ctx = base({ response: { headers: {} }, result: {} });
        __1.stdutil.resultHeaders(ctx);
        (0, node_assert_1.deepStrictEqual)(ctx.result.headers, {});
    });
    (0, node_test_1.test)('resultBody skips parsing when the body is absent', async () => {
        const ctx = base({ response: { json: async () => ({ a: 1 }), body: null }, result: {} });
        await __1.stdutil.resultBody(ctx);
        (0, node_assert_1.strictEqual)(ctx.result.body, undefined);
    });
    // The agent and the body preview may carry a registered value; the body is
    // cleaned before the bound so a split value cannot leave its prefix.
    (0, node_test_1.test)('resultBody masks a registered value in the agent and across the preview bound', async () => {
        const secret = 'PIPELINE-SECRET-a1b2c3d4e5f6';
        const text = 'x'.repeat(150) + secret + 'y'.repeat(100);
        const ctx = base({
            options: { __derived__: { clean: { active: true, keys: [], values: [], mask: '[redacted]', hint: 0, min: 4 } } },
            spec: { headers: { 'user-agent': 'Probe ' + secret } },
            response: { body: 'body', json: async () => { throw Object.assign(new SyntaxError('bad json'), { text }); } },
            result: { status: 200, headers: { 'content-type': 'text/html' } },
        });
        __1.stdutil.cleanAdd(ctx, secret);
        await __1.stdutil.resultBody(ctx);
        const message = String(ctx.result.err.message);
        (0, node_assert_1.strictEqual)(ctx.result.err.code, 'response_content_type');
        (0, node_assert_1.ok)(message.includes('user-agent Probe [redacted]'), message);
        (0, node_assert_1.ok)(message.includes('body: ' + 'x'.repeat(150) + '[redacted]'), message);
        (0, node_assert_1.ok)(!message.includes(secret.slice(0, 8)), message);
    });
});
//# sourceMappingURL=pipeline.test.js.map