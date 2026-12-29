<?php
// Trick tracker storage. GET returns everything; POST changes one trick or player and needs the PIN.
declare(strict_types=1);
require __DIR__ . '/config.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

const GUARD = "<?php http_response_code(404); exit; ?>\n";
const GROUPS = ['First tricks', 'String tricks', 'Binds', 'Unresponsive tricks'];
const STATES = ['', 'working', 'got'];

function out(int $code, $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}
function parse_file(string $raw): ?array {
    $p = strpos($raw, "\n");
    $d = $p === false ? null : json_decode(substr($raw, $p + 1), true);
    return is_array($d) ? $d : null;
}
function show(array $d): array {
    return ['tricks' => (object)($d['tricks'] ?? []), 'players' => (object)($d['players'] ?? [])];
}
function text($v, int $max): string {
    if (!is_string($v) || !preg_match('//u', $v)) out(400, ['error' => 'That text could not be saved.']);
    $v = trim(preg_replace('/[\x00-\x1F\x7F]/', '', $v));
    if (preg_match_all('/./us', $v) > $max) out(400, ['error' => "Keep it under $max characters."]);
    return $v;
}

// tricks.php is made on the first save, so uploading a new version of the site never wipes progress.
$file = YOYO_PRIVATE . '/tricks.php';
$seed = parse_file((string)file_get_contents(__DIR__ . '/data/seed.php')) ?? [];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!is_file($file)) out(200, show($seed));
    $h = fopen($file, 'r');
    if (!$h || !flock($h, LOCK_SH)) out(500, ['error' => 'Could not read the saved tricks.']);
    $raw = (string)stream_get_contents($h);
    fclose($h);
    $d = $raw === '' ? $seed : parse_file($raw);
    if ($d === null) out(500, ['error' => 'The saved tricks file is damaged.']);
    out(200, show($d));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'Not allowed.']);
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) out(415, ['error' => 'Not allowed.']);
if (YOYO_PIN === 'change-me' || strlen(YOYO_PIN) < 5) out(503, ['error' => 'Saving is off: the PIN file is missing.']);

// PIN check: 10 wrong tries pauses new tries for 15 minutes.
$th = @fopen(YOYO_PRIVATE . '/tries.php', 'c+');
if (!$th || !flock($th, LOCK_EX)) out(500, ['error' => "The saved-progress folder isn't writable."]);
$t = parse_file((string)stream_get_contents($th)) ?? ['n' => 0, 'at' => 0];
if (time() - $t['at'] > 900) $t = ['n' => 0, 'at' => 0];
if ($t['n'] >= 10) out(429, ['error' => 'Too many wrong PINs. Try again in 15 minutes.']);
if (!hash_equals(YOYO_PIN, rawurldecode($_SERVER['HTTP_X_PIN'] ?? ''))) {
    $t = ['n' => $t['n'] + 1, 'at' => time()];
    ftruncate($th, 0); rewind($th); fwrite($th, GUARD . json_encode($t));
    fclose($th);
    out(401, ['error' => 'Wrong PIN.']);
}
fclose($th);

$in = json_decode((string)file_get_contents('php://input', false, null, 0, 8192), true);
$op = $in['op'] ?? '';
$v = is_array($in['data'] ?? null) ? $in['data'] : [];
if (!is_array($in) || !in_array($op, ['set', 'update', 'delete'], true)
    || !preg_match('~^(tricks|players)/([a-z0-9-]{1,40})$~D', (string)($in['path'] ?? ''), $m)) out(400, ['error' => 'That change was not understood.']);
[, $kind, $id] = $m;
$new = [];
if ($kind === 'players') {
    if ($op !== 'set' || !in_array($id, ['heather', 'jo'], true) || !preg_match('/^[a-z0-9-]{0,40}$/D', (string)($v['main'] ?? ''))) out(400, ['error' => 'That change was not understood.']);
    $new = ['main' => (string)$v['main']];
} else {
    if (isset($v['name'])) { $new['name'] = text($v['name'], 60); if ($new['name'] === '') out(400, ['error' => 'Give the trick a name.']); }
    if (isset($v['note'])) $new['note'] = text($v['note'], 140);
    if (isset($v['group'])) { if (!in_array($v['group'], GROUPS, true)) out(400, ['error' => 'Pick a section.']); $new['group'] = $v['group']; }
    if (isset($v['order']) && (is_int($v['order']) || is_float($v['order']))) $new['order'] = $v['order'];
    foreach (['heather', 'jo'] as $p) if (isset($v[$p])) { if (!in_array($v[$p], STATES, true)) out(400, ['error' => 'That change was not understood.']); $new[$p] = $v[$p]; }
    if ($op === 'set') { if (!isset($new['name'], $new['group'])) out(400, ['error' => 'Give the trick a name.']); $new += ['note' => '', 'order' => time() * 1000, 'heather' => '', 'jo' => '']; }
}

$h = @fopen($file, 'c+');
if (!$h || !flock($h, LOCK_EX)) out(500, ['error' => "The saved-progress folder isn't writable."]);
$raw = (string)stream_get_contents($h);
$d = $raw === '' ? $seed : parse_file($raw);
if ($d === null) out(500, ['error' => 'The saved tricks file is damaged.']);
if ($op === 'delete') unset($d[$kind][$id]);
elseif ($op === 'update') { if (!isset($d[$kind][$id])) out(404, ['error' => 'That trick was already removed.']); $d[$kind][$id] = $new + $d[$kind][$id]; }
else { if (!isset($d[$kind][$id]) && count($d[$kind] ?? []) >= 300) out(400, ['error' => 'The list is full.']); $d[$kind][$id] = $new; }
$json = GUARD . json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
rewind($h);
if (fwrite($h, $json) !== strlen($json)) out(500, ['error' => "That didn't save. The server may be out of space."]);
ftruncate($h, strlen($json));
fflush($h);
fclose($h);
out(200, show($d));
