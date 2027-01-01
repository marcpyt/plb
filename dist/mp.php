<?php
// Lobby trybu online. Serwer tylko pośredniczy przy łączeniu przeglądarek (WebRTC).
// Jazda i głos idą potem bezpośrednio między graczami. Dane w data/mp/ (JSON, bez bazy).
// POST mp.php?a=join  {name, st, id?, key?}  -> {id, key, peers}
// POST mp.php?a=poll  {id, key, name, st, out:[{to,d}]} -> {peers, msgs:[{from,d}]}
//   st = {br: przeglądarka, mic: on|asking|idle|denied|none|http}
// POST mp.php?a=leave {id, key}
const MAX_PEERS = 8;
const TIMEOUT = 15;           // s bez odpytania = gracz wyszedł
const MAX_BODY = 65536;
const MAX_BOX = 40;           // wiadomości w skrzynce jednego gracza

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function out($code, $data) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'tylko POST']);
$raw = file_get_contents('php://input');
if (strlen($raw) > MAX_BODY) out(413, ['error' => 'za duże']);
$body = json_decode($raw, true);
if (!is_array($body)) out(400, ['error' => 'zły JSON']);

$base = __DIR__ . '/data';
$dir = $base . '/mp';
if (!is_dir($dir) && !@mkdir($dir, 0755, true)) out(500, ['error' => 'brak katalogu data/mp (nadaj prawa zapisu)']);
if (!file_exists($base . '/.htaccess')) @file_put_contents($base . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");

$f = @fopen($dir . '/lobby.json', 'c+');
if (!$f) out(500, ['error' => 'lobby niezapisywalne']);
flock($f, LOCK_EX);
$lobby = json_decode(stream_get_contents($f), true);
if (!is_array($lobby)) $lobby = [];
$lobby += ['peers' => [], 'box' => []];
function save($f, $lobby) {
    $j = json_encode($lobby, JSON_UNESCAPED_UNICODE);
    if ($j !== false) { ftruncate($f, 0); rewind($f); fwrite($f, $j); fflush($f); }
    flock($f, LOCK_UN); fclose($f);
}

$now = time();
foreach ($lobby['peers'] as $id => $p) if ($now - $p['seen'] > TIMEOUT) { unset($lobby['peers'][$id], $lobby['box'][$id]); }

function clean_name($n) {
    $n = preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string)$n);
    $n = trim(preg_replace('/\s+/u', ' ', $n));
    if (preg_match('/^.{0,16}/us', $n, $m)) $n = $m[0]; else $n = '';
    return $n === '' ? 'Gracz' : $n;
}
function peer_list($lobby, $self) {
    $r = [];
    foreach ($lobby['peers'] as $id => $p) if ($id !== $self) $r[] = ['id' => $id, 'name' => $p['name'], 'br' => $p['br'] ?? '', 'mic' => $p['mic'] ?? 'idle'];
    return $r;
}
// Stan gracza widoczny dla innych także bez połączenia bezpośredniego: przeglądarka i mikrofon.
const MIC_STATES = ['on', 'asking', 'idle', 'denied', 'none', 'http'];
function clean_state($st) {
    $st = is_array($st) ? $st : [];
    $br = preg_replace('/[^A-Za-z0-9 ·.]/u', '', (string)($st['br'] ?? ''));
    $mic = (string)($st['mic'] ?? '');
    $br = preg_match('/^.{0,24}/us', (string)$br, $m) ? $m[0] : '';
    return ['br' => $br, 'mic' => in_array($mic, MIC_STATES, true) ? $mic : 'idle'];
}
// Serwery TURN z mp-config.php (jeśli plik istnieje).
function ice_servers() {
    if (is_file(__DIR__ . '/mp-config.php')) require_once __DIR__ . '/mp-config.php';
    return defined('TURN_SERVERS') && is_array(TURN_SERVERS) ? TURN_SERVERS : [];
}
function auth($lobby, $body) {
    $id = (string)($body['id'] ?? '');
    $p = $lobby['peers'][$id] ?? null;
    return ($p && hash_equals($p['key'], (string)($body['key'] ?? ''))) ? $id : null;
}

$a = $_GET['a'] ?? '';
if ($a === 'join') {
    // Powrót po przerwie (np. karta w tle) z tym samym id – pozostali nie tracą połączenia.
    $id = (string)($body['id'] ?? ''); $key = (string)($body['key'] ?? '');
    // Id zaczyna się literą, żeby PHP nie zamienił klucza tablicy na liczbę.
    $back = preg_match('/^p[0-9a-f]{12}$/', $id) && preg_match('/^[0-9a-f]{24}$/', $key)
        && (!isset($lobby['peers'][$id]) || hash_equals($lobby['peers'][$id]['key'], $key));
    if (!$back) { $id = 'p' . bin2hex(random_bytes(6)); $key = bin2hex(random_bytes(12)); }
    if (!isset($lobby['peers'][$id]) && count($lobby['peers']) >= MAX_PEERS) { save($f, $lobby); out(503, ['error' => 'pełno (' . MAX_PEERS . ' graczy)']); }
    $lobby['peers'][$id] = ['name' => clean_name($body['name'] ?? ''), 'key' => $key, 'seen' => $now] + clean_state($body['st'] ?? null);
    $lobby['box'][$id] = $lobby['box'][$id] ?? [];
    $peers = peer_list($lobby, $id);
    save($f, $lobby);
    out(200, ['id' => $id, 'key' => $key, 'peers' => $peers, 'max' => MAX_PEERS, 'ice' => ice_servers()]);
}
if ($a === 'poll') {
    $id = auth($lobby, $body);
    if (!$id) { save($f, $lobby); out(401, ['error' => 'sesja wygasła']); }
    $lobby['peers'][$id]['seen'] = $now;
    if (isset($body['st'])) $lobby['peers'][$id] = clean_state($body['st']) + $lobby['peers'][$id];
    if (isset($body['name'])) $lobby['peers'][$id]['name'] = clean_name($body['name']);
    foreach (array_slice((array)($body['out'] ?? []), 0, 32) as $m) {
        if (!is_array($m) || !is_array($m['d'] ?? null)) continue;
        $to = (string)($m['to'] ?? '');
        if ($to === $id || !isset($lobby['peers'][$to]) || strlen(json_encode($m['d'])) > 12000) continue;
        $lobby['box'][$to][] = ['from' => $id, 'd' => $m['d']];
        $lobby['box'][$to] = array_slice($lobby['box'][$to], -MAX_BOX);
    }
    $msgs = $lobby['box'][$id] ?? [];
    $lobby['box'][$id] = [];
    $peers = peer_list($lobby, $id);
    save($f, $lobby);
    out(200, ['peers' => $peers, 'msgs' => $msgs]);
}
if ($a === 'leave') {
    $id = auth($lobby, $body);
    if ($id) unset($lobby['peers'][$id], $lobby['box'][$id]);
    save($f, $lobby);
    out(200, ['ok' => true]);
}
save($f, $lobby);
out(400, ['error' => 'nieznana akcja']);
