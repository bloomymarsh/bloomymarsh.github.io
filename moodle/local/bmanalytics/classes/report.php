<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmanalytics;

/**
 * Read-side queries for the Portfolio Visitor Analytics pages. Every figure comes from stored events.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class report {
    /** @var int Start of the range (inclusive, unix time). */
    public $from;
    /** @var int End of the range (exclusive, unix time). */
    public $to;
    /** @var string Range key: today, 7d, 30d, all or custom. */
    public $range;

    /**
     * Reads the date filter from the request.
     */
    public function __construct() {
        $this->range = optional_param('range', '30d', PARAM_ALPHANUM);
        $today = usergetmidnight(time());
        $this->to = time() + 1;
        switch ($this->range) {
            case 'today':
                $this->from = $today;
                break;
            case '7d':
                $this->from = $today - 6 * DAYSECS;
                break;
            case 'all':
                $this->from = 0;
                break;
            case 'custom':
                $from = self::parse_day(optional_param('from', '', PARAM_ALPHANUMEXT));
                $to = self::parse_day(optional_param('to', '', PARAM_ALPHANUMEXT));
                if ($from !== null && $to !== null && $from <= $to) {
                    $this->from = $from;
                    $this->to = self::next_day($to);
                    break;
                }
                $this->range = '30d';
                // Fall through to the default.
            default:
                $this->range = '30d';
                $this->from = $today - 29 * DAYSECS;
        }
    }

    /**
     * URL parameters that keep the current filter.
     *
     * @return array
     */
    public function params(): array {
        $p = ['range' => $this->range];
        if ($this->range === 'custom') {
            $p['from'] = self::day($this->from);
            $p['to'] = self::day($this->to - 1);
        }
        return $p;
    }

    /**
     * Events in range, optionally filtered.
     *
     * @param array $where field => value
     * @return array of stdClass
     */
    public function events(array $where = []): array {
        global $DB;
        $sql = 'timecreated >= :f AND timecreated < :t';
        $params = ['f' => $this->from, 't' => $this->to];
        foreach ($where as $field => $value) {
            $sql .= " AND $field = :$field";
            $params[$field] = $value;
        }
        return $DB->get_records_select('local_bma_event', $sql, $params, 'timecreated, id');
    }

    /**
     * Project names by course id.
     *
     * @param array $ids
     * @return array id => name
     */
    public static function courses(array $ids): array {
        global $DB;
        $ids = array_filter(array_unique($ids));
        if (!$ids) {
            return [];
        }
        return array_map(fn($c) => format_string($c->fullname), $DB->get_records_list('course', 'id', $ids, '', 'id, fullname'));
    }

    /**
     * Headline figures, per-project figures and chart series for the overview page.
     *
     * @return \stdClass
     */
    public function overview(): \stdClass {
        global $DB;
        $events = $this->events();
        $visitors = $projects = $days = [];
        $pairs = [];
        foreach ($events as $e) {
            $visitors[$e->visitorid] = true;
            if ($e->courseid) {
                $projects[$e->courseid] ??= (object)['views' => 0, 'visitors' => [], 'engaged' => 0];
                $p = $projects[$e->courseid];
                if ($e->type === 'course_view') {
                    $p->views++;
                    $p->visitors[$e->visitorid] = true;
                    $pairs[$e->visitorid . '-' . $e->courseid] = true;
                } else if ($e->type === 'engagement') {
                    $p->engaged += $e->value;
                }
            }
        }
        $sessions = $DB->get_records_select('local_bma_session', 'started >= ? AND started < ?', [$this->from, $this->to]);
        foreach ($sessions as $s) {
            $day = self::day($s->started);
            $days[$day] = ($days[$day] ?? 0) + 1;
        }
        // Visits per visitor up to the end of the range: two or more means a returning visitor.
        $counts = $visitors ? $DB->get_records_sql_menu('SELECT visitorid, COUNT(1) FROM {local_bma_session}
            WHERE started < ? GROUP BY visitorid', [$this->to]) : [];
        $counts = array_intersect_key($counts, $visitors);
        $frequency = ['1' => 0, '2' => 0, '3' => 0, '4+' => 0];
        foreach ($counts as $n) {
            $frequency[$n >= 4 ? '4+' : (string)$n]++;
        }
        $names = self::courses(array_keys($projects));
        foreach ($projects as $id => $p) {
            $p->id = $id;
            $p->name = $names[$id] ?? '#' . $id;
            $p->unique = count($p->visitors);
            $p->avgengaged = $p->unique ? $p->engaged / $p->unique : 0;
        }
        uasort($projects, fn($a, $b) => $b->views <=> $a->views);
        $byengaged = $projects;
        uasort($byengaged, fn($a, $b) => $b->engaged <=> $a->engaged);
        $nv = count($visitors);
        $durations = array_map(fn($s) => $s->lastactive - $s->started, $sessions);
        return (object)[
            'visitors' => $nv,
            'visits' => count($sessions),
            'views' => array_sum(array_map(fn($p) => $p->views, $projects)),
            'returning' => count(array_filter($counts, fn($n) => $n >= 2)),
            'avgduration' => $durations ? array_sum($durations) / count($durations) : 0,
            'avgactive' => $sessions ? array_sum(array_column($sessions, 'engaged')) / count($sessions) : 0,
            'avgprojects' => $nv ? count($pairs) / $nv : 0,
            'mostviewed' => $projects ? reset($projects) : null,
            'mostengaged' => $byengaged && reset($byengaged)->engaged > 0 ? reset($byengaged) : null,
            'projects' => $projects,
            'days' => $this->fill_days($days),
            'frequency' => $frequency,
        ];
    }

    /**
     * Every day of the range with its count, so quiet days show as zero.
     *
     * @param array $days Y-m-d => count
     * @return array
     */
    protected function fill_days(array $days): array {
        $start = $this->from ?: ($days ? self::parse_day(min(array_keys($days))) : usergetmidnight(time()));
        $out = [];
        for ($t = usergetmidnight($start); $t < $this->to && count($out) < 400; $t = self::next_day($t)) {
            $out[self::day($t)] = $days[self::day($t)] ?? 0;
        }
        return $out;
    }

    /**
     * Section titles by section id.
     *
     * @param array $ids
     * @return array id => title
     */
    public static function sections(array $ids): array {
        global $DB;
        $out = [];
        $ids = array_filter(array_unique($ids));
        foreach ($ids ? $DB->get_records_list('course_sections', 'id', $ids, '', 'id, course, section, name') : [] as $s) {
            $out[$s->id] = $s->name !== null && $s->name !== '' ? format_string($s->name)
                : get_string('sectionname', 'format_topics') . ' ' . $s->section;
        }
        return $out;
    }

    /**
     * Activity names by course-module id.
     *
     * @param array $ids
     * @return array id => name
     */
    public static function activities(array $ids): array {
        global $DB;
        $out = [];
        foreach (array_filter(array_unique($ids)) as $cmid) {
            if ($cm = get_coursemodule_from_id('', $cmid, 0, false, IGNORE_MISSING)) {
                $out[$cmid] = format_string($cm->name);
            }
        }
        return $out;
    }

    /**
     * One row per visitor active in the range.
     *
     * @return array
     */
    public function visitors(): array {
        global $DB;
        $rows = [];
        $sectionids = $courseids = [];
        foreach ($this->events() as $e) {
            $r = $rows[$e->visitorid] ??= (object)['visitorid' => $e->visitorid, 'projects' => [], 'engaged' => 0,
                'lastcourse' => 0, 'lastsection' => 0, 'visits' => [], 'landed' => null];
            $r->visits[$e->sessionid] = true;
            if ($e->type === 'portfolio_entry' && $r->landed === null) {
                $r->landed = (int)$e->courseid; // the first page they gave their name on in this range; 0 = front page
            } else if ($e->type === 'course_view') {
                $r->projects[$e->courseid] = true;
                $r->lastcourse = $e->courseid;
                $r->lastsection = 0;
            } else if ($e->type === 'engagement') {
                $r->engaged += $e->value;
            } else if (($e->type === 'section_view' || $e->type === 'course_exit') && $e->sectionid) {
                $r->lastsection = $e->sectionid;
            }
        }
        $people = $rows ? $DB->get_records_list('local_bma_visitor', 'id', array_keys($rows)) : [];
        foreach ($rows as $id => $r) {
            $v = $people[$id];
            $r->name = $v->name;
            $r->shortid = substr($v->vidhash, 0, 8);
            $r->firstseen = $v->firstseen;
            $r->lastseen = $v->lastseen;
            $r->visits = count($r->visits);
            $r->projectlist = $r->projects; // course id => true, in the order first visited
            $r->projects = count($r->projects);
            $courseids[] = $r->lastcourse;
            $courseids[] = (int)$r->landed;
            $courseids = array_merge($courseids, array_keys($r->projectlist));
            $sectionids[] = $r->lastsection;
        }
        $courses = self::courses($courseids);
        $sections = self::sections($sectionids);
        foreach ($rows as $r) {
            $r->lastproject = $courses[$r->lastcourse] ?? '';
            $r->lastposition = $sections[$r->lastsection] ?? '';
            $r->landedon = $r->landed === null ? '' : ($r->landed ? ($courses[$r->landed] ?? '') :
                get_string('frontpage', 'local_bmanalytics'));
            $r->projectlist = array_values(array_filter(array_map(fn($id) => $courses[$id] ?? '', array_keys($r->projectlist))));
        }
        return $rows;
    }

    /**
     * Figures for one project.
     *
     * @param \stdClass $course
     * @return \stdClass
     */
    public function project(\stdClass $course): \stdClass {
        global $DB;
        $events = $this->events(['courseid' => $course->id]);
        $views = 0;
        $visitors = $sessionsby = $reached = $exits = $maxscroll = $engagedby = [];
        foreach ($events as $e) {
            switch ($e->type) {
                case 'course_view':
                    $views++;
                    $visitors[$e->visitorid] = true;
                    $sessionsby[$e->visitorid][$e->sessionid] = true;
                    break;
                case 'section_view':
                    $reached[$e->sectionid][$e->visitorid] = true;
                    break;
                case 'course_exit':
                    $exits[$e->sectionid] = ($exits[$e->sectionid] ?? 0) + 1;
                    break;
                case 'scroll_depth':
                    $maxscroll[$e->pageview] = max($maxscroll[$e->pageview] ?? 0, $e->value);
                    break;
                case 'engagement':
                    $engagedby[$e->visitorid] = ($engagedby[$e->visitorid] ?? 0) + $e->value;
                    break;
            }
        }
        // The sections a visitor can read: visible ones, without an empty first section.
        $sections = [];
        foreach (get_fast_modinfo($course)->get_section_info_all() as $s) {
            if (!$s->visible || ($s->section == 0 && trim(strip_tags((string)$s->summary)) === '' && empty($s->sequence))) {
                continue;
            }
            $sections[$s->id] = (object)['id' => $s->id, 'name' => get_section_name($course, $s),
                'visitors' => count($reached[$s->id] ?? [])];
        }
        $nv = count($visitors);
        $progress = [];
        foreach (array_keys($visitors) as $vid) {
            $n = 0;
            foreach ($sections as $s) {
                $n += isset($reached[$s->id][$vid]) ? 1 : 0;
            }
            $progress[] = $sections ? $n / count($sections) : 0;
        }
        $sorted = $sections;
        uasort($sorted, fn($a, $b) => $b->visitors <=> $a->visitors);
        $last = end($sections);
        arsort($exits);
        $exitid = $exits ? array_key_first($exits) : null;
        $scroll = ['25' => 0, '50' => 0, '75' => 0, '90' => 0, '100' => 0];
        foreach ($maxscroll as $max) {
            foreach ($scroll as $mark => $n) {
                $scroll[$mark] += $max >= (int)$mark ? 1 : 0;
            }
        }
        return (object)[
            'views' => $views,
            'visitors' => $nv,
            'returning' => count(array_filter($sessionsby, fn($s) => count($s) >= 2)),
            'avgengaged' => $nv ? array_sum($engagedby) / $nv : 0,
            'avgprogress' => $progress ? array_sum($progress) / count($progress) : 0,
            'sections' => $sections,
            'most' => $sorted && reset($sorted)->visitors ? reset($sorted) : null,
            'least' => $sorted && $nv ? end($sorted) : null,
            'exit' => $exitid === null ? null : ($exitid ? ($sections[$exitid]->name ?? '') : ''),
            'exitcount' => $exitid === null ? 0 : $exits[$exitid],
            'final' => $last ? $last->visitors : 0,
            'scroll' => $scroll,
            'pageviews' => count($maxscroll),
        ];
    }

    /**
     * A visitor's whole history, grouped by visit, as readable rows.
     *
     * @param int $visitorid
     * @return array of visits, each with ->rows
     */
    public static function timeline(int $visitorid): array {
        global $DB;
        $events = $DB->get_records('local_bma_event', ['visitorid' => $visitorid], 'timecreated, id');
        $courses = self::courses(array_column($events, 'courseid'));
        $sections = self::sections(array_column($events, 'sectionid'));
        $activities = self::activities(array_column($events, 'cmid'));
        $visits = [];
        $views = [];
        foreach ($DB->get_records('local_bma_session', ['visitorid' => $visitorid], 'started') as $s) {
            $visits[$s->id] = (object)['session' => $s, 'rows' => []];
        }
        foreach ($events as $e) {
            if (!isset($visits[$e->sessionid])) {
                continue;
            }
            $row = (object)['time' => $e->timecreated, 'type' => $e->type, 'project' => $courses[$e->courseid] ??
                ($e->type === 'portfolio_entry' ? get_string('frontpage', 'local_bmanalytics') : ''),
                'place' => '', 'detail' => '', 'active' => 0, 'scroll' => 0];
            switch ($e->type) {
                case 'scroll_depth':
                    if (isset($views[$e->pageview])) {
                        $views[$e->pageview]->scroll = max($views[$e->pageview]->scroll, $e->value);
                    }
                    continue 2;
                case 'engagement':
                    if (isset($views[$e->pageview])) {
                        $views[$e->pageview]->active += $e->value;
                    }
                    continue 2;
                case 'course_view':
                    $row->detail = $e->value ? get_string('revisit', 'local_bmanalytics') : '';
                    break;
                case 'section_view':
                case 'course_exit':
                    $row->place = $sections[$e->sectionid] ?? '';
                    break;
                case 'activity_view':
                    $row->place = $activities[$e->cmid] ?? '';
                    $row->detail = $e->value ? get_string('linkout', 'local_bmanalytics') : '';
                    break;
            }
            if ($e->pageview !== '' && in_array($e->type, ['catalogue_view', 'course_view', 'activity_view'])) {
                $views[$e->pageview] = $row;
            }
            $visits[$e->sessionid]->rows[] = $row;
        }
        return array_reverse(array_filter($visits, fn($v) => $v->rows), true);
    }

    /**
     * The calendar day of a time, in the admin's time zone, as Y-m-d.
     *
     * @param int $time
     * @return string
     */
    public static function day(int $time): string {
        return userdate($time, '%Y-%m-%d', 99, false);
    }

    /**
     * Midnight of a Y-m-d day in the admin's time zone, or null when it is not a date.
     *
     * @param string $day
     * @return int|null
     */
    public static function parse_day(string $day): ?int {
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $day, $m) || !checkdate((int)$m[2], (int)$m[3], (int)$m[1])) {
            return null;
        }
        return make_timestamp((int)$m[1], (int)$m[2], (int)$m[3]);
    }

    /**
     * Midnight of the day after, in the admin's time zone (days are not always 24 hours long).
     *
     * @param int $midnight
     * @return int
     */
    public static function next_day(int $midnight): int {
        return usergetmidnight($midnight + DAYSECS + 3 * HOURSECS);
    }

    /**
     * Seconds as "4 min 05 s".
     *
     * @param float $secs
     * @return string
     */
    public static function duration(float $secs): string {
        $secs = (int)round($secs);
        if ($secs < 60) {
            return $secs . ' s';
        }
        if ($secs < HOURSECS) {
            return floor($secs / 60) . ' min ' . sprintf('%02d', $secs % 60) . ' s';
        }
        return floor($secs / HOURSECS) . ' h ' . sprintf('%02d', floor($secs % HOURSECS / 60)) . ' min';
    }
}
