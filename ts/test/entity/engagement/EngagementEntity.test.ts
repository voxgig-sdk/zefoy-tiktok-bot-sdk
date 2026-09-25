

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
      return runLiveEntity(setup, {"active":true,"alias":{"field":{}},"fields":{"amount":{"a":true,"h":"Amount","n":"amount","r":false,"sh":"The amount of engagement to acquire (if applicable)","t":"`$INTEGER`","key$":"amount","index$":0},"estimatedTime":{"a":true,"h":"Estimated Time","n":"estimatedTime","r":false,"sh":"Estimated time to complete in seconds","t":"`$INTEGER`","key$":"estimatedTime","index$":1},"message":{"a":true,"h":"Message","n":"message","r":false,"sh":"Response message","t":"`$STRING`","key$":"message","index$":2},"status":{"a":true,"h":"Status","n":"status","r":false,"sh":"Current status of the boost request","t":"`$STRING`","key$":"status","index$":3},"success":{"a":true,"h":"Success","n":"success","r":false,"sh":"Indicates if the request was successful","t":"`$BOOLEAN`","key$":"success","index$":4},"type":{"a":true,"h":"Type","n":"type","op":{"create":{"req":true,"type":"`$STRING`"}},"r":false,"sh":"The type of engagement boosted","t":"`$STRING`","key$":"type","index$":5},"url":{"a":true,"h":"Url","n":"url","r":true,"sh":"The TikTok video or profile URL to boost","t":"`$STRING`","key$":"url","index$":6}},"name":"engagement","op":{"create":{"input":"data","name":"create","points":[{"a":true,"co":{"id":"POST /api/boost","source":"openapi3","version":2},"g":{},"k":"http","m":"POST","o":"/api/boost","q":{},"r":{},"s":[{"lit":"api"},{"lit":"boost"}],"t":{"req":"`reqdata`","res":"`body`"},"index$":0}],"key$":"create"}},"relations":{"ancestors":[]},"key$":"engagement","name__orig":"engagement","Name":"Engagement","name_":"engagement","name-":"engagement","NAME":"ENGAGEMENT","index$":0}, {"active":true,"entity":"engagement","key$":"BasicEngagementFlow","kind":"basic","name":"BasicEngagementFlow","param":{},"step":[{"a":true,"d":{},"i":{"ref":"engagement_ref01"},"m":{},"o":"create","s":[],"v":[],"index$":0}]}, 'Engagement', {"POST /api/boost":{"protocol":"http","operationId":"boostEngagement","requestBody":{"required":true,"content":{"application/json":{"schema":{"type":"object","required":["url","type"],"properties":{"url":{"type":"string","description":"The TikTok video or profile URL to boost","example":"https://www.tiktok.com/@username/video/1234567890123456789","key$":"url"},"type":{"type":"string","enum":["likes","followers","shares","views"],"description":"The type of engagement to boost","example":"likes","key$":"type"},"amount":{"type":"integer","description":"The amount of engagement to acquire (if applicable)","minimum":1,"example":100,"key$":"amount"}},"index$":1}}}},"responses":{"200":{"description":"Engagement boost request successfully processed","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":true,"key$":"success"},"message":{"type":"string","description":"Response message","example":"Engagement boost initiated successfully","key$":"message"},"type":{"type":"string","description":"The type of engagement boosted","example":"likes","key$":"type"},"status":{"type":"string","description":"Current status of the boost request","example":"processing","key$":"status"},"estimatedTime":{"type":"integer","description":"Estimated time to complete in seconds","example":300,"key$":"estimatedTime"}},"index$":0}}}},"400":{"description":"Bad request - Invalid parameters","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":false},"error":{"type":"string","description":"Error message","example":"Invalid session ID or Cloudflare protection active"},"code":{"type":"string","description":"Error code","example":"INVALID_SESSION"}},"x-ref":"#/components/schemas/Error"}}}},"401":{"description":"Unauthorized - Invalid or missing session ID","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":false},"error":{"type":"string","description":"Error message","example":"Invalid session ID or Cloudflare protection active"},"code":{"type":"string","description":"Error code","example":"INVALID_SESSION"}},"x-ref":"#/components/schemas/Error"}}}},"403":{"description":"Forbidden - Cloudflare protection or rate limit exceeded","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":false},"error":{"type":"string","description":"Error message","example":"Invalid session ID or Cloudflare protection active"},"code":{"type":"string","description":"Error code","example":"INVALID_SESSION"}},"x-ref":"#/components/schemas/Error"}}}},"429":{"description":"Too many requests - Rate limit exceeded","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":false},"error":{"type":"string","description":"Error message","example":"Invalid session ID or Cloudflare protection active"},"code":{"type":"string","description":"Error code","example":"INVALID_SESSION"}},"x-ref":"#/components/schemas/Error"}}}},"500":{"description":"Internal server error","content":{"application/json":{"schema":{"type":"object","properties":{"success":{"type":"boolean","description":"Indicates if the request was successful","example":false},"error":{"type":"string","description":"Error message","example":"Invalid session ID or Cloudflare protection active"},"code":{"type":"string","description":"Error code","example":"INVALID_SESSION"}},"x-ref":"#/components/schemas/Error"}}}}},"parameters":[],"security":[{"sessionAuth":[]}],"securitySource":"operation","securitySchemes":{"sessionAuth":{"type":"apiKey","in":"cookie","name":"PHPSESSID","description":"Session ID obtained from zefoy.com cookies. You need to manually obtain this from the browser's cookie tab when visiting zefoy.com"},"cloudflareAuth":{"type":"apiKey","in":"cookie","name":"cf_clearance","description":"Cloudflare clearance cookie required for bypassing Cloudflare protection"}}}})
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
  
