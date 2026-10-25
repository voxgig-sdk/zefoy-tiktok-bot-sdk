<?php
declare(strict_types=1);

// ZefoyTiktokBot SDK Engagement entity

require_once __DIR__ . '/../utility/struct/Struct.php';
require_once __DIR__ . '/../core/Helpers.php';

use Voxgig\Struct\Struct;

class EngagementEntity
{
    private string $_name;
    private $_client;
    private $_utility;
    private array $_entopts;
    private mixed $_data;
    private array $_match;
    private $_entctx;
    private bool $_deleted = false;

    public function __construct($client, ?array $entopts = null)
    {
        $entopts = $entopts ?? [];
        if (!isset($entopts["active"])) {
            $entopts["active"] = true;
        } elseif ($entopts["active"] === false) {
            // keep false
        } else {
            $entopts["active"] = true;
        }

        $this->_name = "engagement";
        $this->_client = $client;
        $this->_utility = $client->get_utility();
        $this->_entopts = $entopts;
        $this->_data = [];
        $this->_match = [];

        $this->_entctx = ($this->_utility->make_context)([
            "entity" => $this,
            "entopts" => $entopts,
        ], $client->get_root_ctx());

        ($this->_utility->feature_hook)($this->_entctx, "PostConstructEntity");
    }

    public function get_name(): string
    {
        return $this->_name;
    }

    // What print_r shows: the record, cleaned. The client and utility this
    // instance holds print every feature's state through their closures,
    // credentials included.
    public function __debugInfo(): array
    {
        $record = [
            'name' => $this->_name,
            'data' => $this->_data,
            'match' => $this->_match,
            'deleted' => $this->_deleted,
        ];
        $clean = $this->_utility->clean ?? null;
        $cleaned = is_callable($clean) ? $clean($this->_entctx, $record) : $record;
        return is_array($cleaned) ? $cleaned : $record;
    }

    /**
     * A `remove` marks the entity deleted. The instance KEEPS the data it
     * held — a caller can still read what was removed — but it is no longer a
     * live record. See AGENTS.md "Entity operations return ENTITIES".
     *
     * The remove path below already called markDeleted(); php was the one
     * target that never declared it (cpp and swift both do), so any SDK whose
     * entities have a `remove` op raised "Call to undefined method
     * <Entity>::markDeleted()" the first time a remove succeeded. Nothing
     * caught it because the fatal only fires when that path actually runs.
     */
    public function markDeleted(): void
    {
        $this->_deleted = true;
    }

    public function deleted(): bool
    {
        return $this->_deleted;
    }

    public function make(): self
    {
        $opts = $this->_entopts;
        return new EngagementEntity($this->_client, $opts);
    }

    /**
     * @param Engagement|array $args Engagement data (assoc-array) to store.
     */
    public function data_set($args): void
    {
        if ($args !== null) {
            $data = Struct::clone($args);
            $this->_data = $data instanceof \stdClass ? (array)$data : $data;
            ($this->_utility->feature_hook)($this->_entctx, "SetData");
        }
    }

    /**
     * @return Engagement|array The current Engagement data as an assoc-array.
     */
    public function data_get()
    {
        ($this->_utility->feature_hook)($this->_entctx, "GetData");
        return Struct::clone($this->_data);
    }

    /**
     * @param array $args Match filter (any subset of Engagement fields).
     */
    public function match_set($args): void
    {
        if ($args) {
            $this->_match = ZefoyTiktokBotHelpers::to_map(Struct::clone($args)) ?? [];
            ($this->_utility->feature_hook)($this->_entctx, "SetMatch");
        }
    }

    /**
     * @return array The current match filter (any subset of Engagement fields).
     */
    public function match_get()
    {
        ($this->_utility->feature_hook)($this->_entctx, "GetMatch");
        return Struct::clone($this->_match);
    }

    /**
     * Feature #4: run `action` through the full pipeline and yield result
     * items, so the `streaming` feature's incremental output is reachable from
     * a generated entity (a normal op call materialises the whole result).
     * `callopts` parameterises the call:
     *   - inbound (download): yield items/chunks (from the streaming feature
     *     when active, else the materialised items);
     *   - outbound (upload): an iterable `body` in callopts is attached to the
     *     request so the transport can stream the payload;
     *   - `ctrl` (pipeline control) and `signal` (cancellation) honoured.
     */
    public function stream(string $action, ?array $args = null, ?array $callopts = null): \Generator
    {
        $utility = $this->_utility;
        $callopts = $callopts ?? [];
        $signal = $callopts['signal'] ?? null;

        $ctrl = is_array($callopts['ctrl'] ?? null) ? $callopts['ctrl'] : [];
        $ctrl['stream'] = $callopts;

        $ctxmap = [
            "opname" => $action,
            "ctrl" => $ctrl,
            "match" => $this->_match,
            "data" => $this->_data,
        ];
        if (is_array($args)) {
            foreach ($args as $k => $v) {
                $ctxmap[$k] = $v;
            }
        }

        $ctx = ($utility->make_context)($ctxmap, $this->_entctx);

        // Outbound: expose the caller's iterable payload so the request builder
        // / transport can stream it as the request body.
        $body = $callopts['body'] ?? null;
        if ($body !== null) {
            $ctx->reqdata['body$'] = $body;
            $ctx->meta['stream_out'] = $body;
        }

        $aborted = function () use ($signal): bool {
            if ($signal === null) {
                return false;
            }
            if (is_callable($signal)) {
                return (bool)$signal();
            }
            if (is_object($signal) && isset($signal->aborted)) {
                return (bool)$signal->aborted;
            }
            return false;
        };

        // The pipeline runs as the caller iterates, so its errors leave
        // through the same catch path as an operation's.
        try {
            $failed = $this->_stream_steps($ctx);
            $result = $ctx->result;

            // Inbound: prefer the streaming feature's incremental generator;
            // else fall back to the materialised items so stream always yields.
            $streamfn = ($failed === null && $result !== null && isset($result->stream)
                && is_callable($result->stream)) ? $result->stream : null;
            if ($streamfn !== null) {
                // done() does not run on this path, so its record is cleaned here.
                ($utility->clean_explain)($ctx);
                foreach ($streamfn() as $item) {
                    if ($aborted()) {
                        return;
                    }
                    yield $item;
                }
                return;
            }

            // A failed step leaves through make_error, as an operation's does.
            $data = $failed === null
                ? ($utility->done)($ctx)
                : ($utility->make_error)($ctx, $failed);
            if (is_array($data) && array_is_list($data)) {
                $items = $data;
            } elseif ($data === null) {
                $items = [];
            } else {
                $items = [$data];
            }
            foreach ($items as $item) {
                if ($aborted()) {
                    return;
                }
                yield $item;
            }
        } catch (\Throwable $err) {
            // What a hook throws here must not escape the cleaning below.
            try {
                if (!$ctx->unexpected_fired) {
                    ($utility->feature_hook)($ctx, "PreUnexpected");
                }
            } catch (\Throwable $hookerr) {
                $err = $hookerr;
            }
            $err = $this->_unexpected($ctx, $err);
            if ($err !== null) {
                throw $err;
            }
        }
    }

    // The steps an operation runs, with their hooks; the first that fails
    // hands back its error.
    private function _stream_steps($ctx): mixed
    {
        $utility = $this->_utility;

        ($utility->feature_hook)($ctx, "PrePoint");
        [$point, $err] = ($utility->make_point)($ctx);
        $ctx->out["point"] = $point;
        if ($err) {
            return $err;
        }

        ($utility->feature_hook)($ctx, "PreSpec");
        [$spec, $err] = ($utility->make_spec)($ctx);
        $ctx->out["spec"] = $spec;
        if ($err) {
            return $err;
        }

        ($utility->feature_hook)($ctx, "PreRequest");
        [$resp, $err] = ($utility->make_request)($ctx);
        $ctx->out["request"] = $resp;
        if ($err) {
            return $err;
        }

        ($utility->feature_hook)($ctx, "PreResponse");
        [$resp2, $err] = ($utility->make_response)($ctx);
        $ctx->out["response"] = $resp2;
        if ($err) {
            return $err;
        }

        ($utility->feature_hook)($ctx, "PreResult");
        [$result, $err] = ($utility->make_result)($ctx);
        $ctx->out["result"] = $result;
        if ($err) {
            return $err;
        }

        ($utility->feature_hook)($ctx, "PreDone");
        return null;
    }

    

    

    
    /**
     * Create a new Engagement.
     *
     * @param EngagementCreateData|array|null $reqdata Body data as an assoc-array;
     *   a typed EngagementCreateData names the shape.
     * @param mixed $ctrl Optional per-call control overrides.
     * @return EngagementEntity The created Engagement entity, whose data_get() reads
     *   its record; throws ZefoyTiktokBotError on failure (item-5 convention).
     */
    public function create(?array $reqdata = null, $ctrl = null): mixed
    {
        $utility = $this->_utility;
        $ctx = ($utility->make_context)([
            "opname" => "create",
            "ctrl" => $ctrl,
            "match" => $this->_match,
            "data" => $this->_data,
            "reqdata" => $reqdata,
        ], $this->_entctx);

        return $this->_run_op($ctx, function () use ($ctx) {
            if ($ctx->result) {
                if ($ctx->result->resdata) {
                    $this->_data = ZefoyTiktokBotHelpers::to_map(Struct::clone($ctx->result->resdata)) ?? [];
                }
            }
        });
    }



    

    

    

    private function _run_op($ctx, callable $post_done): mixed
    {
        $utility = $this->_utility;

        try {
            return $this->_run_steps($ctx, $post_done);
        } catch (\Throwable $err) {
            // What a hook throws here must not escape the cleaning below.
            try {
                // Once per operation: make_error fires it for its own error.
                if (!$ctx->unexpected_fired) {
                    ($utility->feature_hook)($ctx, "PreUnexpected");                }
            } catch (\Throwable $hookerr) {
                $err = $hookerr;
            }
            $err = $this->_unexpected($ctx, $err);
            if ($err !== null) {
                throw $err;
            }
            return null;
        }
    }

    // A hook, fetcher or parser threw: make_error never saw it. Null when
    // the caller switched throwing off.
    private function _unexpected($ctx, \Throwable $err): ?\Throwable
    {
        $ctx->ctrl->err = $err;
        ($this->_utility->clean_explain)($ctx);
        $cleaned = ($this->_utility->clean)($ctx, $err);
        return $ctx->ctrl->throw_err === false ? null : $cleaned;
    }

    private function _run_steps($ctx, callable $post_done): mixed
    {
        $utility = $this->_utility;

        ($utility->feature_hook)($ctx, "PrePoint");
        [$point, $err] = ($utility->make_point)($ctx);
        $ctx->out["point"] = $point;
        if ($err) {
            return ($utility->make_error)($ctx, $err);
        }

        ($utility->feature_hook)($ctx, "PreSpec");
        [$spec, $err] = ($utility->make_spec)($ctx);
        $ctx->out["spec"] = $spec;
        if ($err) {
            return ($utility->make_error)($ctx, $err);
        }

        ($utility->feature_hook)($ctx, "PreRequest");
        [$resp, $err] = ($utility->make_request)($ctx);
        $ctx->out["request"] = $resp;
        if ($err) {
            return ($utility->make_error)($ctx, $err);
        }

        ($utility->feature_hook)($ctx, "PreResponse");
        [$resp2, $err] = ($utility->make_response)($ctx);
        $ctx->out["response"] = $resp2;
        if ($err) {
            return ($utility->make_error)($ctx, $err);
        }

        ($utility->feature_hook)($ctx, "PreResult");
        [$result, $err] = ($utility->make_result)($ctx);
        $ctx->out["result"] = $result;
        if ($err) {
            return ($utility->make_error)($ctx, $err);
        }

        ($utility->feature_hook)($ctx, "PreDone");
        $post_done();

        $out = ($utility->done)($ctx);

        // An operation resolves to the ENTITY, not the raw data. Entities are
        // stateful: post_done has just absorbed resdata/resmatch into this
        // instance, and the caller reaches the record through data(). Two
        // structural exceptions: `list` resolves to the ARRAY of entity
        // instances make_result built, and a failed op with throwing disabled
        // hands back the error payload unchanged. `remove` additionally marks
        // the entity deleted; it KEEPS its data, so a caller can still read
        // what was removed. See AGENTS.md "Entity operations return ENTITIES".
        $opname = $ctx->op === null ? null : $ctx->op->name;

        if ($ctx->result !== null && $ctx->result->ok && $opname !== 'list') {
            if ($opname === 'remove') {
                $this->markDeleted();
            }
            return $this;
        }

        return $out;
    }
}
