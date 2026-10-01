# ZefoyTiktokBot SDK utility: make_options
require_relative 'struct/voxgig_struct'
require_relative '../schema'
require_relative 'clean'
module ZefoyTiktokBotUtilities
  MakeOptions = ->(ctx) {
    options = ctx.options || {}
    options = {} unless options.is_a?(Hash)

    # Merge custom utility overrides.
    #
    # A key naming a real utility member REPLACES it; anything else is
    # attached as a custom extra. This mirrors ts, where the utility is an
    # open object and one setprop does both.
    #
    # Without the replace half this was a no-op: every entry went to
    # `utility.custom`, which nothing reads, so a caller passing
    # `"utility" => {"fetcher" => my_transport}` - the documented way to
    # script the transport, and the seam the shared feature corpus runs on -
    # was silently ignored while ts and js honoured it.
    #
    # Option keys are camelCase, as ts spells them; members here are
    # snake_case. Converting rather than listing keeps the mapping to one
    # rule, so a utility added later is overridable without touching this.
    custom_utils = VoxgigStruct.getprop(options, "utility")
    if custom_utils.is_a?(Hash) && ctx.utility
      utility = ctx.utility
      custom_utils.each do |k, v|
        # Public utility names are camelCase and carry no underscore, so an
        # underscore means the caller named something of their own - possibly
        # the INTERNAL spelling of a real member. `make_error` must stay an
        # extension in `custom`; replacing the pipeline function with it (ts,
        # js and go all keep it) would break the error path on the next
        # request, silently.
        public_name = !k.to_s.include?("_")
        member = k.to_s.gsub(/([A-Z])/) { "_#{$1.downcase}" }
        setter = "#{member}="
        if public_name && member != "custom" && utility.respond_to?(setter)
          utility.public_send(setter, v)
        else
          utility.custom[k] = v
        end
      end
    end

    # `auth: nil` is the documented way to disable auth outright, and
    # prepare_auth honours it before it ever reads the apikey. It cannot
    # survive validate: depending on the struct port a stored null is either
    # REPLACED by the optspec default - transmitting the credential the
    # caller withheld - or REJECTED outright. Withhold the key for validate,
    # then put the nil back. Same fix as ts/js/go make_options.
    #
    # Suppliedness cannot be recovered after validate, hence here, and it
    # must tell an ABSENT auth from a present nil: only the latter is a
    # suppression.
    authsuppressed = options.is_a?(Hash) && options.key?('auth') && options['auth'].nil?

    opts = VoxgigStruct.clone(options)
    opts = {} unless opts.is_a?(Hash)

    opts.delete('auth') if authsuppressed

    config = ctx.config || {}
    cfgopts = config["options"].is_a?(Hash) ? config["options"] : {}

    # The secret registry exists BEFORE validation, fed from the raw input, so
    # the constructor's own rejection of a mistyped credential is clean too.
    cfgclean = cfgopts["clean"].is_a?(Hash) ? VoxgigStruct.clone(cfgopts["clean"]) : nil
    cleancfg = CleanSupport.make_config(VoxgigStruct.merge(
      [{}, ZefoyTiktokBotSchema::OPTSPEC["clean"], cfgclean, opts["clean"]].select { |c| c.is_a?(Hash) }))
    cleanctx = { "options" => { "__derived__" => { "clean" => cleancfg } } }
    CleanSupport.add_options(cleanctx, opts.reject { |k, _| k == "clean" })
    [cfgopts, opts].each do |block|
      CleanSupport.splitvalues(VoxgigStruct.getpath(block, "clean.values")).each do |raw|
        CleanSupport.add(cleanctx, raw)
      end
    end

    # Feature add-order. options["feature"] may be given as an ordered ARRAY of
    # { "name" => ..., "active" => ..., ... } entries (the array position IS the
    # order in which features are added), or as a { "name" => {opts} } map.
    # Normalize an array to a map (so merge/validate/init are unchanged) and
    # remember the explicit order; a map defaults to test-first so the `test`
    # mock transport is installed as the base of the transport wrapper chain.
    featureorder = []
    if opts["feature"].is_a?(Array)
      fmap = {}
      opts["feature"].each do |entry|
        next unless entry.is_a?(Hash)
        name = entry["name"]
        next if name.nil?
        fopts = entry.reject { |k, _| k == "name" }
        fmap[name] = fopts
        featureorder << name
      end
      opts["feature"] = fmap
    end

    # THE OPTION SPEC IS GENERATED, NOT WRITTEN HERE.
    #
    # `ZefoyTiktokBotSchema::OPTSPEC` is built from the model:
    # `main.kit.optspec` for the standard options, plus one entry per
    # feature this target carries, taken from that feature's own
    # `config.options` / `config.optspec`. Editing this file to add an
    # option would put it back where it was — one of twenty
    # hand-maintained copies of a schema nothing cross-checked — so add
    # it to the model instead and every ported target validates it.
    #
    # NOT MUTATED. It is a frozen module constant shared by every client
    # this process constructs; anything defaulted below is applied to the
    # RESULT, never to the spec.
    optspec = ZefoyTiktokBotSchema::OPTSPEC

    sys_fetch = VoxgigStruct.getpath(opts, "system.fetch")

    # Clone the config side before merging: `config` is a process-wide
    # singleton (see Config.shared_config), and merge would otherwise use its
    # nested hashes as merge TARGETS — one instance's options (server,
    # headers, ...) would contaminate every instance constructed after it.
    merged = VoxgigStruct.merge([{}, VoxgigStruct.clone(cfgopts), opts])
    begin
      validated = VoxgigStruct.validate(merged, optspec)
    rescue StandardError => e
      # Not a cause: the raw error would print beneath the cleaned one.
      raise CleanSupport.clean(cleanctx, e), cause: nil
    end
    opts = validated.is_a?(Hash) ? validated : {}

    # Restore the suppression the optspec default would otherwise erase.
    opts['auth'] = nil if authsuppressed

    # Resolve a templated base URL (e.g. https://{tenant_id}.hanko.io).
    # Every placeholder must resolve to a non-empty value: from
    # options["server"] (user), else the config default. A placeholder that
    # resolves to "" is a construction ERROR in live mode — the URL cannot
    # work — but in test mode substitutes the deterministic value
    # "test-<name>" so offline tests need no configuration.
    base = opts["base"]
    if base.is_a?(String) && base.include?("{")
      testmode = VoxgigStruct.getpath(opts, "test.active") == true ||
        VoxgigStruct.getpath(opts, "feature.test.active") == true
      server = opts["server"].is_a?(Hash) ? opts["server"] : {}
      sdkname = VoxgigStruct.getpath(config, "main.name")
      sdkname = "SDK" unless sdkname.is_a?(String) && !sdkname.empty?
      opts["base"] = base.gsub(/\{([A-Za-z0-9_]+)\}/) do
        name = Regexp.last_match(1)
        val = server[name]
        val = "" unless val.is_a?(String)
        if val.empty?
          if testmode
            "test-#{name}"
          else
            raise ArgumentError,
              "#{sdkname}: the server variable '#{name}' is required: " \
              "the API base URL is '#{base}' — pass " \
              "{ \"server\" => { \"#{name}\" => \"...\" } } in the SDK options"
          end
        else
          val
        end
      end
    end

    if sys_fetch
      opts["system"] = {} unless opts["system"].is_a?(Hash)
      opts["system"]["fetch"] = sys_fetch
    end

    # Resolve the feature add-order: an explicit array order (above) wins;
    # otherwise order the map test-first, then the remaining names sorted, so
    # the outcome is deterministic and `test` is always the base transport.
    if featureorder.empty?
      fmap = opts["feature"]
      names = fmap.is_a?(Hash) ? fmap.keys.select { |k| k.is_a?(String) }.sort : []
      if names.include?("test")
        featureorder = ["test"] + names.reject { |n| n == "test" }
      else
        featureorder = names
      end
      # Station special case, mirroring test's: its transport wrap must
      # sit immediately outside the base transport (inside retry/cache/
      # netsim), so map-form activation hoists it to just after test -
      # or first, when no test entry exists. Without this the sorted
      # default would init station last and wrap OUTSIDE the recording
      # features, turning its wire-truth events into fiction.
      si = featureorder.index("station")
      unless si.nil?
        featureorder.delete_at(si)
        ti = featureorder.index("test")
        featureorder.insert(ti.nil? ? 0 : ti + 1, "station")
      end
    end

    # Again over the merged result: the config's own defaults can carry one.
    CleanSupport.add_options(cleanctx, opts.reject { |k, _| k == "clean" })

    opts["__derived__"] = {
      "clean" => cleancfg,
      "featureorder" => featureorder,
    }

    opts
  }
end
