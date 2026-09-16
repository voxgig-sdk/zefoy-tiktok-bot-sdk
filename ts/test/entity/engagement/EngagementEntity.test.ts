

import Path from 'node:path'
import * as Fs from 'node:fs'

import { test, describe, afterEach } from 'node:test'
import assert from 'node:assert'
import { createLiveTransport } from '../../live-runner'
import { runLiveEntity } from '../../live-entity'


import { ZefoyTiktokBotSDK, BaseFeature, stdutil } from '../../..'

import {
  envOverride,
  liveClientOptions,
  liveDelay,
  loadEnvLocal,
  makeCtrl,
  makeMatch,
  makeReqdata,
  makeStepData,
  makeValid,
  maybeSkipControl,
} from '../../utility'


// AFTER the imports on purpose: TypeScript hoists `import` above any
// statement in the emitted CommonJS, so a loader placed above them would
// run only after every imported module had already been evaluated - and
// anything reading process.env at module scope would miss these values.
loadEnvLocal(__dirname + '/../../../.env.local')


describe('EngagementEntity', async () => {

  // Per-test live pacing. Delay is read from sdk-test-control.json's
  // `test.live.delayMs`; only sleeps when ZEFOY_TIKTOK_BOT_TEST_LIVE=TRUE.
  afterEach(liveDelay('ZEFOY_TIKTOK_BOT_TEST_LIVE'))

  test('instance', async () => {
    const testsdk = ZefoyTiktokBotSDK.test()
    const ent = testsdk.Engagement()
    assert(null != ent)
  })


  test('basic', async (t) => {

    const live = 'TRUE' === process.env.ZEFOY_TIKTOK_BOT_TEST_LIVE
    for (const op of ['create']) {
      if (!live && maybeSkipControl(t, 'entityOp', 'engagement.' + op, live)) return
    }

    
    const setup = basicSetup()
    if (setup.live) {
      return runLiveEntity(setup, {"active":true,"alias":{"field":{}},"fields":[{"active":true,"name":"amount","req":false,"short":"The amount of engagement to acquire (if applicable)","type":"`$INTEGER`","index$":0},{"active":true,"name":"estimatedTime","req":false,"short":"Estimated time to complete in seconds","type":"`$INTEGER`","index$":1},{"active":true,"name":"message","req":false,"short":"Response message","type":"`$STRING`","index$":2},{"active":true,"name":"status","req":false,"short":"Current status of the boost request","type":"`$STRING`","index$":3},{"active":true,"name":"success","req":false,"short":"Indicates if the request was successful","type":"`$BOOLEAN`","index$":4},{"active":true,"name":"type","op":{"create":{"req":true,"type":"`$STRING`"}},"req":false,"short":"The type of engagement boosted","type":"`$STRING`","index$":5},{"active":true,"name":"url","req":true,"short":"The TikTok video or profile URL to boost","type":"`$STRING`","index$":6}],"name":"engagement","op":{"create":{"input":"data","name":"create","points":[{"active":true,"args":{},"contract":{"id":"POST /api/boost","json":"{\"operationId\":\"boostEngagement\",\"parameters\":[],\"protocol\":\"http\",\"requestBody\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"amount\":{\"description\":\"The amount of engagement to acquire (if applicable)\",\"example\":100,\"minimum\":1,\"type\":\"integer\"},\"type\":{\"description\":\"The type of engagement to boost\",\"enum\":[\"likes\",\"followers\",\"shares\",\"views\"],\"example\":\"likes\",\"type\":\"string\"},\"url\":{\"description\":\"The TikTok video or profile URL to boost\",\"example\":\"https://www.tiktok.com/@username/video/1234567890123456789\",\"type\":\"string\"}},\"required\":[\"url\",\"type\"],\"type\":\"object\"}}},\"required\":true},\"responses\":{\"200\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"estimatedTime\":{\"description\":\"Estimated time to complete in seconds\",\"example\":300,\"type\":\"integer\"},\"message\":{\"description\":\"Response message\",\"example\":\"Engagement boost initiated successfully\",\"type\":\"string\"},\"status\":{\"description\":\"Current status of the boost request\",\"example\":\"processing\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":true,\"type\":\"boolean\"},\"type\":{\"description\":\"The type of engagement boosted\",\"example\":\"likes\",\"type\":\"string\"}},\"type\":\"object\"}}},\"description\":\"Engagement boost request successfully processed\"},\"400\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Bad request - Invalid parameters\"},\"401\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Unauthorized - Invalid or missing session ID\"},\"403\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Forbidden - Cloudflare protection or rate limit exceeded\"},\"429\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Too many requests - Rate limit exceeded\"},\"500\":{\"content\":{\"application/json\":{\"schema\":{\"properties\":{\"code\":{\"description\":\"Error code\",\"example\":\"INVALID_SESSION\",\"type\":\"string\"},\"error\":{\"description\":\"Error message\",\"example\":\"Invalid session ID or Cloudflare protection active\",\"type\":\"string\"},\"success\":{\"description\":\"Indicates if the request was successful\",\"example\":false,\"type\":\"boolean\"}},\"type\":\"object\"}}},\"description\":\"Internal server error\"}},\"security\":[{\"sessionAuth\":[]}],\"securitySchemes\":{\"cloudflareAuth\":{\"description\":\"Cloudflare clearance cookie required for bypassing Cloudflare protection\",\"in\":\"cookie\",\"name\":\"cf_clearance\",\"type\":\"apiKey\"},\"sessionAuth\":{\"description\":\"Session ID obtained from zefoy.com cookies. You need to manually obtain this from the browser's cookie tab when visiting zefoy.com\",\"in\":\"cookie\",\"name\":\"PHPSESSID\",\"type\":\"apiKey\"}},\"securitySource\":\"operation\"}","source":"openapi3","version":1},"kind":"http","method":"POST","orig":"/api/boost","segments":[{"lit":"api"},{"lit":"boost"}],"select":{},"transform":{"req":"`reqdata`","res":"`body`"},"index$":0}],"key$":"create"}},"relations":{"ancestors":[]},"key$":"engagement","name__orig":"engagement","Name":"Engagement","name_":"engagement","name-":"engagement","NAME":"ENGAGEMENT","index$":0}, {"active":true,"entity":"engagement","key$":"BasicEngagementFlow","kind":"basic","name":"BasicEngagementFlow","param":{},"step":[{"active":true,"data":{},"input":{"ref":"engagement_ref01"},"match":{},"op":"create","spec":[],"valid":[],"index$":0}]}, 'Engagement')
    }
    const client = setup.client
    const struct = setup.struct

    const isempty = struct.isempty
    const select = struct.select


    // CREATE
    const engagement_ref01_ent = client.Engagement()
    let engagement_ref01_data = setup.data.new.engagement['engagement_ref01']

    engagement_ref01_data = (await engagement_ref01_ent.create(engagement_ref01_data)).data()
    assert(null != engagement_ref01_data)


  })
})



function basicSetup(extra?: any) {
  // TODO: fix test def options
  const options: any = {} // null

  // TODO: needs test utility to resolve path
  const entityDataFile =
    Path.resolve(__dirname, 
      '../../../../.sdk/test/entity/engagement/EngagementTestData.json')

  // TODO: file ready util needed?
  const entityDataSource = Fs.readFileSync(entityDataFile).toString('utf8')

  // TODO: need a xlang JSON parse utility in voxgig/struct with better error msgs
  const entityData = JSON.parse(entityDataSource)

  options.entity = entityData.existing

  let client = ZefoyTiktokBotSDK.test(options, extra)
  const struct = client.utility().struct
  const merge = struct.merge
  const transform = struct.transform

  let idmap = transform(
    ['engagement01','engagement02','engagement03'],
    {
      '`$PACK`': ['', {
        '`$KEY`': '`$COPY`',
        '`$VAL`': ['`$FORMAT`', 'upper', '`$COPY`']
      }]
    })

  const env = envOverride({
    'ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID': idmap,
    'ZEFOY_TIKTOK_BOT_TEST_LIVE': 'FALSE',
    'ZEFOY_TIKTOK_BOT_TEST_EXPLAIN': 'FALSE',
    'ZEFOY_TIKTOK_BOT_APIKEY': '',
  })

  idmap = env['ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID']

  const live = 'TRUE' === env.ZEFOY_TIKTOK_BOT_TEST_LIVE

  const transport = createLiveTransport()
  if (live) {
    const rawIds = process.env['ZEFOY_TIKTOK_BOT_TEST_ENGAGEMENT_ENTID']
    idmap = rawIds && rawIds.trim() ? JSON.parse(rawIds) : {}
    if (!idmap || Array.isArray(idmap) || typeof idmap !== 'object') {
      throw new Error('Live ENTID must be a JSON object')
    }
    client = new ZefoyTiktokBotSDK(merge([
      // FIRST, so the generated fields below win: sdk-test-control.json's
      // test.client.options adds to the live client, it does not redirect it.
      liveClientOptions(),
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
    ]))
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
  }

  return setup
}
  
