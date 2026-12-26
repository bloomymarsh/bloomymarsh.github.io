<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Portfolio Visitor Analytics: overview, charts and the visitor table.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_bmanalytics\report;
use local_bmanalytics\ui;

admin_externalpage_setup('local_bmanalytics');
require_capability('local/bmanalytics:view', \core\context\system::instance());

$report = new report();
$search = trim(optional_param('q', '', PARAM_TEXT));
$sort = optional_param('sort', 'lastseen', PARAM_ALPHA);
$dir = optional_param('dir', 'desc', PARAM_ALPHA) === 'asc' ? 'asc' : 'desc';
$page = optional_param('page', 0, PARAM_INT);
$perpage = 50;
$sortable = ['name', 'firstseen', 'lastseen', 'visits', 'projects', 'engaged'];
$sort = in_array($sort, $sortable) ? $sort : 'lastseen';

$base = new \core\url('/local/bmanalytics/index.php');
$PAGE->set_url(new \core\url($base, $report->params() + ['q' => $search, 'sort' => $sort, 'dir' => $dir]));
$PAGE->set_title(get_string('pluginname', 'local_bmanalytics'));
$PAGE->set_heading(get_string('pluginname', 'local_bmanalytics'));
$PAGE->add_body_class('bma');

$o = $report->overview();
$str = fn($k, $a = null) => get_string($k, 'local_bmanalytics', $a);
$projlink = fn($p) => html_writer::link(new \core\url('/local/bmanalytics/project.php', $report->params() + ['id' => $p->id]), $p->name);

echo $OUTPUT->header();
echo html_writer::start_div('bma-page');
echo ui::filter($report, $base);
echo html_writer::tag('p', $str('intro'), ['class' => 'bma-intro']);

echo ui::tiles([
    [$str('m_visitors'), $o->visitors, ''],
    [$str('m_visits'), $o->visits, ''],
    [$str('m_views'), $o->views, ''],
    [$str('m_returning'), $o->returning, $str('m_returning_note')],
    [$str('m_duration'), report::duration($o->avgduration), $str('inferred')],
    [$str('m_active'), report::duration($o->avgactive), $str('measured')],
    [$str('m_avgprojects'), format_float($o->avgprojects, 1), ''],
    [$str('m_mostviewed'), $o->mostviewed ? $projlink($o->mostviewed) : '–',
        $o->mostviewed ? $str('nviews', $o->mostviewed->views) : ''],
    [$str('m_mostengaged'), $o->mostengaged ? $projlink($o->mostengaged) : '–',
        $o->mostengaged ? $str('activetotal', report::duration($o->mostengaged->engaged)) : ''],
]);

$projects = $o->projects;
$byengaged = $projects;
uasort($byengaged, fn($a, $b) => $b->avgengaged <=> $a->avgengaged);
echo html_writer::start_div('bma-grid');
echo ui::figure($str('c_traffic'), ui::line($o->days, $str('c_traffic')), $str('c_traffic_cap'));
echo ui::figure($str('c_popular'), ui::bars(array_map(fn($p) => [$projlink($p), $p->views, $p->views], $projects)),
    $str('c_popular_cap'));
echo ui::figure($str('c_engagement'), ui::bars(array_map(fn($p) => [$projlink($p), $p->avgengaged,
    report::duration($p->avgengaged)], $byengaged)), $str('c_engagement_cap'));
echo ui::figure($str('c_return'), ui::bars(array_map(fn($k, $n) => [$str((string)$k === '1' ? 'onevisit' : 'nvisits', $k), $n, $n],
    array_keys($o->frequency), $o->frequency)), $str('c_return_cap'));
echo html_writer::end_div();

// Visitor table.
$rows = $report->visitors();
if ($search !== '') {
    $rows = array_filter($rows, fn($r) => core_text::strpos(core_text::strtolower($r->name), core_text::strtolower($search)) !== false
        || str_starts_with($r->shortid, core_text::strtolower($search)));
}
// shortcut: sorted and paged in PHP; move to SQL if visitors in one range reach tens of thousands.
usort($rows, function($a, $b) use ($sort, $dir) {
    $c = $sort === 'name' ? strcasecmp($a->name, $b->name) : $a->$sort <=> $b->$sort;
    return $dir === 'asc' ? $c : -$c;
});
$total = count($rows);
$rows = array_slice($rows, $page * $perpage, $perpage);

echo html_writer::tag('h2', $str('visitors'), ['id' => 'visitors', 'class' => 'bma-h2']);
echo html_writer::tag('form', html_writer::tag('label', $str('search'), ['for' => 'bma-q', 'class' => 'sr-only']) .
    html_writer::empty_tag('input', ['type' => 'search', 'name' => 'q', 'id' => 'bma-q', 'value' => $search,
        'placeholder' => $str('search')]) .
    implode('', array_map(fn($k, $v) => html_writer::empty_tag('input', ['type' => 'hidden', 'name' => $k, 'value' => $v]),
        array_keys($report->params()), $report->params())) .
    html_writer::tag('button', get_string('search'), ['type' => 'submit', 'class' => 'bma-range']),
    ['method' => 'get', 'action' => $base->out_omit_querystring() . '#visitors', 'class' => 'bma-search']);

$head = function(string $key, string $label) use ($report, $search, $sort, $dir, $base) {
    if (!$key) {
        return html_writer::tag('th', $label, ['scope' => 'col']);
    }
    $next = $sort === $key && $dir === 'desc' ? 'asc' : 'desc';
    $url = new \core\url($base, $report->params() + ['q' => $search, 'sort' => $key, 'dir' => $next]);
    $url->set_anchor('visitors');
    return html_writer::tag('th', html_writer::link($url, $label), ['scope' => 'col',
        'aria-sort' => $sort === $key ? ($dir === 'asc' ? 'ascending' : 'descending') : null]);
};
$table = html_writer::tag('thead', html_writer::tag('tr',
    $head('name', $str('t_visitor')) . $head('', $str('t_id')) . $head('', $str('t_landed')) . $head('', $str('t_courses')) .
    $head('firstseen', $str('t_first')) .
    $head('lastseen', $str('t_last')) . $head('visits', $str('t_visits')) . $head('projects', $str('t_projects')) .
    $head('engaged', $str('t_engaged')) . $head('', $str('t_lastproject')) . $head('', $str('t_lastposition'))));
$body = '';
foreach ($rows as $r) {
    $body .= html_writer::tag('tr',
        html_writer::tag('td', html_writer::link(new \core\url('/local/bmanalytics/visitor.php', ['id' => $r->visitorid]), s($r->name))) .
        html_writer::tag('td', html_writer::tag('code', $r->shortid)) .
        html_writer::tag('td', s($r->landedon ?: '–')) .
        html_writer::tag('td', s($r->projectlist ? implode(', ', $r->projectlist) : '–')) .
        html_writer::tag('td', userdate($r->firstseen, get_string('strftimedatetimeshort'))) .
        html_writer::tag('td', userdate($r->lastseen, get_string('strftimedatetimeshort'))) .
        html_writer::tag('td', $r->visits, ['class' => 'bma-num']) .
        html_writer::tag('td', $r->projects, ['class' => 'bma-num']) .
        html_writer::tag('td', report::duration($r->engaged), ['class' => 'bma-num']) .
        html_writer::tag('td', $r->lastproject ?: '–') .
        html_writer::tag('td', $r->lastposition ?: '–'));
}
if (!$rows) {
    $body = html_writer::tag('tr', html_writer::tag('td', $str('nodata'), ['colspan' => 11]));
}
echo html_writer::div(html_writer::tag('table', $table . html_writer::tag('tbody', $body), ['class' => 'bma-table']), 'bma-scroll');
echo $OUTPUT->paging_bar($total, $page, $perpage, new \core\url($base, $report->params() + ['q' => $search, 'sort' => $sort,
    'dir' => $dir]));
echo html_writer::tag('p', $str('identitynote', \local_bmanalytics\tracker::retention_days()), ['class' => 'bma-foot']);
echo html_writer::end_div();
echo $OUTPUT->footer();
