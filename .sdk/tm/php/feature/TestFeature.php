<?php
declare(strict_types=1);

// ZefoyTiktokBot SDK test feature

require_once __DIR__ . '/BaseFeature.php';
require_once __DIR__ . '/../utility/Param.php';

class ZefoyTiktokBotTestFeature extends ZefoyTiktokBotBaseFeature
{
    private mixed $client;
    private ?array $options;
    private int $_netcalls;

    // The record the mock keeps: the request data without `$body`, which only the
    // wire carries.
    private static function record(mixed $reqdata): array
    {
        if (!is_array($reqdata)) {
            return [];
        }
        unset($reqdata['$body']);
        return $reqdata;
    }

    // The key a list's response transform
    // ["`$EACH`", "body", ["`$MERGE`" => "`.<key>`"]] reads each item's record under.
    private static function itemEnvelopeKey(mixed $restf): ?string
    {
        if (!is_array($restf) || !array_is_list($restf) || 3 !== count($restf) ||
            '`$EACH`' !== $restf[0] || 'body' !== $restf[1] || !is_array($restf[2])) {
            return null;
        }
        $merge = $restf[2]['`$MERGE`'] ?? null;
        if (!is_string($merge) || !preg_match('/^`\.([^.`$]+)`$/', $merge, $m)) {
            return null;
        }
        return $m[1];
    }

    public function __construct()
    {
        parent::__construct();
        $this->version = '0.0.1';
        $this->name = 'test';
        $this->active = true;
        $this->client = null;
        $this->options = null;
        $this->_netcalls = 0;
    }

    public function init(ZefoyTiktokBotContext $ctx, array $options): void
    {
        $this->client = $ctx->client;
        $this->options = $options;

        $entity_data = \Voxgig\Struct\Struct::getprop($options, 'entity');
        if (!is_array($entity_data)) {
            $entity_data = [];
        }

        $this->client->mode = 'test';

        // Ensure entity ids are correct (walk is by value: keep its result).
        $entity_data = \Voxgig\Struct\Struct::walk($entity_data, function ($key, $val, $parent, $path) {
            if (count($path) === 2 && is_array($val) && $key !== null) {
                $val['id'] = $key;
            }
            return $val;
        });

        // Wrap in object so closure mutations persist (PHP arrays are value types).
        $entity = new \stdClass();
        $entity->data = $entity_data;

        $test_fetcher = function (ZefoyTiktokBotContext $fctx, string $_fullurl, array $_fetchdef) use ($entity): array {
            // Shape the mock payload the way the real API would, so the op's
            // response transform recovers the entity from it. A point carrying
            // transform.res of `body.item` describes an API that answers
            // {"item": {...}}; handing back the bare entity means the
            // transform unwraps a property that is not there and the caller
            // gets null. The mock has to agree with the model, or it only
            // ever simulates APIs whose responses happen to be unwrapped.
            // Mirrors the ts/py mocks.
            $envelope = function (mixed $data) use ($fctx): mixed {
                $point = $fctx->point ?? null;
                if ($data === null || !is_array($point)) {
                    return $data;
                }
                $transform = $point['transform'] ?? null;
                if (!is_array($transform)) {
                    return $data;
                }
                $restf = $transform['res'] ?? null;
                $key = self::itemEnvelopeKey($restf);
                if ($key !== null && is_array($data) && array_is_list($data)) {
                    return array_map(fn($item) => [$key => $item], $data);
                }
                if (!is_string($restf)) {
                    return $data;
                }
                if (!preg_match('/^`body\.(.+)`$/', $restf, $m)) {
                    return $data;
                }
                // Multi-segment on purpose: GraphQL ops unwrap body.data.<field>
                // (and body.data.<field>.<entity> for mutations), not just one level.
                $out = $data;
                foreach (array_reverse(explode('.', $m[1])) as $seg) {
                    $out = [$seg => $out];
                }
                return $out;
            };

            $respond = function (int $status, mixed $data, ?array $extra = null) use ($envelope): array {
                $payload = $envelope($data);
                $out = [
                    'status' => $status,
                    'statusText' => 'OK',
                    'json' => function () use ($payload) { return $payload; },
                    'body' => 'not-used',
                ];
                if ($extra) {
                    foreach ($extra as $k => $v) {
                        $out[$k] = $v;
                    }
                }
                return [$out, null];
            };

            $op = $fctx->op;
            $entname = $op->entity;
            $entmap = is_array($entity->data[$entname] ?? null) ? $entity->data[$entname] : [];

            // PHP-portable equivalent of TS buildArgs+select: a flat-key
            // filter that matches by exact-equality on each provided key,
            // with alias fallback. An empty match matches every entry, as an
            // empty `$AND` does in select; a non-empty miss matches nothing.
            $find_first = function (array $entmap, $match, $alias) {
                if (!is_array($match) || empty($match)) {
                    foreach ($entmap as $e) {
                        if (is_array($e)) return $e;
                    }
                    return null;
                }
                foreach ($entmap as $e) {
                    if (!is_array($e)) continue;
                    $ok = true;
                    foreach ($match as $k => $v) {
                        if ($v === null || $v === '__UNDEFINED__') continue;
                        $ev = $e[$k] ?? null;
                        if ($ev !== $v) {
                            // Try alias key if any
                            $ka = is_array($alias) ? ($alias[$k] ?? null) : null;
                            $aliased = ($ka !== null) ? ($e[$ka] ?? null) : null;
                            if ($aliased !== $v) {
                                $ok = false;
                                break;
                            }
                        }
                    }
                    if ($ok) return $e;
                }
                return null;
            };

            $find_all = function (array $entmap, $match, $alias) use ($find_first) {
                if (!is_array($match) || empty($match)) {
                    return array_values($entmap);
                }
                $out = [];
                foreach ($entmap as $e) {
                    if (!is_array($e)) continue;
                    $ok = true;
                    foreach ($match as $k => $v) {
                        if ($v === null || $v === '__UNDEFINED__') continue;
                        $ev = $e[$k] ?? null;
                        if ($ev !== $v) {
                            $ka = is_array($alias) ? ($alias[$k] ?? null) : null;
                            $aliased = ($ka !== null) ? ($e[$ka] ?? null) : null;
                            if ($aliased !== $v) { $ok = false; break; }
                        }
                    }
                    if ($ok) $out[] = $e;
                }
                return $out;
            };

            $alias = is_object($op) ? ($op->alias ?? null) : \Voxgig\Struct\Struct::getprop($op, 'alias');

            // Every op filters through buildArgs, which keeps `id` and the
            // point's required params and drops the rest. find_first/find_all
            // take a flat map, so take the primary key of each $OR clause;
            // they do their own alias fallback.
            $query_match = function ($args) use ($fctx, $op) {
                $flat = [];
                foreach (($this->buildArgs($fctx, $op, $args)['$AND'] ?? []) as $clause) {
                    $ors = $clause['$OR'] ?? [];
                    if (is_array($ors) && count($ors) > 0 && is_array($ors[0])) {
                        foreach ($ors[0] as $lk => $lv) {
                            $flat[$lk] = $lv;
                        }
                    }
                }
                return $flat;
            };

            // For single-entity ops (load, remove) with an empty explicit
            // match, fall back to the id the entity client already knows from a
            // prior create/load (carried in $fctx->match / $fctx->data). This
            // mirrors the TS mock where param() resolves the id from that
            // accumulated state — e.g. `create()` then `remove([])` removes the
            // just-created entity, not an arbitrary fixture.
            $resolve_match = function ($explicit) use ($fctx) {
                if (is_array($explicit) && !empty($explicit)) return $explicit;
                foreach ([$fctx->match, $fctx->data] as $src) {
                    $arr = is_array($src) ? $src : (is_object($src) ? (array) $src : []);
                    if (isset($arr['id']) && $arr['id'] !== null && $arr['id'] !== '__UNDEFINED__') {
                        return ['id' => $arr['id']];
                    }
                }
                return [];
            };

            if ($op->name === 'load') {
                $ent = $find_first($entmap, $query_match($resolve_match($fctx->reqmatch)), $alias);
                if ($ent === null) {
                    return $respond(404, null, ['statusText' => 'Not found']);
                }
                if (is_array($ent)) unset($ent['$KEY']);
                $out = \Voxgig\Struct\Struct::clone($ent);
                return $respond(200, $out);

            } elseif ($op->name === 'list') {
                $found = $find_all($entmap, $query_match($fctx->reqmatch), $alias);
                $cleaned = [];
                foreach ($found as $e) {
                    if (is_array($e)) unset($e['$KEY']);
                    $cleaned[] = $e;
                }
                $out = \Voxgig\Struct\Struct::clone($cleaned);
                return $respond(200, $out);

            } elseif ($op->name === 'update' || $op->name === 'patch') {
                // Match the existing entity by id only (or its alias). reqdata
                // also contains the new field values, which would otherwise
                // cause find_first to filter out the entity we want to update.
                // When reqdata has no id, fall back to the id the entity
                // client carries from a prior create/load (in $fctx->match /
                // $fctx->data), mirroring the TS mock where param(ctx,'id')
                // resolves from accumulated state.
                $update_match = [];
                if (is_array($fctx->reqdata)) {
                    if (array_key_exists('id', $fctx->reqdata)) {
                        $update_match['id'] = $fctx->reqdata['id'];
                    }
                    $id_alias = is_array($alias) ? ($alias['id'] ?? null) : null;
                    if ($id_alias !== null && array_key_exists($id_alias, $fctx->reqdata)) {
                        $update_match[$id_alias] = $fctx->reqdata[$id_alias];
                    }
                }
                if (empty($update_match)) {
                    $update_match = $resolve_match([]);
                }
                $ent = $find_first($entmap, $query_match($update_match), $alias);
                if ($ent === null) {
                    // update miss: 404, never another record
                    return $respond(404, null, ['statusText' => 'Not found']);
                }
                if (is_array($fctx->reqdata)) {
                    $ent = \Voxgig\Struct\Struct::merge([$ent, self::record($fctx->reqdata)]);
                }
                $id = is_array($ent) ? ($ent['id'] ?? null) : null;
                if ($id !== null) {
                    $entmap[$id] = $ent;
                    $entity->data[$entname] = $entmap;
                }
                if (is_array($ent)) unset($ent['$KEY']);
                $out = \Voxgig\Struct\Struct::clone($ent);
                return $respond(200, $out);

            } elseif ($op->name === 'remove') {
                $ent = $find_first($entmap, $query_match($resolve_match($fctx->reqmatch)), $alias);
                // Remove only the first matched entity. If nothing matches,
                // succeed as a no-op rather than erroring.
                $id = is_array($ent) ? ($ent['id'] ?? null) : null;
                if ($id !== null) {
                    unset($entmap[$id]);
                    $entity->data[$entname] = $entmap;
                }
                return $respond(200, null);

            } elseif ($op->name === 'create') {
                $id = ZefoyTiktokBotParam::call($fctx, 'id');
                if ($id === null || $id === '__UNDEFINED__') {
                    $id = sprintf('%04x%04x%04x%04x',
                        random_int(0, 0xFFFF), random_int(0, 0xFFFF),
                        random_int(0, 0xFFFF), random_int(0, 0xFFFF));
                }

                $ent = self::record($fctx->reqdata);
                $ent['id'] = $id;
                $entmap[$id] = $ent;
                $entity->data[$entname] = $entmap;
                if (is_array($ent)) unset($ent['$KEY']);
                $out = \Voxgig\Struct\Struct::clone($ent);
                return $respond(200, $out);

            } else {
                return $respond(404, null, ['statusText' => 'Unknown operation']);
            }
        };

        // Optional network behaviour simulation over the mock transport.
        // Enable per test via `SDK::test(['net' => ['latency' => ..., ...]])`.
        // When `net` is absent the mock behaves exactly as before (no
        // wrapping), so existing generated tests are unaffected. Mirrors
        // ts/src/feature/test/TestFeature.ts (makeNetsim).
        $net = \Voxgig\Struct\Struct::getprop($options, 'net');
        $ctx->utility->fetcher = !is_array($net)
            ? $test_fetcher
            : $this->makeNetsim($net, $test_fetcher);
    }

    /**
     * Wrap a transport with simulated network conditions: latency (fixed or
     * {min,max} midpoint), a budget of first-N failures (`failTimes` ->
     * `failStatus`), first-N connection errors (`errorTimes`), or a hard
     * `offline` outage. Counter-driven, so simulations are deterministic
     * across a test. Mirrors ts/src/feature/test/TestFeature.ts makeNetsim.
     */
    public function makeNetsim(array $net, callable $inner): callable
    {
        $this->_netcalls = 0;

        $pick_latency = function () use ($net): float {
            $l = $net['latency'] ?? null;
            if ($l === null) {
                return 0.0;
            }
            if (is_numeric($l)) {
                return $l < 0 ? 0.0 : (float)$l;
            }
            if (!is_array($l)) {
                return 0.0;
            }
            $min = (int)($l['min'] ?? 0);
            $max = isset($l['max']) && is_numeric($l['max']) ? (int)$l['max'] : $min;
            return $max <= $min ? (float)$min : (float)($min + (($max - $min) >> 1));
        };

        $sleep = function (mixed $ms) use ($net): void {
            if (!is_numeric($ms) || $ms <= 0) {
                return;
            }
            $s = $net['sleep'] ?? null;
            if (is_callable($s)) {
                $s($ms);
                return;
            }
            usleep((int)($ms * 1000));
        };

        return function (ZefoyTiktokBotContext $fctx, string $url, array $fetchdef) use ($net, $inner, $pick_latency, $sleep): array {
            $this->_netcalls++;
            $call = $this->_netcalls;

            if (($net['offline'] ?? null) === true) {
                $sleep($pick_latency());
                return [null, $fctx->make_error('netsim_offline',
                    "Simulated network offline (URL was: \"{$url}\")")];
            }
            if ($call <= (int)($net['errorTimes'] ?? 0)) {
                $sleep($pick_latency());
                return [null, $fctx->make_error('netsim_conn',
                    "Simulated connection error (call {$call})")];
            }
            if ($call <= (int)($net['failTimes'] ?? 0)) {
                $sleep($pick_latency());
                $status = is_numeric($net['failStatus'] ?? null) ? (int)$net['failStatus'] : 503;
                return [[
                    'status' => $status,
                    'statusText' => 'Simulated Failure',
                    'body' => 'not-used',
                    'json' => function () { return null; },
                    'headers' => [],
                ], null];
            }
            $sleep($pick_latency());
            return $inner($fctx, $url, $fetchdef);
        };
    }

    /**
     * Build a structured `$AND` query from the request match/data dict,
     * matching the TS test feature's buildArgs in ts/src/feature/test/TestFeature.ts.
     *
     * For each key in $args that is 'id' OR a required-param key on the
     * current operation point, emit a `$OR` clause matching the key (and
     * its alias, if any) against the supplied value.
     */
    public function buildArgs(ZefoyTiktokBotContext $ctx, $op, $args): array
    {
        // If args is empty/missing, return an empty $AND so select() matches
        // every entry — the TS test feature relies on this for empty-match
        // load against fixture entries.
        $keys = is_array($args) ? \Voxgig\Struct\Struct::keysof($args) : [];
        if (empty($keys)) {
            return ['$AND' => []];
        }

        $opname = is_object($op) ? ($op->name ?? null) : (\Voxgig\Struct\Struct::getprop($op, 'name'));

        // An entity keeps its name private, behind get_name(); a context
        // with no entity has the name its operation was resolved for.
        $entityName = (is_object($ctx->entity) && method_exists($ctx->entity, 'get_name'))
            ? $ctx->entity->get_name()
            : (is_object($op) ? ($op->entity ?? null) : \Voxgig\Struct\Struct::getprop($op, 'entity'));

        // Resolve required-param names from the op's last point. Defensive:
        // any missing piece falls back to "no required params".
        $reqd_names = [];
        if (is_string($opname) && is_string($entityName) && isset($ctx->config)) {
            // Pick the entity's own endpoint, not a cross-reference from
            // another resource that also returns it — the same rule
            // MakePoint falls back to, so the seed-data query is built from
            // the endpoint the request will actually be sent to: a terminal
            // `{id}` marks a record route, and failing that the shallower
            // path wins.
            $points = \Voxgig\Struct\Struct::getpath(
                $ctx->config,
                ['entity', $entityName, 'op', $opname, 'points']
            );
            $point = \Voxgig\Struct\Struct::getelem($points, 0);
            if (is_array($points)) {
                $point_parts_len = function ($p) {
                    $parts = \Voxgig\Struct\Struct::getprop($p, 'parts');
                    return is_array($parts) ? count($parts) : 0;
                };
                $point_terminal_param = function ($p) {
                    $parts = \Voxgig\Struct\Struct::getprop($p, 'parts');
                    if (!is_array($parts) || 0 === count($parts)) {
                        return false;
                    }
                    $last = $parts[count($parts) - 1];
                    return is_string($last) && 0 === strpos($last, '{');
                };
                foreach ($points as $cand) {
                    if ($point_terminal_param($cand) !== $point_terminal_param($point)) {
                        if ($point_terminal_param($cand)) {
                            $point = $cand;
                        }
                    } elseif ($point_parts_len($cand) < $point_parts_len($point)) {
                        $point = $cand;
                    }
                }
            }
            // Path AND query: a path-only read misses a query-addressed
            // record (e.g. GET /result?trace_id=), which has no path param.
            $params = is_array($point) ? ($point['args']['params'] ?? null) : null;
            $query = is_array($point) ? ($point['args']['query'] ?? null) : null;
            foreach ([$params, $query] as $arglist) {
                if (is_array($arglist)) {
                    foreach ($arglist as $p) {
                        if (is_array($p) && (($p['reqd'] ?? false) === true)) {
                            $n = $p['name'] ?? null;
                            if ($n !== null) {
                                $reqd_names[] = $n;
                            }
                        }
                    }
                }
            }
        }

        $alias = is_object($op) ? ($op->alias ?? null) : \Voxgig\Struct\Struct::getprop($op, 'alias');
        $qand = [];

        foreach ($keys as $k) {
            $is_id = ($k === 'id');
            $in_reqd = in_array($k, $reqd_names, true);
            if ($is_id || $in_reqd) {
                $v = ZefoyTiktokBotParam::call($ctx, $k);
                $ka = \Voxgig\Struct\Struct::getprop($alias, $k);

                $qor = [[$k => $v]];
                if ($ka !== null) {
                    $qor[] = [$ka => $v];
                }

                $qand[] = ['$OR' => $qor];
            }
        }

        return ['$AND' => $qand];
    }
}
