<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Receives a like or a post, then goes back to the project.
 *
 * @package   local_bmreact
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');

$courseid = required_param('course', PARAM_INT);
$course = get_course($courseid);
require_course_login($course);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || $course->id == SITEID) {
    throw new moodle_exception('invalidaccess');
}
require_sesskey();
$back = new core\url('/course/view.php', ['id' => $course->id], 'bm-react');

if (required_param('action', PARAM_ALPHA) === 'like') {
    \local_bmreact\api::toggle_like($course->id);
    redirect($back);
}

$message = required_param('message', PARAM_RAW);
$name = optional_param('showname', 0, PARAM_BOOL) ? optional_param('name', '', PARAM_TEXT) : '';
try {
    $result = \local_bmreact\api::add_post($course->id, $message, $name, optional_param('website', '', PARAM_RAW),
        optional_param('token', '', PARAM_RAW));
    \core\notification::success(get_string($result === 'published' ? 'posted_published' : 'posted_review', 'local_bmreact'));
} catch (moodle_exception $e) {
    // Keep what they wrote so nothing is lost.
    $SESSION->local_bmreact_draft = ['message' => core_text::substr($message, 0, 1000), 'name' => $name,
        'showname' => $name !== ''];
    \core\notification::error($e->getMessage());
}
redirect($back);
