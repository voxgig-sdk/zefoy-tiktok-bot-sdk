package feature

import (
	"fmt"
	"math/rand"
	"regexp"
	"strings"

	vs "github.com/voxgig-sdk/zefoy-tiktok-bot-sdk/go/utility/struct"

	"github.com/voxgig-sdk/zefoy-tiktok-bot-sdk/go/core"
)

// The `body.<key>` form of an op's response transform: the mock wraps its
// payload in <key> so the transform can unwrap it again.
var envelopeResRe = regexp.MustCompile("^`body\\.(.+)`$")

type TestFeature struct {
	BaseFeature
	client   *core.ZefoyTiktokBotSDK
	options  map[string]any
	netcalls int
}

func NewTestFeature() *TestFeature {
	return &TestFeature{
		BaseFeature: BaseFeature{
			Version: "0.0.1",
			Name:    "test",
			Active:  true,
		},
	}
}

func (f *TestFeature) Init(ctx *core.Context, options map[string]any) {
	f.client = ctx.Client
	f.options = options

	entity := core.ToMapAny(vs.GetProp(options, "entity"))

	f.client.Mode = "test"

	// Ensure entity ids are correct.
	vs.Walk(entity, func(key *string, val any, parent any, path []string) any {
		if len(path) == 2 {
			if m, ok := val.(map[string]any); ok {
				if key != nil {
					m["id"] = *key
				}
			}
		}
		return val
	})

	self := f

	testFetcher := func(ctx *core.Context, _fullurl string, _fetchdef map[string]any) (any, error) {
		// Shape the mock payload the way the real API would, so the op's
		// response transform recovers the entity from it. A point carrying
		// `transform.res: ` + "`body.item`" + ` describes an API that answers
		// {"item": {...}}; handing back the bare entity means the transform
		// unwraps a property that is not there and the caller gets nil. The
		// mock has to agree with the model, or it only ever simulates APIs
		// whose responses happen to be unwrapped. Mirrors the ts mock.
		envelope := func(data any) any {
			if data == nil || ctx.Point == nil {
				return data
			}
			tm, ok := ctx.Point["transform"].(map[string]any)
			if !ok {
				return data
			}
			restf, ok := tm["res"].(string)
			if !ok {
				return data
			}
			m := envelopeResRe.FindStringSubmatch(restf)
			if m == nil {
				return data
			}
			// Multi-segment on purpose: GraphQL ops unwrap body.data.<field>
			// (and body.data.<field>.<entity> for mutations), not just one level.
			segs := strings.Split(m[1], ".")
			out := data
			for i := len(segs) - 1; 0 <= i; i-- {
				out = map[string]any{segs[i]: out}
			}
			return out
		}

		respond := func(status int, data any, extra map[string]any) map[string]any {
			payload := envelope(data)
			out := map[string]any{
				"status":     status,
				"statusText": "OK",
				"json":       (func() any)(func() any { return payload }),
				"body":       "not-used",
			}
			if extra != nil {
				for k, v := range extra {
					out[k] = v
				}
			}
			return out
		}

		op := ctx.Op
		entmap := core.ToMapAny(vs.GetProp(entity, op.Entity))
		if entmap == nil {
			entmap = map[string]any{}
		}

		// For single-entity ops (load, remove) with an empty explicit match,
		// fall back to the id the entity client already knows from a prior
		// create/load (in ctx.Match / ctx.Data). Mirrors the TS mock where
		// param() resolves the id from that accumulated state.
		resolveMatch := func(explicit map[string]any) map[string]any {
			if len(explicit) > 0 {
				return explicit
			}
			for _, src := range []any{ctx.Match, ctx.Data} {
				if src == nil {
					continue
				}
				v := vs.GetProp(src, "id")
				if v != nil && v != "__UNDEFINED__" {
					return map[string]any{"id": v}
				}
			}
			return map[string]any{}
		}

		if op.Name == "load" {
			args := self.buildArgs(ctx, op, resolveMatch(ctx.Reqmatch))
			found := vs.Select(entmap, args)
			ent := vs.GetElem(found, 0)
			if ent == nil {
				return respond(404, nil, map[string]any{"statusText": "Not found"}), nil
			}
			vs.DelProp(ent, "$KEY")
			out := vs.Clone(ent)
			return respond(200, out, nil), nil
		} else if op.Name == "list" {
			args := self.buildArgs(ctx, op, ctx.Reqmatch)
			found := vs.Select(entmap, args)
			if found == nil {
				return respond(404, nil, map[string]any{"statusText": "Not found"}), nil
			}
			for _, item := range found {
				vs.DelProp(item, "$KEY")
			}
			out := vs.Clone(found)
			return respond(200, out, nil), nil
		} else if op.Name == "update" {
			// Match the existing entity by id only (or its alias). Reqdata
			// also contains the new field values, which would otherwise
			// cause Select to filter out the entity we want to update.
			// When reqdata has no id, fall back to the id the entity
			// client carries from a prior create/load (in ctx.Match /
			// ctx.Data), mirroring the TS mock where param(ctx,'id')
			// resolves from accumulated state.
			updateMatch := map[string]any{}
			if ctx.Reqdata != nil {
				if v, has := ctx.Reqdata["id"]; has {
					updateMatch["id"] = v
				}
				if op.Alias != nil {
					if aliasIdRaw := vs.GetProp(op.Alias, "id"); aliasIdRaw != nil {
						if aliasId, ok := aliasIdRaw.(string); ok {
							if v, has := ctx.Reqdata[aliasId]; has {
								updateMatch[aliasId] = v
							}
						}
					}
				}
			}
			if len(updateMatch) == 0 {
				updateMatch = resolveMatch(map[string]any{})
			}
			args := self.buildArgs(ctx, op, updateMatch)
			found := vs.Select(entmap, args)
			ent := vs.GetElem(found, 0)
			if ent == nil && entmap != nil {
				for _, e := range entmap {
					if _, ok := e.(map[string]any); ok {
						ent = e
						break
					}
				}
			}
			if ent == nil {
				return respond(404, nil, map[string]any{"statusText": "Not found"}), nil
			}
			if entm, ok := ent.(map[string]any); ok {
				reqdata := ctx.Reqdata
				if reqdata != nil {
					for k, v := range reqdata {
						entm[k] = v
					}
				}
			}
			vs.DelProp(ent, "$KEY")
			out := vs.Clone(ent)
			return respond(200, out, nil), nil
		} else if op.Name == "remove" {
			args := self.buildArgs(ctx, op, resolveMatch(ctx.Reqmatch))
			found := vs.Select(entmap, args)
			ent := vs.GetElem(found, 0)
			// Remove only the first matched entity. If nothing matches,
			// succeed as a no-op rather than erroring.
			if entm, ok := ent.(map[string]any); ok {
				id := vs.GetProp(entm, "id")
				vs.DelProp(entmap, id)
			}
			return respond(200, nil, nil), nil
		} else if op.Name == "create" {
			_ = self.buildArgs(ctx, op, ctx.Reqdata)
			id := ctx.Utility.Param(ctx, "id")
			if id == nil {
				id = fmt.Sprintf("%04x%04x%04x%04x",
					rand.Intn(0x10000), rand.Intn(0x10000),
					rand.Intn(0x10000), rand.Intn(0x10000))
			}

			ent := vs.Clone(ctx.Reqdata)
			if entm, ok := ent.(map[string]any); ok {
				entm["id"] = id
				if idStr, ok := id.(string); ok {
					entmap[idStr] = entm
				}
				vs.DelProp(entm, "$KEY")
				out := vs.Clone(entm)
				return respond(200, out, nil), nil
			}
			return respond(200, ent, nil), nil
		}

		return respond(404, nil, map[string]any{"statusText": "Unknown operation"}), nil
	}

	// Optional network behaviour simulation over the mock transport. Enable
	// per test via `TestSDK(map[string]any{"net": ...}, nil)`. When `net` is
	// absent the mock behaves exactly as before (no wrapping), so existing
	// generated tests are unaffected.
	net := core.ToMapAny(vs.GetProp(options, "net"))
	if net == nil {
		ctx.Utility.Fetcher = testFetcher
	} else {
		ctx.Utility.Fetcher = f.makeNetsim(net, testFetcher)
	}
}

// makeNetsim wraps a transport with simulated network conditions: latency
// (fixed or {min,max}), a budget of first-N failures (`failTimes` ->
// `failStatus`), first-N connection errors (`errorTimes`), or a hard
// `offline` outage. Counter-driven, so simulations are deterministic
// across a test.
func (f *TestFeature) makeNetsim(net map[string]any, inner core.FetcherFunc) core.FetcherFunc {
	f.netcalls = 0

	pickLatency := func() int {
		l, has := net["latency"]
		if !has || l == nil {
			return 0
		}
		if lm, ok := l.(map[string]any); ok {
			min := foptInt(lm, "min", 0)
			max := foptInt(lm, "max", min)
			if max <= min {
				return min
			}
			return min + ((max - min) >> 1)
		}
		fixed := foptInt(net, "latency", 0)
		if fixed < 0 {
			return 0
		}
		return fixed
	}

	sleep := func(ms int) {
		if ms <= 0 {
			return
		}
		foptSleep(net)(ms)
	}

	return func(ctx *core.Context, url string, fetchdef map[string]any) (any, error) {
		f.netcalls++
		call := f.netcalls

		if netOffline, ok := net["offline"].(bool); ok && netOffline {
			sleep(pickLatency())
			return nil, ctx.MakeError("netsim_offline",
				"Simulated network offline (URL was: \""+url+"\")")
		}
		if call <= foptInt(net, "errorTimes", 0) {
			sleep(pickLatency())
			return nil, ctx.MakeError("netsim_conn",
				fmt.Sprintf("Simulated connection error (call %d)", call))
		}
		if call <= foptInt(net, "failTimes", 0) {
			sleep(pickLatency())
			status := foptInt(net, "failStatus", 503)
			return map[string]any{
				"status":     status,
				"statusText": "Simulated Failure",
				"body":       "not-used",
				"json":       (func() any)(func() any { return nil }),
				"headers":    map[string]any{},
			}, nil
		}
		sleep(pickLatency())
		return inner(ctx, url, fetchdef)
	}
}

func (f *TestFeature) buildArgs(ctx *core.Context, op *core.Operation, args map[string]any) any {
	opname := op.Name

	// Pick the entity's own endpoint from config, not a cross-reference from
	// another resource that also returns it — the same rule makePoint falls
	// back to, so the seed-data query is built from the endpoint the request
	// will actually be sent to: a terminal `{id}` marks a record route, and
	// failing that the shallower path wins.
	points := vs.GetPath(ctx.Config, []any{"entity", ctx.Entity.GetName(), "op", opname, "points"})
	point := vs.GetElem(points, 0)
	if plist, ok := points.([]any); ok {
		partsLen := func(p any) int {
			if parts, ok := vs.GetProp(p, "parts").([]any); ok {
				return len(parts)
			}
			return 0
		}
		terminalParam := func(p any) bool {
			parts, ok := vs.GetProp(p, "parts").([]any)
			if !ok || 0 == len(parts) {
				return false
			}
			last, _ := parts[len(parts)-1].(string)
			return strings.HasPrefix(last, "{")
		}
		for _, cand := range plist {
			candTerm := terminalParam(cand)
			bestTerm := terminalParam(point)
			if candTerm != bestTerm {
				if candTerm {
					point = cand
				}
			} else if partsLen(cand) < partsLen(point) {
				point = cand
			}
		}
	}

	// Path AND query: a path-only read misses a query-addressed record
	// (e.g. GET /result?trace_id=), which has no path param at all.
	paramsPath := vs.GetPath(point, []any{"args", "params"})
	reqdParams := vs.Select(paramsPath, map[string]any{"reqd": true})
	// The error return Transform gained in struct go 0.1.3 is discarded
	// DELIBERATELY here, unlike in transform_request/response: these two
	// transform a spec the SDK itself built from the point definition, not
	// user data, so an error means a generator bug rather than something a
	// caller can act on — and buildArgs has no error seam to route it
	// through. An empty result is the conservative outcome: no required
	// fields, which is what an absent spec already produces.
	reqdFromParams, _ := vs.Transform(reqdParams, []any{"`$EACH`", "", "`$KEY.name`"})
	queryPath := vs.GetPath(point, []any{"args", "query"})
	reqdQuery := vs.Select(queryPath, map[string]any{"reqd": true})
	reqdFromQuery, _ := vs.Transform(reqdQuery, []any{"`$EACH`", "", "`$KEY.name`"})

	qand := []any{}
	q := map[string]any{"`$AND`": &qand}

	if args != nil {
		for _, key := range vs.KeysOf(args) {
			isId := key == "id"
			isReqd := !vs.IsEmpty(vs.Select(reqdFromParams, key)) ||
				!vs.IsEmpty(vs.Select(reqdFromQuery, key))

			if isId || isReqd {
				v := ctx.Utility.Param(ctx, key)
				ka := vs.GetProp(op.Alias, key)

				qor := []any{map[string]any{key: v}}
				if ka != nil {
					if kas, ok := ka.(string); ok {
						qor = append(qor, map[string]any{kas: v})
					}
				}

				qand = append(qand, map[string]any{"`$OR`": qor})
			}
		}
	}

	// Update the slice behind the pointer.
	q["`$AND`"] = qand

	if ctx.Ctrl.Explain != nil {
		ctx.Ctrl.Explain["test"] = map[string]any{"query": q}
	}

	return q
}
