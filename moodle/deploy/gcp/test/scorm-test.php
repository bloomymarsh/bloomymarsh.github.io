<?php
// Temporary SCORM tracking test for the Google Cloud server. Run as www-data:
//   php scorm-test.php --moodle=/var/www/moodle create   course "SCORM tracking test" (t-scorm) with a tiny SCORM 1.2 package
//   php scorm-test.php --moodle=/var/www/moodle report   attempts, scores, grades and recorded IPs of demo learners in it
//   php scorm-test.php --moodle=/var/www/moodle delete   removes the course again (demo learners expire on their own)
define('CLI_SCRIPT', true);
$opts = getopt('', ['moodle:'], $rest);
$cmd = $argv[$rest] ?? '';
require(rtrim($opts['moodle'] ?? '/var/www/moodle', '/') . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->dirroot . '/course/modlib.php');
require_once($CFG->libdir . '/gradelib.php');
\core\session\manager::set_user(get_admin());
$course = $DB->get_record('course', ['shortname' => 't-scorm']);

if ($cmd === 'create') {
    if ($course) { echo "exists: course={$course->id}\n"; exit; }
    $course = create_course((object)['fullname' => 'SCORM tracking test', 'shortname' => 't-scorm',
        'category' => $DB->get_field_sql('SELECT MIN(id) FROM {course_categories}'), 'summary' => 'Temporary test course.']);
    $fs = get_file_storage();
    $draft = file_get_unused_draft_itemid();
    $fs->create_file_from_pathname(['contextid' => context_user::instance($USER->id)->id, 'component' => 'user',
        'filearea' => 'draft', 'itemid' => $draft, 'filepath' => '/', 'filename' => 'scorm12-test.zip'], __DIR__ . '/scorm12-test.zip');
    $m = (object)['modulename' => 'scorm', 'module' => $DB->get_field('modules', 'id', ['name' => 'scorm']),
        'course' => $course->id, 'section' => 0, 'visible' => 1, 'name' => 'Tracking test', 'intro' => '', 'introformat' => 1,
        'scormtype' => 'local', 'packagefile' => $draft, 'popup' => 0, 'width' => 100, 'height' => 500, 'grademethod' => 1,
        'maxgrade' => 100, 'maxattempt' => 0, 'whatgrade' => 0, 'updatefreq' => 0, 'skipview' => 2, 'hidebrowse' => 1,
        'displaycoursestructure' => 0, 'hidetoc' => 3, 'nav' => 0, 'displayattemptstatus' => 1, 'forcecompleted' => 0,
        'forcenewattempt' => 0, 'lastattemptlock' => 0, 'auto' => 0, 'cmidnumber' => ''];
    $info = add_moduleinfo($m, $course);
    echo "course={$course->id} cmid={$info->coursemodule}\n";
} else if ($cmd === 'report') {
    if (!$course) { echo "no test course\n"; exit; }
    $cm = get_coursemodule_from_instance('scorm', $DB->get_field('scorm', 'id', ['course' => $course->id]));
    $rows = $DB->get_records_sql("SELECT v.id, u.id AS uid, u.username, u.firstname, u.lastip, a.attempt, e.element, v.value
        FROM {scorm_scoes_value} v JOIN {scorm_element} e ON e.id = v.elementid JOIN {scorm_attempt} a ON a.id = v.attemptid
        JOIN {user} u ON u.id = a.userid WHERE a.scormid = ? AND e.element IN ('cmi.core.score.raw', 'cmi.core.lesson_status')
        ORDER BY u.id, e.element", [$cm->instance]);
    $uids = [];
    foreach ($rows as $r) { echo "$r->username $r->firstname lastip=$r->lastip attempt=$r->attempt $r->element=$r->value\n"; $uids[$r->uid] = 1; }
    if ($uids) {
        $g = grade_get_grades($course->id, 'mod', 'scorm', $cm->instance, array_keys($uids));
        foreach ($g->items[0]->grades as $uid => $gr) echo "grade user $uid = $gr->grade\n";
    }
    echo "cmid={$cm->id} demo learners on site: " . $DB->count_records('local_bmdemo_user') . "\n";
} else if ($cmd === 'delete') {
    if ($course) { delete_course($course, false); echo "deleted course {$course->id}\n"; } else { echo "no test course\n"; }
} else {
    echo "usage: php scorm-test.php --moodle=/var/www/moodle create|report|delete\n";
}
