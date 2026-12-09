<?php
// Screen reader simulator proxy: fetches a public web page's HTML so the
// simulator can read it. Returned as plain text so it never runs on this origin.

header('Content-Type: text/plain; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; sandbox");
header('X-Robots-Tag: noindex, nofollow');
header('Access-Control-Allow-Origin: https://heathernew.com');
header('Cache-Control: no-store');

function fail($code, $msg) { http_response_code($code); echo $msg; exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'GET') fail(405, 'GET only');

// Rate limit: 30 requests per minute per visitor IP.
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$bucket = sys_get_temp_dir() . '/srproxy_' . md5($ip) . '_' . floor(time() / 60);
$count = (int) @file_get_contents($bucket);
if ($count >= 30) fail(429, 'Too many scans, try again in a minute.');
@file_put_contents($bucket, $count + 1);

// Public addresses only, so the proxy cannot reach internal services.
function public_ips($host) {
  $ips = [];
  if (filter_var($host, FILTER_VALIDATE_IP)) { $ips = [$host]; }
  else {
    foreach ((array) @dns_get_record($host, DNS_A | DNS_AAAA) as $r) {
      if (!empty($r['ip'])) $ips[] = $r['ip'];
      if (!empty($r['ipv6'])) $ips[] = $r['ipv6'];
    }
  }
  if (!$ips) return false;
  foreach ($ips as $a) {
    if (!filter_var($a, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;
  }
  return $ips;
}

$url = trim($_GET['url'] ?? '');
$max = 3 * 1024 * 1024;

for ($hop = 0; $hop <= 3; $hop++) {
  $p = parse_url($url);
  if (!$p || !in_array(strtolower($p['scheme'] ?? ''), ['http', 'https'], true) || empty($p['host'])) fail(400, 'Enter a full http or https address.');
  $scheme = strtolower($p['scheme']);
  $port = $p['port'] ?? ($scheme === 'https' ? 443 : 80);
  if (!in_array((int) $port, [80, 443], true)) fail(400, 'Only standard web ports are allowed.');
  if (!empty($p['user']) || !empty($p['pass'])) fail(400, 'Addresses with logins are not allowed.');
  $ips = public_ips($p['host']);
  if (!$ips) fail(400, 'That address is not a public website.');

  $body = ''; $tooBig = false;
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    // Pin the connection to the vetted address so DNS cannot swap it mid-request.
    CURLOPT_RESOLVE => [$p['host'] . ':' . $port . ':' . (strpos($ips[0], ':') !== false ? '[' . $ips[0] . ']' : $ips[0])],
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_USERAGENT => 'HeatherNewScreenReaderSim/1.0 (+https://heathernew.com/tools/screen-reader-demo.html)',
    CURLOPT_HTTPHEADER => ['Accept: text/html,application/xhtml+xml'],
    CURLOPT_ENCODING => '',
    CURLOPT_HEADER => false,
    CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$tooBig, $max) {
      $body .= $chunk;
      if (strlen($body) > $max) { $tooBig = true; return 0; }
      return strlen($chunk);
    },
  ]);
  curl_exec($ch);
  $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  $type = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
  $next = curl_getinfo($ch, CURLINFO_REDIRECT_URL);
  $err = curl_error($ch);
  curl_close($ch);

  if ($tooBig) fail(413, 'That page is larger than 3 MB.');
  if ($status >= 300 && $status < 400 && $next) { $url = $next; continue; }
  if ($err && !$status) fail(502, 'Could not reach that site.');
  if ($status >= 400) fail(502, "That site answered with an error ($status).");
  if ($type && stripos($type, 'html') === false) fail(415, 'That address is not an HTML page.');
  echo $body;
  exit;
}
fail(508, 'Too many redirects.');
