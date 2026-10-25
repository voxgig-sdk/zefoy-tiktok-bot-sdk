# ZefoyTiktokBot SDK utility: make_options

from __future__ import annotations
from zefoytiktokbot_sdk.utility.voxgig_struct import voxgig_struct as vs
from zefoytiktokbot_sdk.schema import OPTSPEC
from zefoytiktokbot_sdk.utility.clean import (
    clean_util, clean_add_util, clean_add_sensitive, make_clean_config, split_values)


# A context carrying only the derived clean block, for the registry that
# exists before the real options do.
class _CleanCtx:
    def __init__(self, cleancfg):
        self.options = {"__derived__": {"clean": cleancfg}}



def _util_member(key):
    """Public camelCase option key -> snake_case utility member name.

    Returns None for a key that is NOT a public name. Public utility names are
    camelCase and contain no underscore, so an underscore means the caller
    named something of their own - possibly the INTERNAL spelling of a real
    member. `make_error` must stay an extension in `custom`; replacing the
    pipeline function with it (ts, js and go all keep it) would break the
    error path on the next request, silently.
    """
    if "_" in key:
        return None
    out = []
    for ch in key:
        if ch.isupper():
            out.append("_")
            out.append(ch.lower())
        else:
            out.append(ch)
    return "".join(out)


def make_options_util(ctx):
    options = ctx.options or {}

    # Merge custom utility overrides.
    #
    # A key naming a real utility member REPLACES it; anything else is
    # attached as a custom extra. This mirrors ts, where the utility is an
    # open object and one setprop does both.
    #
    # Without the replace half this was a no-op: every entry went to
    # `utility.custom`, which nothing reads, so a caller passing
    # `utility={"fetcher": my_transport}` - the documented way to script the
    # transport, and the seam the shared feature corpus runs on - was
    # silently ignored while ts and js honoured it.
    #
    # Option keys are camelCase, as ts spells them; members here are
    # snake_case. Converting rather than listing keeps the mapping to one
    # rule, so a utility added later is overridable without touching this.
    custom_utils = vs.getprop(options, "utility")
    if isinstance(custom_utils, dict):
        utility = ctx.utility
        if utility is not None:
            for key, val in custom_utils.items():
                member = _util_member(key)
                if member is not None and member != "custom" and hasattr(utility, member):
                    setattr(utility, member, val)
                else:
                    utility.custom[key] = val

    # Feature INSTANCES supplied at construction (the station adopt path)
    # are consumed by the constructor's feature-add loop straight from the
    # RAW construction options - extend is consumed exactly once, at
    # construction. They are stripped here so they never enter the cloned
    # option map: vs.clone flattens arbitrary objects, and options_map()
    # re-clones self.options on every request.
    if isinstance(options, dict) and options.get("extend") is not None:
        options = {k: v for k, v in options.items() if k != "extend"}

    # `auth: None` is the documented way to disable auth outright, and
    # prepare_auth honours it before it ever reads the apikey. It cannot
    # survive validate: depending on the struct port a stored null is either
    # REPLACED by the optspec default — transmitting the credential the
    # caller withheld — or REJECTED outright. Withhold the key for validate,
    # then put the null back. Same fix as ts/js/go make_options.
    #
    # Suppliedness cannot be recovered after validate, hence here, and it
    # must tell an ABSENT auth from a present None: only the latter is a
    # suppression.
    authsuppressed = (
        isinstance(options, dict) and "auth" in options and options["auth"] is None)

    opts = vs.clone(options)
    if not isinstance(opts, dict):
        opts = {}

    config = ctx.config or {}
    cfgopts = {}
    co = config.get("options") if isinstance(config, dict) else None
    if isinstance(co, dict):
        cfgopts = co

    # The secret registry exists BEFORE validation, fed from the raw input,
    # so the constructor's own rejection of a mistyped credential is clean
    # too.
    cfgclean = cfgopts.get("clean") if isinstance(cfgopts.get("clean"), dict) else {}
    rawclean = opts.get("clean") if isinstance(opts.get("clean"), dict) else {}
    cleancfg = make_clean_config(vs.merge([
        {}, vs.clone(OPTSPEC.get("clean")), vs.clone(cfgclean), rawclean]))
    cleanctx = _CleanCtx(cleancfg)
    _clean_add_options(cleanctx, {k: v for k, v in opts.items() if k != "clean"})
    for raw in split_values(cfgclean.get("values")) + split_values(rawclean.get("values")):
        clean_add_util(cleanctx, raw)

    if authsuppressed:
        opts.pop("auth", None)

    # Feature add-order. options["feature"] may be given as an ordered LIST of
    # {name, active, ...opts} entries (the list position IS the order in which
    # features are added), or as a {name: {opts}} map. Normalize a list to a
    # map (so merge/validate/init are unchanged) and remember the explicit
    # order; a map defaults to test-first so the `test` mock transport is
    # installed as the base of the transport wrapper chain.
    featureorder = []
    if isinstance(opts.get("feature"), list):
        fmap = {}
        for entry in opts["feature"]:
            if not isinstance(entry, dict):
                continue
            name = entry.get("name")
            if name is None:
                continue
            fopts = {k: v for k, v in entry.items() if k != "name"}
            fmap[name] = fopts
            featureorder.append(name)
        opts["feature"] = fmap

    # THE OPTION SPEC IS GENERATED, NOT WRITTEN HERE.
    #
    # `schema.OPTSPEC` is built from the model: `main.kit.optspec` for the
    # standard options, plus one entry per feature this target carries, taken
    # from that feature's own `config.options` / `config.optspec`. Editing
    # this file to add an option would put it back where it was — one of
    # twenty hand-maintained copies of a schema nothing cross-checked — so
    # add it to the model instead and every ported target validates it.
    #
    # NOT MUTATED. It is a module-level dict shared by every client this
    # process constructs; anything this function defaults is applied to the
    # RESULT, never to the spec.
    optspec = OPTSPEC

    # Preserve system.fetch before merge/validate.
    sys_fetch = vs.getpath(opts, "system.fetch")

    # Clone the config side before merging: `config` is a process-wide
    # singleton (see config.shared_config), and merge would otherwise use its
    # nested dicts as merge TARGETS — one instance's options (server, headers,
    # ...) would contaminate every instance constructed after it.
    merged = vs.merge([{}, vs.clone(cfgopts), opts])
    try:
        validated = vs.validate(merged, optspec)
    except Exception as err:
        # The message quotes the offending value.
        clean_util(cleanctx, err)
        raise
    if not isinstance(validated, dict):
        validated = {}
    opts = validated

    # Restore the suppression the optspec default would otherwise erase.
    if authsuppressed:
        opts["auth"] = None

    # Resolve a templated base URL (e.g. https://{tenant_id}.hanko.io).
    # Every placeholder must resolve to a non-empty value: from
    # options["server"] (user), else the config default. A placeholder that
    # resolves to "" is a construction ERROR in live mode — the URL cannot
    # work — but in test mode substitutes the deterministic value
    # "test-<name>" so offline tests need no configuration.
    base = opts.get("base")
    if isinstance(base, str) and "{" in base:
        import re as _re
        testmode = (
            vs.getpath(opts, "test.active") is True
            or vs.getpath(opts, "feature.test.active") is True
        )
        server = opts.get("server") if isinstance(opts.get("server"), dict) else {}
        sdkname = "SDK"
        if isinstance(config, dict):
            mn = vs.getpath(config, "main.name")
            if isinstance(mn, str) and mn != "":
                sdkname = mn

        def _sub(m):
            name = m.group(1)
            val = server.get(name)
            val = val if isinstance(val, str) else ""
            if val == "":
                if testmode:
                    return "test-" + name
                raise ValueError(
                    sdkname + ": the server variable '" + name + "' is required: "
                    "the API base URL is '" + base + "' — pass "
                    '{"server": {"' + name + '": "..."}} in the SDK options')
            return val

        opts["base"] = _re.sub(r"\{([A-Za-z0-9_]+)\}", _sub, base)

    # Restore system.fetch.
    if sys_fetch is not None:
        if isinstance(opts.get("system"), dict):
            opts["system"]["fetch"] = sys_fetch
        else:
            opts["system"] = {"fetch": sys_fetch}

    # Resolve the feature add-order: an explicit list order (above) wins;
    # otherwise order the map test-first, then the remaining names sorted, so
    # the outcome is deterministic and `test` is always the base transport.
    if len(featureorder) == 0:
        fmap = opts.get("feature")
        names = sorted(fmap.keys()) if isinstance(fmap, dict) else []
        if "test" in names:
            featureorder = ["test"] + [n for n in names if n != "test"]
        else:
            featureorder = names
        # Station special case, mirroring test's: its transport wrap must
        # sit immediately outside the base transport (inside retry/cache/
        # netsim), so map-form activation hoists it to just after test -
        # or first, when no test entry exists. Without this the sorted
        # default would init station last and wrap OUTSIDE the recording
        # features, turning its wire-truth events into fiction.
        if "station" in featureorder:
            featureorder = [n for n in featureorder if n != "station"]
            at = featureorder.index("test") + 1 if "test" in featureorder else 0
            featureorder.insert(at, "station")

    # The clean block stays MUTABLE: features register what they resolve
    # after construction.
    opts["__derived__"] = {
        "clean": cleancfg,
        "featureorder": featureorder,
    }

    # Again over the merged result: the config's own defaults can carry one.
    _clean_add_options(cleanctx, {
        k: v for k, v in opts.items() if k not in ("clean", "__derived__")})

    return opts


# A feature's name is not a field name: only the sensitive names inside its
# settings count, so `secrets` does not make every setting a secret. Entity
# blocks (per-entity settings, seeded records) hold no credential, and nor do
# rbac's rules, keyed by entity and operation names.
def _clean_add_options(cleanctx, opts):
    top = {k: v for k, v in opts.items() if k not in ("feature", "entity")}
    if "test" in top:
        top["test"] = _plain(top["test"], None)
    clean_add_sensitive(cleanctx, top)
    feature = opts.get("feature")
    if isinstance(feature, dict):
        blocks = list(feature.items())
    elif isinstance(feature, list):
        blocks = [(b.get("name") if isinstance(b, dict) else None, b) for b in feature]
    else:
        blocks = [(None, feature)]
    for name, fopts in blocks:
        clean_add_sensitive(cleanctx, _plain(fopts, name))


def _plain(block, name):
    if isinstance(block, dict):
        omit = ("entity", "rules") if "rbac" == name else ("entity",)
        return {k: v for k, v in block.items() if k not in omit}
    return block
