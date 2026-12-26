<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Public, read-only JSON list of visible courses, for the portfolio site.
 *
 * No login, no session cookie, no token: it only shows what a visitor who is not logged in
 * can already see in the course catalogue. Hidden courses and hidden categories never appear.
 *
 * @package   local_bmcatalogue
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

// phpcs:ignore moodle.Files.RequireLogin.Missing -- public by design; see above.
define('NO_MOODLE_COOKIES', true);
require(__DIR__ . '/../../config.php');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = preg_split('/\s+/', trim((string)get_config('local_bmcatalogue', 'allowedorigins')), -1, PREG_SPLIT_NO_EMPTY);
if ($origin !== '' && in_array($origin, $allowed, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
}
header('Vary: Origin');
header('X-Content-Type-Options: nosniff');

if (!empty($CFG->forcelogin)) {
    // The site is closed to visitors, so it has no public catalogue.
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'unavailable']);
    exit;
}

$body = json_encode(['site' => format_string($SITE->fullname, true, ['escape' => false]),
    'courses' => \local_bmcatalogue\catalogue::courses()], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
$etag = '"' . sha1($body) . '"';
// Revalidate every time: changes in Moodle show at once, and an unchanged list costs only a 304.
header('Cache-Control: no-cache');
header('ETag: ' . $etag);
if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}
header('Content-Type: application/json; charset=utf-8');
echo $body;
