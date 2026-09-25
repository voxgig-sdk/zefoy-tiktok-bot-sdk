
import { test, describe } from 'node:test'
import { equal } from 'node:assert'


import { ZefoyTiktokBotSDK } from '..'


describe('exists', async () => {

  test('test-mode', () => {
    const testsdk = ZefoyTiktokBotSDK.test()
    equal(testsdk instanceof ZefoyTiktokBotSDK, true,
      'ZefoyTiktokBotSDK.test() must return a client synchronously')
  })

})
