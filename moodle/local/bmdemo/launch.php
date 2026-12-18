<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Try a SCORM activity as a temporary demo learner: GET shows the start page, POST creates the
 * learner, signs it in and opens the activity.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

// phpcs:ignore moodle.Files.RequireLogin.Missing -- this page is how visitors get an account.
require(__DIR__ . '/../../config.php');

use local_bmdemo\demo;

$cmid = required_param('cmid', PARAM_INT);
$PAGE->set_url(new moodle_url('/local/bmdemo/launch.php', ['cmid' => $cmid]));
$PAGE->set_context(context_system::instance());
$PAGE->set_pagelayout('login');

if (!$found = demo::activity($cmid)) {
    throw new moodle_exception('notavailable', 'local_bmdemo');
}
[$cm, $course] = $found;
$activity = new moodle_url('/mod/scorm/view.php', ['id' => $cm->id]);

if (isloggedin() && !isguestuser()) {
    if (demo::is_demo_user($USER->id)) {
        demo::enrol($USER->id, $course);
    }
    redirect($activity);
}

if (optional_param('start', 0, PARAM_BOOL)) {
    require_sesskey();
    $userid = demo::create(optional_param('name', '', PARAM_NOTAGS), getremoteaddr());
    demo::enrol($userid, $course);
    complete_user_login(core_user::get_user($userid));
    redirect($activity);
}

$PAGE->set_title(format_string($cm->name));
$name = $SESSION->theme_bloomymarsh_name ?? '';
echo $OUTPUT->header();
echo $OUTPUT->heading(format_string($cm->name));
echo html_writer::tag('p', get_string('intro', 'local_bmdemo', (int)get_config('local_bmdemo', 'retentionhours')));
echo html_writer::start_tag('form', ['method' => 'post', 'action' => $PAGE->url->out(false)]);
echo html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()]);
echo html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'start', 'value' => 1]);
echo html_writer::label(get_string('displayname', 'local_bmdemo'), 'bmdemo-name', true, ['class' => 'form-label']);
echo html_writer::empty_tag('input', ['type' => 'text', 'id' => 'bmdemo-name', 'name' => 'name', 'value' => $name,
    'maxlength' => 40, 'autocomplete' => 'off', 'class' => 'form-control mb-3']);
echo html_writer::tag('button', get_string('start', 'local_bmdemo'), ['type' => 'submit', 'class' => 'btn btn-primary']);
echo html_writer::end_tag('form');
echo $OUTPUT->footer();
