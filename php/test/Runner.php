<?php
declare(strict_types=1);

// ZefoyTiktokBot SDK test runner

class ZefoyTiktokBotTestRunner
{
    private static array $env = [];

    public static function load_env_local(): void
    {
        $env_file = __DIR__ . '/../../.env.local';
        if (!file_exists($env_file)) {
            return;
        }

        $lines = file($env_file, FILE_IGNORE_NEW_LINES);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            $parts = explode('=', $line, 2);
            if (count($parts) !== 2) {
                continue;
            }
            self::$env[trim($parts[0])] = trim($parts[1]);
        }
    }

    public static function getenv(string $key): ?string
    {
        if (isset(self::$env[$key])) {
            return self::$env[$key];
        }
        $val = \getenv($key);
        return $val !== false ? $val : null;
    }

    public static function env_override(array $m): array
    {
        $live = self::getenv('ZEFOY_TIKTOK_BOT_TEST_LIVE');
        $override = self::getenv('ZEFOY_TIKTOK_BOT_TEST_OVERRIDE');

        if ($live === 'TRUE' || $override === 'TRUE') {
            foreach (array_keys($m) as $key) {
                $envval = self::getenv($key);
                if ($envval !== null && $envval !== '') {
                    $envval = trim($envval);
                    if (str_starts_with($envval, '{')) {
                        $parsed = json_decode($envval, true);
                        if (json_last_error() === JSON_ERROR_NONE) {
                            $m[$key] = $parsed;
                            continue;
                        }
                    }
                    $m[$key] = $envval;
                }
            }
        }

        $explain = self::getenv('ZEFOY_TIKTOK_BOT_TEST_EXPLAIN');
        if ($explain !== null && $explain !== '') {
            $m['ZEFOY_TIKTOK_BOT_TEST_EXPLAIN'] = $explain;
        }

        return $m;
    }

    public static function entity_list_to_data(array $list): array
    {
        $out = [];
        foreach ($list as $item) {
            if (is_array($item)) {
                $out[] = $item;
            } elseif (is_object($item) && method_exists($item, 'data_get')) {
                $d = $item->data_get();
                if (is_array($d)) {
                    $out[] = $d;
                }
            }
        }
        return $out;
    }

    private static $test_control = null;

    /**
     * Load sdk-test-control.json from this test dir; cache. Returns an
     * empty-skip default if the file is missing or invalid.
     */
    public static function load_test_control(): array
    {
        if (self::$test_control !== null) {
            return self::$test_control;
        }
        $ctrl_path = __DIR__ . '/sdk-test-control.json';
        $default = [
            'version' => 1,
            'test' => ['skip' => [
                'live' => ['direct' => [], 'entityOp' => []],
                'unit' => ['direct' => [], 'entityOp' => []],
            ]],
        ];
        if (!file_exists($ctrl_path)) {
            self::$test_control = $default;
            return self::$test_control;
        }
        $content = file_get_contents($ctrl_path);
        $parsed = json_decode($content, true);
        self::$test_control = is_array($parsed) ? $parsed : $default;
        return self::$test_control;
    }

    /**
     * Check sdk-test-control.json for a skip entry. Returns [skip, reason].
     */
    public static function is_control_skipped(string $kind, string $name, string $mode): array
    {
        $ctrl = self::load_test_control();
        $skip = $ctrl['test']['skip'][$mode] ?? [];
        $items = $skip[$kind] ?? [];
        foreach ($items as $item) {
            if ($kind === 'direct' && ($item['test'] ?? null) === $name) {
                return [true, $item['reason'] ?? null];
            }
            if ($kind === 'entityOp') {
                $key = ($item['entity'] ?? '') . '.' . ($item['op'] ?? '');
                if ($key === $name) {
                    return [true, $item['reason'] ?? null];
                }
            }
        }
        return [false, null];
    }

    /**
     * Extra SDK options every LIVE client is constructed with, read from
     * sdk-test-control.json `test.client.options`.
     *
     * The generated live client knows two things: the base URL (from the
     * spec) and the credential (from the environment). Everything else
     * about how a particular API wants to be talked to - which features to
     * switch on, and with what settings - is a property of THAT API, known
     * to the project and to nothing in the toolchain.
     *
     * Merged UNDER the generated fields, so the suite's own
     * base/apikey/server values win: this ADDS to the live client, it does
     * not redirect it.
     *
     * Reserved fields are stripped HERE rather than at each merge site: the
     * generated array only names a field when the model calls for one, so a
     * "base" in this block would face no competing value and would silently
     * redirect the whole suite - credential included - to another host.
     */
    public static function live_client_options(): array
    {
        $ctrl = self::load_test_control();
        $opts = $ctrl['test']['client']['options'] ?? null;
        if (!is_array($opts)) {
            return [];
        }
        $reserved = ['base', 'prefix', 'suffix', 'server', 'apikey', 'secret'];
        $out = [];
        foreach ($opts as $k => $v) {
            if (!in_array($k, $reserved, true)) {
                $out[$k] = $v;
            }
        }
        return $out;
    }

    /** Per-test live pacing delay (ms); default 500. */
    public static function live_delay_ms(): int
    {
        $ctrl = self::load_test_control();
        $v = $ctrl['test']['live']['delayMs'] ?? null;
        if (is_int($v) && $v >= 0) {
            return $v;
        }
        return 500;
    }

    /**
     * A live check that did not pass, as main.kit.test.live.strict decides:
     * strict fails the test, lenient skips it with the same reason.
     */
    public static function live_miss(bool $strict, string $reason): void
    {
        if ($strict) {
            \PHPUnit\Framework\Assert::fail($reason);
        }
        \PHPUnit\Framework\Assert::markTestSkipped($reason);
    }

    /** An account holding no record for the test to read skips either way. */
    public static function live_empty(string $reason): void
    {
        \PHPUnit\Framework\Assert::markTestSkipped($reason);
    }

    /** A live list response's records: the body, or the first list an envelope holds. */
    public static function live_list($data): ?array
    {
        if (is_array($data) && array_is_list($data)) {
            return $data;
        }
        if (is_array($data)) {
            foreach ($data as $value) {
                if (is_array($value) && array_is_list($value)) {
                    return $value;
                }
            }
        }
        return null;
    }

    /** A live response for a message: the SDK's error, or its status and content type. */
    public static function live_describe(array $result): string
    {
        $err = $result["err"] ?? null;
        if ($err instanceof \Throwable) {
            return $err->getMessage();
        }
        if (!empty($err)) {
            return is_string($err) ? $err : json_encode($err);
        }
        $type = null;
        foreach (($result["headers"] ?? []) as $k => $v) {
            if (strtolower((string)$k) === "content-type") {
                $type = trim(explode(";", (string)$v)[0]);
            }
        }
        return "HTTP " . ($result["status"] ?? "none") . ($type ? " " . $type : "");
    }

    /**
     * The record a create-less flow reads live: the first its list returns,
     * put where the flow reads the fixture's existing records.
     */
    public static function live_existing(array &$setup, bool $strict, string $name, callable $list): void
    {
        $found = null;
        try {
            $found = $list();
        } catch (\Throwable $e) {
            self::live_miss($strict, "Live list discovery failed: " . $e->getMessage());
        }
        if (!is_array($found)) {
            self::live_miss($strict, "Live list discovery returned no list");
        }
        if (0 === count($found)) {
            self::live_empty("The account has no $name record to load");
        }
        $first = $found[0];
        $setup["data"]["existing"][$name] = [
            "live01" => (is_object($first) && method_exists($first, 'data_get')) ? $first->data_get() : $first,
        ];
    }

    /** In a lenient live run a failing check skips, observing the live API. */
    public static function live_observe(\Throwable $e, array $setup, bool $strict): void
    {
        if ($strict || empty($setup["live"]) || $e instanceof \PHPUnit\Framework\SkippedTest) {
            throw $e;
        }
        \PHPUnit\Framework\Assert::markTestSkipped("live run, main.kit.test.live.strict is false: " . $e->getMessage());
    }
}

// Aliases for test convenience.
class_alias('ZefoyTiktokBotTestRunner', 'Runner');
class_alias('ZefoyTiktokBotHelpers', 'Helpers');
class_alias('Voxgig\Struct\Struct', 'Vs');

// Filter array of maps by matching key-value criteria.
function sdk_select(array $list, array $criteria): array
{
    $out = [];
    foreach ($list as $item) {
        if (!is_array($item)) continue;
        $match = true;
        foreach ($criteria as $k => $v) {
            if (!isset($item[$k]) || $item[$k] !== $v) {
                $match = false;
                break;
            }
        }
        if ($match) $out[] = $item;
    }
    return $out;
}
