<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Portfolio Visitor Analytics: how visitors move through one project.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_bmanalytics\report;
use local_bmanalytics\ui;

$id = required_param('id', PARAM_INT);
$base = new \core\url('/local/bmanalytics/project.php', ['id' => $id]);
admin_externalpage_setup('local_bmanalytics', '', null, $base);
require_capability('local/bmanalytics:view', \core\context\system::instance());
$course = get_course($id);
$report = new report();
$PAGE->set_url(new \core\url($base, $report->params()));
$name = format_string($course->fullname);
$str = fn($k, $a = null) => get_string($k, 'local_bmanalytics', $a);
$PAGE->set_title($name . ' · ' . $str('pluginname'));
$PAGE->set_heading($str('pluginname'));
$PAGE->add_body_class('bma');
$PAGE->navbar->add($name);

$p = $report->project($course);
echo $OUTPUT->header();
echo html_writer::start_div('bma-page');
echo html_writer::link(new \core\url('/local/bmanalytics/index.php', $report->params()), $str('back'), ['class' => 'bma-back']);
echo html_writer::tag('h2', $name, ['class' => 'bma-h2']);
echo ui::filter($report, $base);
echo ui::tiles([
    [$str('m_views'), $p->views, ''],
    [$str('m_visitors'), $p->visitors, ''],
    [$str('m_returning'), $p->returning, $str('p_returning_note')],
    [$str('m_avgengaged'), report::duration($p->avgengaged), $str('measured')],
    [$str('m_progress'), format_float(100 * $p->avgprogress, 0) . ' %', $str('p_progress_note')],
    [$str('m_final'), $p->final, $p->visitors ? $str('ofvisitors', $p->visitors) : ''],
    [$str('m_most'), $p->most ? $p->most->name : '–', ''],
    [$str('m_least'), $p->least ? $p->least->name : '–', ''],
    [$str('m_exit'), $p->exit === null ? '–' : ($p->exit !== '' ? $p->exit : $str('beforesections')),
        $p->exitcount ? $str('nexits', $p->exitcount) : ''],
]);
echo html_writer::start_div('bma-grid');
echo ui::figure($str('c_sections'), ui::bars(array_map(fn($s) => [s($s->name), $s->visitors,
    $p->visitors ? round(100 * $s->visitors / $p->visitors) . ' %' : '0 %'], $p->sections), max(1, $p->visitors)),
    $str('c_sections_cap'));
echo ui::figure($str('c_scroll'), ui::bars(array_map(fn($m, $n) => [$m . ' %', $n,
    $p->pageviews ? round(100 * $n / $p->pageviews) . ' %' : '0 %'], array_keys($p->scroll), $p->scroll), max(1, $p->pageviews)),
    $str('c_scroll_cap'));
echo html_writer::end_div();
echo html_writer::tag('p', $str('projectnote'), ['class' => 'bma-foot']);
echo html_writer::end_div();
echo $OUTPUT->footer();
