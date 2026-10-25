# ZefoyTiktokBot SDK test feature

require_relative '../utility/struct/voxgig_struct'
require_relative 'base_feature'

class ZefoyTiktokBotTestFeature < ZefoyTiktokBotBaseFeature
  # The `body.<path>` form of an op's response transform: the mock rebuilds
  # whatever nesting the transform unwraps. Multi-segment on purpose: GraphQL
  # ops unwrap body.data.<field>, not just one level.
  ENVELOPE_RES_RE = /\A`body\.(.+)`\z/

  # The key a list's response transform
  # ["`$EACH`", "body", { "`$MERGE`" => "`.<key>`" }] reads each item's record under.
  ITEM_ENVELOPE_RE = /\A`\.([^.`$]+)`\z/

  def self.item_envelope_key(restf)
    return nil unless restf.is_a?(Array) && 3 == restf.length &&
      '`$EACH`' == restf[0] && 'body' == restf[1] && restf[2].is_a?(Hash)
    merge = restf[2]['`$MERGE`']
    m = merge.is_a?(String) ? ITEM_ENVELOPE_RE.match(merge) : nil
    m.nil? ? nil : m[1]
  end

  # The record the mock keeps: the request data without `$body`, which only the
  # wire carries.
  def self.record(reqdata)
    return reqdata unless reqdata.is_a?(Hash)
    reqdata.reject { |k, _v| k == "$body" }
  end

  def initialize
    super
    @version = "0.0.1"
    @name = "test"
    @active = true
    @client = nil
    @options = nil
  end

  def init(ctx, options)
    @client = ctx.client
    @options = options

    entity = VoxgigStruct.getprop(options, "entity")
    entity = {} unless entity.is_a?(Hash)

    @client.mode = "test"

    # Ensure entity ids are correct.
    VoxgigStruct.walk(entity, ->(key, val, _parent, path) {
      val["id"] = key if path.length == 2 && val.is_a?(Hash) && key
      val
    })

    test_self = self

    test_fetcher = ->(fctx, _fullurl, _fetchdef) {
      # Shape the mock payload the way the real API would, so the op's
      # response transform recovers the entity from it. A point carrying
      # transform.res of `body.item` describes an API that answers
      # {"item" => {...}}; handing back the bare entity means the transform
      # unwraps a property that is not there and the caller gets nil. The mock
      # has to agree with the model, or it only ever simulates APIs whose
      # responses happen to be unwrapped. Mirrors the ts mock.
      envelope = ->(data) {
        point = fctx.point
        next data if data.nil? || !point.is_a?(Hash)
        transform = point["transform"]
        next data unless transform.is_a?(Hash)
        restf = transform["res"]
        key = ZefoyTiktokBotTestFeature.item_envelope_key(restf)
        next data.map { |item| { key => item } } if !key.nil? && data.is_a?(Array)
        next data unless restf.is_a?(String)
        m = ENVELOPE_RES_RE.match(restf)
        next data if m.nil?
        m[1].split('.', -1).reverse.reduce(data) { |out, seg| { seg => out } }
      }

      respond = ->(status, data, extra) {
        payload = envelope.call(data)
        out = {
          "status" => status,
          "statusText" => "OK",
          "json" => -> { payload },
          "body" => "not-used",
        }
        extra&.each { |k, v| out[k] = v }
        return out, nil
      }

      op = fctx.op
      entmap = VoxgigStruct.getprop(entity, op.entity)
      entmap = {} unless entmap.is_a?(Hash)

      # For single-entity ops (load, remove) with an empty explicit match, fall
      # back to the id the entity client already knows from a prior create/load
      # (in fctx.match / fctx.data). Mirrors the TS mock where param() resolves
      # the id from that accumulated state.
      resolve_match = lambda do |explicit|
        return explicit if explicit.is_a?(Hash) && !explicit.empty?
        [fctx.match, fctx.data].each do |src|
          next if src.nil?
          v = VoxgigStruct.getprop(src, "id")
          return { "id" => v } if !v.nil? && v != "__UNDEFINED__"
        end
        {}
      end

      if op.name == "load"
        args = test_self.build_args(fctx, op, resolve_match.call(fctx.reqmatch))
        found = VoxgigStruct.select(entmap, args)
        ent = VoxgigStruct.getelem(found, 0)
        return respond.call(404, nil, { "statusText" => "Not found" }) unless ent
        VoxgigStruct.delprop(ent, "$KEY")
        out = VoxgigStruct.clone(ent)
        respond.call(200, out, nil)

      elsif op.name == "list"
        args = test_self.build_args(fctx, op, fctx.reqmatch)
        found = VoxgigStruct.select(entmap, args)
        return respond.call(404, nil, { "statusText" => "Not found" }) unless found
        if found.is_a?(Array)
          found.each { |item| VoxgigStruct.delprop(item, "$KEY") }
        end
        out = VoxgigStruct.clone(found)
        respond.call(200, out, nil)

      elsif op.name == "update" || op.name == "patch"
        # Match the existing entity by id only (or its alias). reqdata also
        # contains the new field values, which would otherwise cause select
        # to filter out the entity we want to update. When reqdata has no id,
        # fall back to the id the entity client carries from a prior
        # create/load (in fctx.match / fctx.data), mirroring the TS mock
        # where param(ctx,'id') resolves from accumulated state.
        update_match = {}
        if fctx.reqdata.is_a?(Hash)
          update_match["id"] = fctx.reqdata["id"] if fctx.reqdata.key?("id")
          if op.alias_map
            alias_id = VoxgigStruct.getprop(op.alias_map, "id")
            if alias_id && fctx.reqdata.key?(alias_id)
              update_match[alias_id] = fctx.reqdata[alias_id]
            end
          end
        end
        update_match = resolve_match.call({}) if update_match.empty?
        args = test_self.build_args(fctx, op, update_match)
        found = VoxgigStruct.select(entmap, args)
        ent = VoxgigStruct.getelem(found, 0)
        # update miss: 404, never another record
        return respond.call(404, nil, { "statusText" => "Not found" }) unless ent
        if ent.is_a?(Hash) && fctx.reqdata.is_a?(Hash)
          VoxgigStruct.merge([ent, ZefoyTiktokBotTestFeature.record(fctx.reqdata)])
        end
        VoxgigStruct.delprop(ent, "$KEY")
        out = VoxgigStruct.clone(ent)
        respond.call(200, out, nil)

      elsif op.name == "remove"
        args = test_self.build_args(fctx, op, resolve_match.call(fctx.reqmatch))
        found = VoxgigStruct.select(entmap, args)
        ent = VoxgigStruct.getelem(found, 0)
        # Remove only the first matched entity. If nothing matches,
        # succeed as a no-op rather than erroring.
        if ent.is_a?(Hash)
          id = VoxgigStruct.getprop(ent, "id")
          VoxgigStruct.delprop(entmap, id)
        end
        respond.call(200, nil, nil)

      elsif op.name == "create"
        test_self.build_args(fctx, op, fctx.reqdata)
        id = fctx.utility.param.call(fctx, "id")
        id ||= "%04x%04x%04x%04x" % [rand(0x10000), rand(0x10000), rand(0x10000), rand(0x10000)]

        ent = VoxgigStruct.clone(ZefoyTiktokBotTestFeature.record(fctx.reqdata))
        if ent.is_a?(Hash)
          ent["id"] = id
          entmap[id.to_s] = ent if id.is_a?(String)
          VoxgigStruct.delprop(ent, "$KEY")
          out = VoxgigStruct.clone(ent)
          return respond.call(200, out, nil)
        end
        respond.call(200, ent, nil)

      else
        respond.call(404, nil, { "statusText" => "Unknown operation" })
      end
    }

    # Optional network behaviour simulation over the mock transport. Enable
    # per test via `SDK.test({ "net" => { "latency" => ..., ... } })`. When
    # "net" is absent the mock behaves exactly as before (no wrapping), so
    # existing generated tests are unaffected.
    net = VoxgigStruct.getprop(options, "net")
    net = nil unless net.is_a?(Hash)
    ctx.utility.fetcher = net.nil? ? test_fetcher : make_netsim(net, test_fetcher)
  end

  # Wrap a transport with simulated network conditions: latency (fixed or
  # {min,max}), a budget of first-N failures ("failTimes" -> "failStatus"),
  # first-N connection errors ("errorTimes"), or a hard "offline" outage.
  # Counter-driven, so simulations are deterministic across a test.
  def make_netsim(net, inner)
    @netcalls = 0

    pick_latency = -> {
      l = net["latency"]
      next 0 if l.nil?
      next (l < 0 ? 0 : l) if l.is_a?(Numeric)
      min = (l["min"] || 0).to_i
      max = l["max"].nil? ? min : l["max"].to_i
      max <= min ? min : min + ((max - min) >> 1)
    }

    do_sleep = ->(ms) {
      next if ms.nil? || ms <= 0
      if net["sleep"].is_a?(Proc)
        net["sleep"].call(ms)
      else
        sleep(ms / 1000.0)
      end
    }

    ->(fctx, fullurl, fetchdef) {
      @netcalls += 1
      call = @netcalls

      if net["offline"] == true
        do_sleep.call(pick_latency.call)
        return nil, fctx.make_error("netsim_offline",
          "Simulated network offline (URL was: \"#{fullurl}\")")
      end

      if call <= (net["errorTimes"] || 0).to_i
        do_sleep.call(pick_latency.call)
        return nil, fctx.make_error("netsim_conn",
          "Simulated connection error (call #{call})")
      end

      if call <= (net["failTimes"] || 0).to_i
        do_sleep.call(pick_latency.call)
        status = net["failStatus"].nil? ? 503 : net["failStatus"]
        return {
          "status" => status,
          "statusText" => "Simulated Failure",
          "body" => "not-used",
          "json" => -> { nil },
          "headers" => {},
        }, nil
      end

      do_sleep.call(pick_latency.call)
      inner.call(fctx, fullurl, fetchdef)
    }
  end

  # The entity's own endpoint: a terminal `{param}` marks a record route,
  # and among equals the shallower path wins (the same rule as make_point).
  def pick_point(points)
    return nil unless points.is_a?(Array) && !points.empty?
    terminal = ->(p) {
      parts = VoxgigStruct.getprop(p, "parts")
      parts.is_a?(Array) && !parts.empty? && parts[-1].is_a?(String) && parts[-1].start_with?("{")
    }
    depth = ->(p) {
      parts = VoxgigStruct.getprop(p, "parts")
      parts.is_a?(Array) ? parts.length : 0
    }
    point = points[0]
    points[1..].each do |cand|
      if terminal.call(cand) != terminal.call(point)
        point = cand if terminal.call(cand)
      elsif depth.call(cand) < depth.call(point)
        point = cand
      end
    end
    point
  end

  def build_args(ctx, op, args)
    opname = op.name
    points = VoxgigStruct.getpath(ctx.config, "entity.#{ctx.entity.get_name}.op.#{opname}.points")
    point = pick_point(points)

    # Path AND query: a path-only read misses a query-addressed record
    # (e.g. GET /result?trace_id=), which has no path param at all.
    params_path = VoxgigStruct.getpath(point, "args.params")
    reqd_params = VoxgigStruct.select(params_path, { "reqd" => true })
    query_path = VoxgigStruct.getpath(point, "args.query")
    reqd_query = VoxgigStruct.select(query_path, { "reqd" => true })
    reqd = (VoxgigStruct.transform(reqd_params, ["`$EACH`", "", "`$KEY.name`"]) || []) +
      (VoxgigStruct.transform(reqd_query, ["`$EACH`", "", "`$KEY.name`"]) || [])

    qand = []
    q = { "`$AND`" => qand }

    if args
      keys = VoxgigStruct.keysof(args)
      if keys
        keys.each do |key|
          is_id = (key == "id")
          selected = VoxgigStruct.select(reqd, key)
          is_reqd = !VoxgigStruct.isempty(selected)

          if is_id || is_reqd
            v = ctx.utility.param.call(ctx, key)
            ka = op.alias_map ? VoxgigStruct.getprop(op.alias_map, key) : nil

            qor = [{ key => v }]
            qor << { ka => v } if ka.is_a?(String)

            qand << { "`$OR`" => qor }
          end
        end
      end
    end

    q["`$AND`"] = qand
    ctx.ctrl.explain["test"] = { "query" => q } if ctx.ctrl.explain

    q
  end
end
