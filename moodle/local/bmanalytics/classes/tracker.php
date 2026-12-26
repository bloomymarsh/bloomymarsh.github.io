<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmanalytics;

/**
 * Records what portfolio visitors do.
 *
 * A visitor is a browser that entered a name at the portfolio entrance. It is known by a random
 * cookie; only a sha256 of the cookie is stored. The cookie is an analytics identifier, never a
 * credential: it grants nothing and is never used to log anybody in.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class tracker {
    /** Name of the first-party visitor cookie. */
    const COOKIE = 'BMVISITOR';

    /** A gap longer than this starts a new visit (seconds). */
    const SESSIONGAP = 1800;

    /**
     * Whether the current request is from a portfolio visitor (not a signed-in user).
     *
     * @return bool
     */
    public static function is_visitor(): bool {
        return !isloggedin() || isguestuser();
    }

    /**
     * Days the data is kept.
     *
     * @return int
     */
    public static function retention_days(): int {
        return max(1, (int)(get_config('local_bmanalytics', 'retentiondays') ?: 180));
    }

    /**
     * The visitor cookie value, if it is well formed.
     *
     * @return string|null
     */
    protected static function cookie(): ?string {
        $value = $_COOKIE[self::COOKIE] ?? '';
        return preg_match('/^[0-9a-f]{32}$/', $value) ? $value : null;
    }

    /**
     * Sets the visitor cookie.
     *
     * @param string $value
     */
    protected static function set_cookie(string $value): void {
        global $CFG;
        if (PHPUNIT_TEST || headers_sent()) {
            $_COOKIE[self::COOKIE] = $value;
            return;
        }
        setcookie(self::COOKIE, $value, [
            'expires' => time() + self::retention_days() * DAYSECS,
            'path' => $CFG->sessioncookiepath ?: '/',
            'secure' => is_https(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::COOKIE] = $value;
    }

    /**
     * The stored visitor for this browser, or null when this browser never entered a name.
     *
     * @return \stdClass|null
     */
    public static function visitor(): ?\stdClass {
        global $DB;
        if (!self::is_visitor() || !($cookie = self::cookie())) {
            return null;
        }
        return $DB->get_record('local_bma_visitor', ['vidhash' => hash('sha256', $cookie)]) ?: null;
    }

    /**
     * Called when a visitor submits the entrance form: creates or updates the visitor and records the entry.
     *
     * @param string $name Name as typed, already cleaned with PARAM_TEXT and cut to 40 characters.
     * @param int $courseid the course page they gave their name on (where they landed); SITEID for the front page
     */
    public static function entered(string $name, int $courseid = SITEID): void {
        global $DB;
        if (!self::is_visitor()) {
            return;
        }
        $cookie = self::cookie() ?? bin2hex(random_bytes(16));
        self::set_cookie($cookie);
        $now = time();
        $hash = hash('sha256', $cookie);
        if ($visitor = $DB->get_record('local_bma_visitor', ['vidhash' => $hash])) {
            $visitor->name = $name;
            $visitor->lastseen = $now;
            $DB->update_record('local_bma_visitor', $visitor);
        } else {
            $visitor = (object)['vidhash' => $hash, 'name' => $name, 'firstseen' => $now, 'lastseen' => $now];
            $visitor->id = $DB->insert_record('local_bma_visitor', $visitor);
        }
        self::record($visitor, 'portfolio_entry', ['courseid' => $courseid == SITEID ? 0 : $courseid]);
    }

    /**
     * The visit an event at $now belongs to: the current one, or a new one after a long gap.
     *
     * @param \stdClass $visitor
     * @param int $now
     * @return \stdClass
     */
    public static function session(\stdClass $visitor, int $now): \stdClass {
        global $DB;
        $last = $DB->get_records('local_bma_session', ['visitorid' => $visitor->id], 'lastactive DESC', '*', 0, 1);
        $last = reset($last);
        if ($last && $now - $last->lastactive <= self::SESSIONGAP) {
            $last->lastactive = max($last->lastactive, $now);
            $DB->set_field('local_bma_session', 'lastactive', $last->lastactive, ['id' => $last->id]);
            return $last;
        }
        $session = (object)['visitorid' => $visitor->id, 'started' => $now, 'lastactive' => $now, 'engaged' => 0];
        $session->id = $DB->insert_record('local_bma_session', $session);
        return $session;
    }

    /**
     * Stores one event.
     *
     * @param \stdClass $visitor
     * @param string $type
     * @param array $fields courseid, sectionid, cmid, value, pageview
     * @param int|null $sessionid the visit of the page the event came from; null: the current visit
     * @return \stdClass the event
     */
    public static function record(\stdClass $visitor, string $type, array $fields = [], ?int $sessionid = null): \stdClass {
        global $DB;
        $now = time();
        if ($sessionid) {
            // In-page events stay in their page's visit, even after a long idle gap (a tab left open).
            $session = (object)['id' => $sessionid];
            $DB->execute('UPDATE {local_bma_session} SET lastactive = ? WHERE id = ? AND lastactive < ?', [$now, $sessionid, $now]);
        } else {
            $session = self::session($visitor, $now);
        }
        $event = (object)array_merge(['courseid' => 0, 'sectionid' => 0, 'cmid' => 0, 'value' => 0, 'pageview' => ''], $fields,
            ['visitorid' => $visitor->id, 'sessionid' => $session->id, 'type' => $type, 'timecreated' => $now]);
        $event->id = $DB->insert_record('local_bma_event', $event);
        if ($visitor->lastseen < $now) {
            $DB->set_field('local_bma_visitor', 'lastseen', $now, ['id' => $visitor->id]);
        }
        return $event;
    }

    /**
     * Footer hook: records the page view server-side and adds the in-page tracker.
     *
     * @param \core\hook\output\before_footer_html_generation $hook
     */
    public static function before_footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE, $DB;
        if (during_initial_install() || !($visitor = self::visitor())) {
            return;
        }
        $type = $PAGE->pagetype;
        $fields = ['pageview' => bin2hex(random_bytes(8))];
        if ($type === 'site-index') {
            $type = 'catalogue_view';
        } else if (str_starts_with($type, 'course-view-') && $PAGE->course->id != SITEID) {
            $type = 'course_view';
            $fields['courseid'] = $PAGE->course->id;
            // A revisit is a view of the same project in an earlier visit.
            $session = self::session($visitor, time());
            $fields['value'] = (int)$DB->record_exists_select('local_bma_event',
                'visitorid = ? AND courseid = ? AND type = ? AND sessionid <> ?',
                [$visitor->id, $PAGE->course->id, 'course_view', $session->id]);
        } else if (preg_match('/^mod-[a-z0-9_]+-view$/', $type) && !empty($PAGE->cm)) {
            $type = 'activity_view';
            $fields['courseid'] = $PAGE->course->id;
            $fields['cmid'] = $PAGE->cm->id;
            $fields['sectionid'] = $PAGE->cm->section;
        } else {
            return;
        }
        self::record($visitor, $type, $fields);
        $config = ['pageview' => $fields['pageview'], 'sesskey' => sesskey(),
            'url' => (new \core\url('/local/bmanalytics/collect.php'))->out(false)];
        $hook->add_html(\html_writer::tag('script', json_encode($config, JSON_HEX_TAG | JSON_HEX_AMP),
            ['type' => 'application/json', 'id' => 'bm-analytics']));
        $hook->add_html(\html_writer::tag('script', '',
            ['src' => (new \core\url('/local/bmanalytics/tracker.js', ['v' => 2026121700]))->out(false), 'defer' => 'defer']));
    }
}
