# ZefoyTiktokBot SDK utility: prepare_body
require_relative 'media'
module ZefoyTiktokBotUtilities
  PrepareBody = ->(ctx) {
    return nil unless ctx.op.input == "data"
    return ZefoyTiktokBotUtilities.raw_body(ctx.reqdata) if ZefoyTiktokBotUtilities.raw_request?(ctx.point)
    ctx.utility.transform_request.call(ctx)
  }
end
