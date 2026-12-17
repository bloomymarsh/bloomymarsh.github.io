<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Receives batched in-page events from tracker.js.
 *
 * Nothing the browser sends is trusted on its own: every event must belong to a page view the
 * server itself recorded for this visitor in the last six hours, and the project and activity
 * come from that server record, not from the request.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

define('AJAX_SCRIPT', true);
define('NO_DEBUG_DISPLAY', true);

require(__DIR__ . '/../../config.php');

$PAGE->set_context(\core\context\system::instance());
$PAGE->set_url(new \core\url('/local/bmanalytics/collect.php'));

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !confirm_sesskey()) {
    http_response_code(403);
    die;
}
$visitor = \local_bmanalytics\tracker::visitor();
$pageview = optional_param('pageview', '', PARAM_ALPHANUM);
$events = json_decode(optional_param('events', '[]', PARAM_RAW), true);
if (!$visitor || strlen($pageview) !== 16 || !is_array($events)) {
    http_response_code(204);
    die;
}
$view = $DB->get_record_select('local_bma_event',
    "pageview = ? AND visitorid = ? AND type IN ('catalogue_view', 'course_view', 'activity_view') AND timecreated > ?",
    [$pageview, $visitor->id, time() - 6 * HOURSECS]);
if (!$view) {
    http_response_code(204);
    die;
}

$sections = $cms = [];
if ($view->courseid) {
    $modinfo = get_fast_modinfo($view->courseid);
    foreach ($modinfo->get_section_info_all() as $section) {
        $sections[$section->id] = true;
    }
    $cms = $modinfo->get_cms();
}
$seen = $DB->get_records('local_bma_event', ['pageview' => $pageview], '', 'id, type, sectionid, value');
$has = function(string $type, ?int $sectionid = null, ?int $value = null) use (&$seen): bool {
    foreach ($seen as $e) {
        if ($e->type === $type && ($sectionid === null || (int)$e->sectionid === $sectionid)
                && ($value === null || (int)$e->value === $value)) {
            return true;
        }
    }
    return false;
};
// Engagement for one page view can never exceed the time since the page was served.
$engaged = 0;
foreach ($seen as $e) {
    $engaged += $e->type === 'engagement' ? (int)$e->value : 0;
}
$budget = max(0, time() - $view->timecreated + 5 - $engaged);

$base = ['pageview' => $pageview, 'courseid' => (int)$view->courseid, 'cmid' => (int)$view->cmid];
foreach (array_slice($events, 0, 40) as $in) {
    $type = is_array($in) ? ($in['t'] ?? '') : '';
    $value = (int)($in['v'] ?? 0);
    $sectionid = (int)($in['s'] ?? 0);
    $record = null;
    switch ($type) {
        case 'section_view':
            if ($view->type === 'course_view' && isset($sections[$sectionid]) && !$has('section_view', $sectionid)) {
                $record = ['sectionid' => $sectionid];
            }
            break;
        case 'scroll_depth':
            if (in_array($value, [25, 50, 75, 90, 100], true) && !$has('scroll_depth', null, $value)) {
                $record = ['value' => $value];
            }
            break;
        case 'engagement':
            $value = min($value, $budget, 900);
            if ($value > 0) {
                $budget -= $value;
                $record = ['value' => $value];
                $DB->execute('UPDATE {local_bma_session} SET engaged = engaged + ? WHERE id = ?', [$value, $view->sessionid]);
            }
            break;
        case 'course_exit':
            if ($view->type === 'course_view' && !$has('course_exit')) {
                $record = ['sectionid' => isset($sections[$sectionid]) ? $sectionid : 0];
            }
            break;
        case 'activity_view':
            // A click on a link-out resource (mod_url): only the click on our domain is known.
            $cmid = (int)($in['c'] ?? 0);
            if (isset($cms[$cmid]) && $cms[$cmid]->modname === 'url') {
                $record = ['cmid' => $cmid, 'sectionid' => (int)$cms[$cmid]->section, 'value' => 1];
            }
            break;
    }
    if ($record !== null) {
        $event = \local_bmanalytics\tracker::record($visitor, $type, array_merge($base, $record), (int)$view->sessionid);
        $seen[$event->id] = $event;
    }
}
http_response_code(204);
