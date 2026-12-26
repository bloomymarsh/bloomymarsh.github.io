<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmdemo;

use moodle_exception;
use stdClass;

/**
 * Creates, enrols and finds temporary demo learners.
 *
 * Each demo learner is a real Moodle account whose password is the "not cached" marker, which
 * no password matches: it can only be signed in by this plugin, right after it is created.
 * (The nologin method cannot be used: Moodle treats those accounts as suspended.)
 * Its email is a placeholder that cannot receive mail, and it is deleted when it expires.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class demo {
    /**
     * Is this account one of ours?
     *
     * @param int $userid
     * @return bool
     */
    public static function is_demo_user(int $userid): bool {
        global $DB;
        return $userid > 0 && $DB->record_exists('local_bmdemo_user', ['userid' => $userid]);
    }

    /**
     * Can a visitor try this SCORM activity? Only visible SCORM activities in visible courses.
     *
     * @param int $cmid
     * @return array [cm, course] or null
     */
    public static function activity(int $cmid): ?array {
        if (!get_config('local_bmdemo', 'enabled')) {
            return null;
        }
        $cm = get_coursemodule_from_id('scorm', $cmid, 0, false, IGNORE_MISSING);
        if (!$cm || !$cm->visible || $cm->course == SITEID) {
            return null;
        }
        $course = get_course($cm->course);
        $category = \core_course_category::get($course->category, IGNORE_MISSING, true);
        if (!$course->visible || !$category || !$category->visible) {
            return null;
        }
        return [$cm, $course];
    }

    /**
     * Create a demo learner, after checking the hourly limits.
     *
     * @param string $name display name, may be empty
     * @param string $ip visitor address, only stored as a salted hash
     * @return int new user id
     */
    public static function create(string $name, string $ip): int {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/user/lib.php');

        $now = time();
        $iphash = hash('sha256', $CFG->siteidentifier . '|' . $ip);
        $hourago = $now - HOURSECS;
        $perip = (int)get_config('local_bmdemo', 'perhour');
        $total = (int)get_config('local_bmdemo', 'perhourtotal');
        if ($DB->count_records_select('local_bmdemo_user', 'iphash = ? AND timecreated > ?', [$iphash, $hourago]) >= $perip
                || $DB->count_records_select('local_bmdemo_user', 'timecreated > ?', [$hourago]) >= $total) {
            throw new moodle_exception('busy', 'local_bmdemo');
        }

        $name = \core_text::substr(trim(clean_param($name, PARAM_NOTAGS)), 0, 40);
        $user = new stdClass();
        $user->auth = 'manual';
        $user->confirmed = 1;
        $user->mnethostid = $CFG->mnet_localhost_id;
        $user->username = 'demo-' . bin2hex(random_bytes(8));
        $user->firstname = $name !== '' ? $name : get_string('visitor', 'local_bmdemo');
        $user->lastname = '(demo)';
        // Moodle sends accounts without an email to the profile form, so use an address under the
        // reserved .invalid domain (RFC 2606): it identifies nobody and can never receive mail.
        $user->email = $user->username . '@demo.invalid';
        $user->emailstop = 1;
        $user->password = AUTH_PASSWORD_NOT_CACHED;
        $userid = user_create_user($user, false, false);

        $hours = max(1, (int)get_config('local_bmdemo', 'retentionhours'));
        $DB->insert_record('local_bmdemo_user', ['userid' => $userid, 'iphash' => $iphash, 'timecreated' => $now,
            'expires' => $now + $hours * HOURSECS]);
        return $userid;
    }

    /**
     * Enrol a demo learner as a student, until the account expires.
     *
     * @param int $userid
     * @param stdClass $course
     */
    public static function enrol(int $userid, stdClass $course): void {
        global $DB;
        $context = \context_course::instance($course->id);
        if (is_enrolled($context, $userid, '', true)) {
            return;
        }
        $plugin = enrol_get_plugin('manual');
        $instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'manual']);
        if (!$instance) {
            $instance = $DB->get_record('enrol', ['id' => $plugin->add_default_instance($course)]);
        }
        if (!$instance || $instance->status != ENROL_INSTANCE_ENABLED) {
            throw new moodle_exception('notavailable', 'local_bmdemo');
        }
        $roleid = self::roleid();
        $expires = $DB->get_field('local_bmdemo_user', 'expires', ['userid' => $userid], MUST_EXIST);
        $plugin->enrol_user($instance, $userid, $roleid, 0, $expires);
    }

    /**
     * The Demo learner role: a student who cannot list the other people in the course, so
     * visitors never see each other's names. Created the first time it is needed.
     *
     * @return int role id
     */
    public static function roleid(): int {
        global $DB;
        if ($roleid = $DB->get_field('role', 'id', ['shortname' => 'bmdemolearner'])) {
            return (int)$roleid;
        }
        $roleid = create_role(get_string('rolename', 'local_bmdemo'), 'bmdemolearner',
            get_string('roledescription', 'local_bmdemo'), 'student');
        $system = \context_system::instance();
        foreach (get_default_capabilities('student') as $capability => $permission) {
            assign_capability($capability, $permission, $roleid, $system->id);
        }
        foreach (['moodle/course:viewparticipants', 'moodle/user:viewdetails'] as $capability) {
            assign_capability($capability, CAP_PROHIBIT, $roleid, $system->id, true);
        }
        set_role_contextlevels($roleid, [CONTEXT_COURSE]);
        return $roleid;
    }

    /**
     * Delete demo learners whose time is up, with everything Moodle holds for them.
     *
     * @return int how many were deleted
     */
    public static function cleanup(): int {
        global $DB;
        $count = 0;
        foreach ($DB->get_records_select('local_bmdemo_user', 'expires < ?', [time()]) as $row) {
            if ($user = $DB->get_record('user', ['id' => $row->userid, 'deleted' => 0])) {
                // Remove the SCORM attempts too: delete_user() leaves activity data behind.
                \mod_scorm\privacy\provider::delete_data_for_user(new \core_privacy\local\request\approved_contextlist(
                    $user, 'mod_scorm', \mod_scorm\privacy\provider::get_contexts_for_userid($user->id)->get_contextids()));
                delete_user($user);
            }
            $DB->delete_records('local_bmdemo_user', ['id' => $row->id]);
            $count++;
        }
        return $count;
    }
}
