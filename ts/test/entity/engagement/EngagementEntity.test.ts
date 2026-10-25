

import Path from 'node:path'
import * as Fs from 'node:fs'

import { test, describe, afterEach } from 'node:test'
import assert from 'node:assert'
import { createLiveTransport } from '../../live-runner'
import { runLiveEntity } from '../../live-entity'


import { ZefoyTiktokBotSDK, BaseFeature, config, stdutil } from '../../..'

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


  test('validate', async (t) => {
    if (null == (config as any).feature?.validate) {
      t.skip('feature not present in this SDK: validate')
      return
    }
    const client = ZefoyTiktokBotSDK.test(undefined, { feature: { validate: { active: true } } })
    await assert.rejects(client.Engagement().create({"amount":"x","type":"x","url":"x"} as any),
      (err: any) => 'validate_failed' === err.code)
  })



  test('basic', async (t) => {

    const live = 'TRUE' === process.env.ZEFOY_TIKTOK_BOT_TEST_LIVE
    for (const op of ['create']) {
      if (!live && maybeSkipControl(t, 'entityOp', 'engagement.' + op, live)) return
    }

    
    const setup = basicSetup()
    if (setup.live) {
      return runLiveEntity(setup, {"active":true,"alias":{"field":{}},"fields":{"amount":{"a":true,"h":"Amount","n":"amount","r":false,"sh":"The amount of engagement to acquire (if applicable)","t":"`$INTEGER`","key$":"amount","index$":0},"estimatedTime":{"a":true,"h":"Estimated Time","n":"estimatedTime","r":false,"sh":"Estimated time to complete in seconds","t":"`$INTEGER`","key$":"estimatedTime","index$":1},"message":{"a":true,"h":"Message","n":"message","r":false,"sh":"Response message","t":"`$STRING`","key$":"message","index$":2},"status":{"a":true,"h":"Status","n":"status","r":false,"sh":"Current status of the boost request","t":"`$STRING`","key$":"status","index$":3},"success":{"a":true,"h":"Success","n":"success","r":false,"sh":"Indicates if the request was successful","t":"`$BOOLEAN`","key$":"success","index$":4},"type":{"a":true,"h":"Type","n":"type","op":{"create":{"req":true,"type":"`$STRING`"}},"r":false,"sh":"The type of engagement boosted","t":"`$STRING`","key$":"type","index$":5},"url":{"a":true,"h":"Url","n":"url","r":true,"sh":"The TikTok video or profile URL to boost","t":"`$STRING`","key$":"url","index$":6}},"name":"engagement","op":{"create":{"input":"data","name":"create","points":[{"a":true,"bf":["amount","type","url"],"co":{"id":"POST /api/boost","source":"openapi3","version":2},"g":{},"k":"http","m":"POST","o":"/api/boost","q":{},"r":{},"rs":{"kind":"json","media":"application/json"},"s":[{"lit":"api"},{"lit":"boost"}],"t":{"req":"`reqdata`","res":"`body`"},"index$":0}],"key$":"create"}},"relations":{"ancestors":[]},"key$":"engagement","name__orig":"engagement","Name":"Engagement","name_":"engagement","name-":"engagement","NAME":"ENGAGEMENT","index$":0}, {"active":true,"entity":"engagement","key$":"BasicEngagementFlow","kind":"basic","name":"BasicEngagementFlow","param":{},"step":[{"a":true,"d":{},"i":{"ref":"engagement_ref01"},"m":{},"o":"create","s":[],"v":[],"index$":0}]}, 'Engagement', {"POST /api/boost":{"protocol":"http","requestBody":{"required":true,"content":{"application/json":{"schema":{"type":"object","required":["url","type"],"properties":{"url":{"type":"string","description":"The TikTok video or profile URL to boost","example":"https://www.tiktok.com/@username/video/1234567890123456789","key$":"url"},"type":{"type":"string","enum":["likes","followers","shares","views"],"description":"The type of engagement to boost","example":"likes","key$":"type"},"amount":{"type":"integer","description":"The amount of engagement to acquire (if applicable)","minimum":1,"example":100,"key$":"amount"}},"index$":1}}}},"parameters":[]}}, { strict: LIVE_STRICT, t })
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



// main.kit.test.live.strict is true (the default is true): a live
// request that fails, or a live test missing an input it needs,
// fails the test.
// An account with no record for a test to read skips it either way.
const LIVE_STRICT = true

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
  
