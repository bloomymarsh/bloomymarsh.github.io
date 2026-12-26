<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmreact;

/**
 * Likes and posts. A browser is known by a hash of its analytics cookie (or, without one, its
 * session). That only stops repeat likes and floods: it is never a credential and grants nothing.
 *
 * @package   local_bmreact
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class api {
    /** Posts one browser may make in WINDOW seconds. */
    const PERBROWSER = 3;
    /** Posts one project may receive in an hour, all browsers together. */
    const PERPROJECT = 20;
    /** Seconds for the per-browser limit. */
    const WINDOW = 600;
    /** A form sent sooner than this after it was shown is treated as a bot (seconds). */
    const MINAGE = 3;

    /**
     * This browser's hash.
     *
     * @return string
     */
    public static function vhash(): string {
        $cookie = $_COOKIE['BMVISITOR'] ?? '';
        $id = preg_match('/^[0-9a-f]{32}$/', $cookie) ? "c:$cookie" : 's:' . session_id();
        return hash('sha256', 'bmreact|' . $id);
    }

    /**
     * Number of likes.
     *
     * @param int $courseid
     * @return int
     */
    public static function likes(int $courseid): int {
        global $DB;
        return $DB->count_records('local_bmreact_like', ['courseid' => $courseid]);
    }

    /**
     * Whether this browser likes the project.
     *
     * @param int $courseid
     * @return bool
     */
    public static function liked(int $courseid): bool {
        global $DB;
        return $DB->record_exists('local_bmreact_like', ['courseid' => $courseid, 'vhash' => self::vhash()]);
    }

    /**
     * Likes the project, or takes the like back. One like per browser (unique index).
     *
     * @param int $courseid
     */
    public static function toggle_like(int $courseid): void {
        global $DB;
        $key = ['courseid' => $courseid, 'vhash' => self::vhash()];
        if ($DB->record_exists('local_bmreact_like', $key)) {
            $DB->delete_records('local_bmreact_like', $key);
            return;
        }
        try {
            $DB->insert_record('local_bmreact_like', $key + ['timecreated' => time()]);
        } catch (\dml_write_exception $e) {
            return; // A double click raced us: the unique index kept one like.
        }
    }

    /**
     * Token proving when the form was shown, tied to the session.
     *
     * @param int $courseid
     * @return string
     */
    public static function form_token(int $courseid): string {
        $t = time();
        return $t . '.' . hash_hmac('sha256', "$t|$courseid", sesskey());
    }

    /**
     * Whether the token is genuine and the form was on screen long enough to be read.
     *
     * @param string $token
     * @param int $courseid
     * @return bool
     */
    public static function token_ok(string $token, int $courseid): bool {
        [$t, $mac] = array_pad(explode('.', $token, 2), 2, '');
        $age = time() - (int) $t;
        return ctype_digit($t) && hash_equals(hash_hmac('sha256', "$t|$courseid", sesskey()), $mac)
            && $age >= self::MINAGE && $age <= DAYSECS;
    }

    /**
     * Saves a visitor's answer.
     *
     * @param int $courseid
     * @param string $message as typed
     * @param string $name empty for anonymous
     * @param string $trap the hidden field people never fill
     * @param string $token from form_token()
     * @return string 'published', 'review', or 'dropped' (silently, for bots)
     * @throws \moodle_exception with the string to show the visitor
     */
    public static function add_post(int $courseid, string $message, string $name, string $trap, string $token): string {
        global $DB;
        if ($trap !== '' || !self::token_ok($token, $courseid)) {
            return 'dropped';
        }
        $message = trim(preg_replace("/[ \t]+/", ' ', preg_replace("/\R{3,}/", "\n\n", strip_tags($message))));
        $length = \core_text::strlen($message);
        if ($length < 2 || $length > 1000) {
            throw new \moodle_exception('err_length', 'local_bmreact');
        }
        if (preg_match_all('~https?://|www\.~i', $message) > 2) {
            throw new \moodle_exception('err_links', 'local_bmreact');
        }
        $vhash = self::vhash();
        $now = time();
        if ($DB->count_records_select('local_bmreact_post', 'vhash = ? AND timecreated > ?', [$vhash, $now - self::WINDOW])
                    >= self::PERBROWSER
                || $DB->count_records_select('local_bmreact_post', 'courseid = ? AND timecreated > ?', [$courseid, $now - HOURSECS])
                    >= self::PERPROJECT) {
            throw new \moodle_exception('err_slow', 'local_bmreact');
        }
        $publish = get_config('local_bmreact', 'moderation') === 'publish';
        $DB->insert_record('local_bmreact_post', ['courseid' => $courseid, 'vhash' => $vhash,
            'name' => \core_text::substr(trim(clean_param($name, PARAM_NOTAGS)), 0, 40), 'message' => $message,
            'status' => $publish ? 1 : 0, 'timecreated' => $now]);
        return $publish ? 'published' : 'review';
    }

    /**
     * Published posts, newest first.
     *
     * @param int $courseid
     * @return \stdClass[]
     */
    public static function posts(int $courseid): array {
        global $DB;
        return array_values($DB->get_records('local_bmreact_post', ['courseid' => $courseid, 'status' => 1],
            'timecreated DESC', 'id, name, message, timecreated', 0, 100));
    }
}
