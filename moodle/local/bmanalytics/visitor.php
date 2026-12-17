<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Portfolio Visitor Analytics: one visitor's journey, visit by visit.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_bmanalytics\report;

$id = required_param('id', PARAM_INT);
admin_externalpage_setup('local_bmanalytics', '', null, new \core\url('/local/bmanalytics/visitor.php', ['id' => $id]));
$context = \core\context\system::instance();
require_capability('local/bmanalytics:view', $context);
$visitor = $DB->get_record('local_bma_visitor', ['id' => $id], '*', MUST_EXIST);
$str = fn($k, $a = null) => get_string($k, 'local_bmanalytics', $a);
$back = new \core\url('/local/bmanalytics/index.php');

if (optional_param('delete', 0, PARAM_BOOL) && confirm_sesskey()) {
    require_capability('local/bmanalytics:delete', $context);
    $DB->delete_records('local_bma_event', ['visitorid' => $id]);
    $DB->delete_records('local_bma_session', ['visitorid' => $id]);
    $DB->delete_records('local_bma_visitor', ['id' => $id]);
    redirect($back, $str('deleted'), null, \core\output\notification::NOTIFY_SUCCESS);
}

$PAGE->set_title($str('journey', s($visitor->name)));
$PAGE->set_heading(get_string('pluginname', 'local_bmanalytics'));
$PAGE->add_body_class('bma');
$PAGE->navbar->add(s($visitor->name));

echo $OUTPUT->header();
echo html_writer::start_div('bma-page');
echo html_writer::link($back, $str('back'), ['class' => 'bma-back']);
echo html_writer::tag('h2', $str('journey', s($visitor->name)), ['class' => 'bma-h2']);
echo html_writer::tag('p', $str('visitormeta', (object)['id' => substr($visitor->vidhash, 0, 8),
    'first' => userdate($visitor->firstseen), 'last' => userdate($visitor->lastseen)]), ['class' => 'bma-intro']);

$visits = report::timeline($id);
$n = count($visits);
foreach ($visits as $visit) {
    $s = $visit->session;
    echo html_writer::start_tag('section', ['class' => 'bma-visit']);
    echo html_writer::tag('h3', $str('visitn', (object)['n' => $n--, 'date' => userdate($s->started)]));
    echo html_writer::tag('p', $str('visitsummary', (object)['span' => report::duration($s->lastactive - $s->started),
        'active' => report::duration($s->engaged)]), ['class' => 'bma-note']);
    $items = '';
    foreach ($visit->rows as $r) {
        $what = $str('ev_' . $r->type, (object)['project' => $r->project, 'place' => $r->place]);
        $extra = array_filter([$r->detail,
            $r->active ? $str('activefor', report::duration($r->active)) : '',
            $r->scroll ? $str('scrolledto', $r->scroll) : '']);
        $items .= html_writer::tag('li',
            html_writer::tag('time', userdate($r->time, get_string('strftimetime24', 'langconfig')),
                ['datetime' => date('c', $r->time)]) .
            html_writer::span($what, 'bma-what') .
            html_writer::span($str('type_' . $r->type), 'bma-type') .
            ($extra ? html_writer::span(implode(' · ', $extra), 'bma-extra') : ''),
            ['class' => 'bma-ev bma-ev-' . $r->type]);
    }
    $items .= html_writer::tag('li', html_writer::tag('time', userdate($s->lastactive, get_string('strftimetime24', 'langconfig'))) .
        html_writer::span($str('ev_portfolio_exit'), 'bma-what') . html_writer::span($str('inferred'), 'bma-type'),
        ['class' => 'bma-ev bma-ev-exit']);
    echo html_writer::tag('ol', $items, ['class' => 'bma-timeline']);
    echo html_writer::end_tag('section');
}
if (!$visits) {
    echo html_writer::tag('p', $str('nodata'), ['class' => 'bma-empty']);
}

if (has_capability('local/bmanalytics:delete', $context)) {
    $url = new \core\url('/local/bmanalytics/visitor.php', ['id' => $id, 'delete' => 1, 'sesskey' => sesskey()]);
    echo $OUTPUT->single_button($url, $str('delete'), 'post', ['type' => 'danger',
        'confirmmessage' => $str('deleteconfirm', s($visitor->name))]);
}
echo html_writer::end_div();
echo $OUTPUT->footer();
