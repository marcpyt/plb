<?php
// Ranking gry – wersja PHP dla zwykłego hostingu (FTP). Dane w pliku tekstowym data/wyniki.txt (TSV), bez bazy.
// Kolumny: czas_iso <TAB> trudnosc <TAB> nazwa <TAB> czas_ms <TAB> pozycja <TAB> pogoda <TAB> pojazd <TAB> opona <TAB> okrazenia <TAB> trasa
// (wpisy bez kolumny trasy pochodzą z dawnej trasy – „las” – i nie są pokazywane)
// Endpointy:  GET api.php?action=scores&difficulty=hard&track=stanislawka_rev&laps=3
//             (track identyfikuje tor i historyczny kierunek jazdy. Menu przelicza go w assets/directions.js.)
//             (opcjonalnie &weather=sunny|rain|fog|night – ranking jest osobny dla każdej pogody)
//             POST api.php?action=start   {difficulty,weather,vehicle,tire,laps,track} -> {token}
//             POST api.php?action=scores  {token,name,timeMs,position}

const LEVELS = ['hard'];   // gra ma stały poziom: trudny
const WEATHERS = ['sunny', 'rain', 'fog', 'night'];
const VEHICLES = ['barracuda', 'st4', 'sruba', 'pawol', 'luki', 'wiktorowoz', 'bujak', 'cvtmt', 'bakowoz', 'tomalowoz', 'kaimek', 'jarecki'];
const TIRES = ['bighorn', 'mudlite', 'xtr'];
// Każdy wariant ma osobny ranking. Minimalny czas okrążenia podano w ms.
const MIN_LAP = [
    'tor'         => 50000, 'tor_rev'         => 50000,
    'dakar'       => 29000, 'dakar_rev'       => 29000,
    'stanislawka' => 22000, 'stanislawka_rev' => 22000,
    'olszyna2'    => 28000, 'olszyna2_rev'    => 28000,
    'radom'       => 20000, 'radom_rev'       => 20000,
    'lask'        => 14000, 'lask_rev'        => 14000,
    'klapowo'     => 14000, 'klapowo_rev'     => 14000,
];
const MAX_TOTAL_MS = 1800000;
const TOP = 10;
const RATE_MAX = 30;               // zapytań na minutę na IP

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$dir = __DIR__ . '/data';
$file = $dir . '/wyniki.txt';

function out($code, $data) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }

if (!is_dir($dir) && !@mkdir($dir, 0755, true)) out(500, ['error' => 'brak katalogu data (nadaj prawa zapisu)']);
// zabezpieczenie katalogu danych przed pobraniem przez WWW (Apache)
if (!file_exists($dir . '/.htaccess')) {
    @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
}
if (!file_exists($dir . '/index.html')) @file_put_contents($dir . '/index.html', '');
if (!file_exists($file)) @file_put_contents($file, "# czas_iso\ttrudnosc\tnazwa\tczas_ms\tpozycja\tpogoda\tpojazd\topona\tokrazenia\ttrasa\n", LOCK_EX);
// Sprawdzamy rzeczywiste otwarcie pliku. is_writable bywa mylące na Windows.
$probe = @fopen($file, 'ab');
if (!$probe) out(500, ['error' => 'plik wyniki.txt niezapisywalny']);
fclose($probe);

// sekret do podpisywania tokenów sesji
$secretFile = $dir . '/secret.txt';
if (!file_exists($secretFile)) @file_put_contents($secretFile, bin2hex(random_bytes(32)), LOCK_EX);
$secret = trim((string)@file_get_contents($secretFile));
if ($secret === '') out(500, ['error' => 'brak sekretu']);

function b64e($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64d($s) { return base64_decode(strtr($s, '-_', '+/')); }

function read_scores($file) {
    $rows = [];
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        if ($line === '' || $line[0] === '#') continue;
        $p = explode("\t", $line);
        if (count($p) < 5 || !in_array($p[1], LEVELS, true)) continue;
        $w = $p[5] ?? 'sunny'; $v = $p[6] ?? 'barracuda'; $ti = $p[7] ?? 'bighorn'; $lp = isset($p[8]) ? (int)$p[8] : 3; $tr = $p[9] ?? 'las';
        $rows[] = ['at' => $p[0], 'level' => $p[1], 'name' => $p[2], 'ms' => (int)$p[3], 'pos' => (int)$p[4],
                   'weather' => in_array($w, WEATHERS, true) ? $w : 'sunny', 'vehicle' => in_array($v, VEHICLES, true) ? $v : 'barracuda',
                   'tire' => in_array($ti, TIRES, true) ? $ti : 'bighorn', 'laps' => ($lp >= 1 && $lp <= 10) ? $lp : 3, 'track' => $tr];
    }
    return $rows;
}
function sorted_level($rows, $level, $weather, $laps, $track) {
    $r = array_values(array_filter($rows, function ($x) use ($level, $weather, $laps, $track) { return $x['level'] === $level && $x['weather'] === $weather && $x['laps'] === $laps && $x['track'] === $track; }));
    usort($r, function ($a, $b) { return $a['ms'] <=> $b['ms']; });
    return $r;
}

// limit zapytań (plik JSON, blokowany)
function rate_limited($dir) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '?';
    $f = fopen($dir . '/rate.json', 'c+');
    if (!$f) return false;
    flock($f, LOCK_EX);
    $data = json_decode(stream_get_contents($f), true);
    if (!is_array($data)) $data = [];
    $now = time();
    foreach ($data as $k => $arr) { $data[$k] = array_values(array_filter($arr, function ($t) use ($now) { return $now - $t < 60; })); if (!$data[$k]) unset($data[$k]); }
    $data[$ip] = $data[$ip] ?? [];
    $data[$ip][] = $now;
    $limited = count($data[$ip]) > RATE_MAX;
    ftruncate($f, 0); rewind($f); fwrite($f, json_encode($data)); fflush($f); flock($f, LOCK_UN); fclose($f);
    return $limited;
}

function clean_name($n) {
    $n = preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string)$n);
    $n = trim(preg_replace('/\s+/u', ' ', $n));
    if (preg_match('/^.{0,16}/us', $n, $match)) $n = $match[0];
    else $n = '';
    return $n === '' ? 'Gracz' : $n;
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
$body = [];
if ($method === 'POST') {
    $raw = file_get_contents('php://input');
    if (strlen($raw) > 4096) out(413, ['error' => 'za duże']);
    $body = json_decode($raw, true);
    if (!is_array($body)) out(400, ['error' => 'zły JSON']);
}

if ($method === 'GET' && $action === 'scores') {
    $level = $_GET['difficulty'] ?? '';
    if (!in_array($level, LEVELS, true)) out(400, ['error' => 'zła trudność']);
    $weather = $_GET['weather'] ?? 'sunny';
    if (!in_array($weather, WEATHERS, true)) out(400, ['error' => 'zła pogoda']);
    $laps = isset($_GET['laps']) ? (int)$_GET['laps'] : 3;
    if ($laps < 1 || $laps > 10) out(400, ['error' => 'zła liczba okrążeń']);
    $track = $_GET['track'] ?? 'tor';
    if (!is_string($track) || !isset(MIN_LAP[$track])) out(400, ['error' => 'zła trasa']);
    out(200, ['difficulty' => $level, 'weather' => $weather, 'laps' => $laps, 'track' => $track, 'scores' => array_slice(sorted_level(read_scores($file), $level, $weather, $laps, $track), 0, TOP)]);
}

if ($method === 'POST' && $action === 'start') {
    if (rate_limited($dir)) out(429, ['error' => 'za dużo zapytań']);
    $level = $body['difficulty'] ?? '';
    if (!in_array($level, LEVELS, true)) out(400, ['error' => 'zła trudność']);
    $weather = $body['weather'] ?? 'sunny'; $vehicle = $body['vehicle'] ?? 'barracuda'; $tire = $body['tire'] ?? 'bighorn'; $laps = (int)($body['laps'] ?? 3);
    if (!in_array($weather, WEATHERS, true)) out(400, ['error' => 'zła pogoda']);
    if (!in_array($vehicle, VEHICLES, true)) out(400, ['error' => 'zły pojazd']);
    if (!in_array($tire, TIRES, true)) out(400, ['error' => 'zła opona']);
    if ($laps < 1 || $laps > 10) out(400, ['error' => 'zła liczba okrążeń']);
    $track = $body['track'] ?? 'tor';
    if (!is_string($track) || !isset(MIN_LAP[$track])) out(400, ['error' => 'zła trasa']);
    $payload = b64e(json_encode(['t0' => (int)(microtime(true) * 1000), 'l' => $level, 'w' => $weather, 'v' => $vehicle, 'o' => $tire, 'k' => $laps, 't' => $track, 'n' => bin2hex(random_bytes(8))]));
    out(200, ['token' => $payload . '.' . hash_hmac('sha256', $payload, $secret)]);
}

if ($method === 'POST' && $action === 'scores') {
    if (rate_limited($dir)) out(429, ['error' => 'za dużo zapytań']);
    $parts = explode('.', (string)($body['token'] ?? ''));
    if (count($parts) !== 2 || !hash_equals(hash_hmac('sha256', $parts[0], $secret), $parts[1])) out(400, ['error' => 'nieprawidłowy token']);
    $t = json_decode(b64d($parts[0]), true);
    if (!is_array($t) || !isset($t['t0'], $t['l'], $t['n']) || !in_array($t['l'], LEVELS, true)) out(400, ['error' => 'nieprawidłowy token']);
    $tw = (isset($t['w']) && in_array($t['w'], WEATHERS, true)) ? $t['w'] : 'sunny';
    $tv = (isset($t['v']) && in_array($t['v'], VEHICLES, true)) ? $t['v'] : 'barracuda';
    $to = (isset($t['o']) && in_array($t['o'], TIRES, true)) ? $t['o'] : 'bighorn';
    $tk = (isset($t['k']) && (int)$t['k'] >= 1 && (int)$t['k'] <= 10) ? (int)$t['k'] : 3;
    $tt = $t['t'] ?? 'tor';
    if (!is_string($tt) || !isset(MIN_LAP[$tt])) out(400, ['error' => 'zła trasa']);
    $real = (int)(microtime(true) * 1000) - (int)$t['t0'];
    $ms = (int)round((float)($body['timeMs'] ?? 0));
    $pos = (int)round((float)($body['position'] ?? 0));
    if ($real > 7200000) out(400, ['error' => 'token wygasł']);
    if ($ms < $tk * MIN_LAP[$tt] || $ms > MAX_TOTAL_MS) out(400, ['error' => 'nieprawdopodobny czas']);
    if ($ms > $real + 2000) out(400, ['error' => 'czas dłuższy niż sesja']);
    if ($ms < $real - 600000) out(400, ['error' => 'czas niezgodny z sesją']);
    if ($pos < 1 || $pos > count(VEHICLES)) out(400, ['error' => 'zła pozycja']);
    $name = clean_name($body['name'] ?? '');

    // jednorazowość tokenu + zapis wyniku pod jedną blokadą
    $used = fopen($dir . '/used.txt', 'c+');
    if (!$used) out(500, ['error' => 'błąd zapisu']);
    flock($used, LOCK_EX);
    $usedList = explode("\n", stream_get_contents($used));
    if (in_array($t['n'], $usedList, true)) { flock($used, LOCK_UN); fclose($used); out(400, ['error' => 'token już użyty']); }
    $usedList = array_slice(array_filter($usedList), -500);
    $usedList[] = $t['n'];
    ftruncate($used, 0); rewind($used); fwrite($used, implode("\n", $usedList) . "\n");
    $line = gmdate('Y-m-d\TH:i:s\Z') . "\t" . $t['l'] . "\t" . $name . "\t" . $ms . "\t" . $pos . "\t" . $tw . "\t" . $tv . "\t" . $to . "\t" . $tk . "\t" . $tt . "\n";
    if (@file_put_contents($file, $line, FILE_APPEND | LOCK_EX) !== strlen($line)) {
        flock($used, LOCK_UN); fclose($used);
        out(500, ['error' => 'Nie udało się zapisać wyniku.']);
    }
    flock($used, LOCK_UN); fclose($used);

    $all = sorted_level(read_scores($file), $t['l'], $tw, $tk, $tt);
    $rank = 0;
    foreach ($all as $i => $r) { if ($r['ms'] === $ms && $r['name'] === $name) { $rank = $i + 1; break; } }
    out(200, ['ok' => true, 'rank' => $rank]);
}

out(404, ['error' => 'brak']);
