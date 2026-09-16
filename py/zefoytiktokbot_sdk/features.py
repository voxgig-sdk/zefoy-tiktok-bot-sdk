# ZefoyTiktokBot SDK feature factory

from zefoytiktokbot_sdk.feature.base_feature import ZefoyTiktokBotBaseFeature
from zefoytiktokbot_sdk.feature.ratelimit_feature import ZefoyTiktokBotRatelimitFeature
from zefoytiktokbot_sdk.feature.retry_feature import ZefoyTiktokBotRetryFeature
from zefoytiktokbot_sdk.feature.test_feature import ZefoyTiktokBotTestFeature
from zefoytiktokbot_sdk.feature.timeout_feature import ZefoyTiktokBotTimeoutFeature


_FEATURES = {
    "base": lambda: ZefoyTiktokBotBaseFeature(),
    "ratelimit": lambda: ZefoyTiktokBotRatelimitFeature(),
    "retry": lambda: ZefoyTiktokBotRetryFeature(),
    "test": lambda: ZefoyTiktokBotTestFeature(),
    "timeout": lambda: ZefoyTiktokBotTimeoutFeature(),
}


def _make_feature(name):
    factory = _FEATURES.get(name)
    if factory is not None:
        return factory()
    return _FEATURES["base"]()


# True when this SDK was generated with the named feature class - the
# constructor's tolerance for extend-carried features reads this (an
# active name with no generated class must not become a BaseFeature
# stray when an extend instance carries it).
def _has_feature(name):
    return name in _FEATURES
