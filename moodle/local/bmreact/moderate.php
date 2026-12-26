<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Review visitors' posts: publish, hide or delete.
 *
 * @package   local_bmreact
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

admin_externalpage_setup('local_bmreact');
$url = new core\url('/local/bmreact/moderate.php');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && confirm_sesskey()) {
    $id = required_param('id', PARAM_INT);
    $do = required_param('do', PARAM_ALPHA);
    if ($do === 'delete') {
        $DB->delete_records('local_bmreact_post', ['id' => $id]);
    } else if (in_array($do, ['approve', 'hide'], true)) {
        $DB->set_field('local_bmreact_post', 'status', $do === 'approve' ? 1 : 2, ['id' => $id]);
    }
    redirect($url);
}

$str = fn($k) => get_string($k, 'local_bmreact');
$table = new html_table();
$table->head = [$str('project'), $str('name'), $str('message'), get_string('date'), get_string('status'), ''];
$posts = $DB->get_records_sql('SELECT p.*, c.fullname FROM {local_bmreact_post} p JOIN {course} c ON c.id = p.courseid
    ORDER BY p.status ASC, p.timecreated DESC', [], 0, 300);
foreach ($posts as $p) {
    $buttons = '';
    foreach (['approve' => $p->status != 1, 'hide' => $p->status != 2, 'delete' => true] as $do => $show) {
        if ($show) {
            $buttons .= html_writer::tag('form', html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'id', 'value' => $p->id]) .
                html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'do', 'value' => $do]) .
                html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()]) .
                html_writer::tag('button', $str($do), ['type' => 'submit',
                    'class' => 'btn btn-sm ' . ($do === 'delete' ? 'btn-outline-danger' : 'btn-outline-secondary')]),
                ['method' => 'post', 'action' => $url->out(false), 'class' => 'd-inline me-1']);
        }
    }
    $table->data[] = [
        html_writer::link(new core\url('/course/view.php', ['id' => $p->courseid], 'bm-react'), format_string($p->fullname)),
        s($p->name !== '' ? $p->name : $str('anonymous')), nl2br(s($p->message)),
        userdate($p->timecreated, get_string('strftimedatetimeshort', 'langconfig')), $str('status' . $p->status), $buttons,
    ];
}

echo $OUTPUT->header();
echo $OUTPUT->heading($str('moderate'));
echo $posts ? html_writer::table($table) : $OUTPUT->notification(get_string('nothingtodisplay'), 'info');
echo $OUTPUT->footer();
