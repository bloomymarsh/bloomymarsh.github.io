<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * The name entrance: a visitor writes a name and comes in as Moodle's guest.
 *
 * The name is not a credential and makes no account. It is kept only in the
 * visitor's session, to greet them, and is never written to the database or logs.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');

$PAGE->set_url(new \core\url('/theme/bloomymarsh/enter.php'));
$PAGE->set_context(\core\context\system::instance());
require_sesskey();

// Back to the page the visitor was on (a course, from a portfolio "Read more"), never off this site.
$home = new \core\url(optional_param('return', '', PARAM_LOCALURL) ?: '/');
$name = core_text::substr(trim(optional_param('name', '', PARAM_TEXT)), 0, 40);
if ($name === '') {
    redirect($home, get_string('nameempty', 'theme_bloomymarsh'), null, \core\output\notification::NOTIFY_WARNING);
}

if (!isloggedin()) {
    // Same rule as the login page's "Access as a guest" button.
    if (empty($CFG->guestloginbutton) || empty($CFG->siteguest)) {
        redirect($home, get_string('noguest', 'theme_bloomymarsh'), null, \core\output\notification::NOTIFY_ERROR);
    }
    complete_user_login(get_complete_user_data('id', $CFG->siteguest));
}

// Only visitors get a door name; a real account already has its own.
if (isguestuser()) {
    $SESSION->theme_bloomymarsh_name = $name;
}
// Portfolio Visitor Analytics, when installed, starts or continues this browser's visitor record.
if (isguestuser() && class_exists('\\local_bmanalytics\\tracker')) {
    $course = optional_param('course', SITEID, PARAM_INT);
    \local_bmanalytics\tracker::entered($name, $DB->record_exists('course', ['id' => $course]) ? $course : SITEID);
}
redirect($home);
