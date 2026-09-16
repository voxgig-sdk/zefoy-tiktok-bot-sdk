# ZefoyTiktokBot SDK feature factory

require_relative 'feature/base_feature'
require_relative 'feature/ratelimit_feature'
require_relative 'feature/retry_feature'
require_relative 'feature/test_feature'
require_relative 'feature/timeout_feature'


module ZefoyTiktokBotFeatures
  def self.make_feature(name)
    case name
    when "base"
      ZefoyTiktokBotBaseFeature.new
    when "ratelimit"
      ZefoyTiktokBotRatelimitFeature.new
    when "retry"
      ZefoyTiktokBotRetryFeature.new
    when "test"
      ZefoyTiktokBotTestFeature.new
    when "timeout"
      ZefoyTiktokBotTimeoutFeature.new
    else
      ZefoyTiktokBotBaseFeature.new
    end
  end
end
