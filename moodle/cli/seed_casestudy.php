<?php
// Turns one existing course into a single-page case study from moodle/casestudies/<slug>.json:
// section 0 gets the intro, sections 1..n get the WHY / HOW / WHERE / WHAT blocks, and the course's
// "Cover loop" custom field gets the video URL the catalogue plays in the course's frame.
//
// It REPLACES the course's sections and deletes the activities in them (the old "Summary" video and
// "Links" URL activities from seed_projects.php). Edits made in Moodle to those sections are lost.
//
// Optional keys: "category" (creates the course there when it does not exist yet), "summary" (the
// catalogue card's text, a list of paragraphs), "image" (repository path of the course picture),
// "tags", "frame" (the wall frame's number, so it stays put when courses are added or removed), and "hide" (shortnames of courses merged into this one: hidden, not deleted).
//
// Media is not stored in Moodle: {{media}} in the JSON is replaced with --media, the site that hosts
// the files (GitHub Pages), so videos do not count against the server's outbound data.
//
// Usage (as the web server user):
//   php moodle/cli/seed_casestudy.php --moodle=/var/www/moodle --portfolio=/opt/bloomymarsh \
//       --slug=carbon-catchers [--media=https://bloomymarsh.github.io]

define('CLI_SCRIPT', true);

$opts = getopt('', ['moodle:', 'portfolio:', 'slug:', 'media:']);
if (empty($opts['moodle']) || empty($opts['portfolio']) || empty($opts['slug'])) {
    fwrite(STDERR, "Usage: php seed_casestudy.php --moodle=DIR --portfolio=DIR --slug=SLUG [--media=URL]\n");
    exit(1);
}
if (!preg_match('/^[a-z0-9-]+$/', $opts['slug'])) {
    fwrite(STDERR, "Bad slug\n");
    exit(1);
}
require(rtrim($opts['moodle'], '/') . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');

\core\session\manager::set_user(get_admin());
$media = rtrim($opts['media'] ?? 'https://bloomymarsh.github.io', '/');
$json = file_get_contents(rtrim($opts['portfolio'], '/') . "/moodle/casestudies/{$opts['slug']}.json");
$case = json_decode(str_replace('{{media}}', $media, $json), true, 512, JSON_THROW_ON_ERROR);

$imagepath = empty($case['image']) ? null : rtrim($opts['portfolio'], '/') . '/' . $case['image'];
if ($imagepath && !is_readable($imagepath)) {
    throw new moodle_exception('Course picture not found: ' . $imagepath . ' (is it in deploy/gcp/files.txt?)');
}
$course = $DB->get_record('course', ['shortname' => $case['shortname']]);
if (!$course) {
    if (empty($case['category'])) {
        throw new moodle_exception('No course ' . $case['shortname'] . ' and no "category" to create it in');
    }
    $categoryid = $DB->get_field('course_categories', 'id', ['name' => $case['category'], 'parent' => 0], IGNORE_MULTIPLE)
        ?: core_course_category::create(['name' => $case['category'], 'parent' => 0])->id;
    $course = create_course((object) ['fullname' => $case['fullname'], 'shortname' => $case['shortname'],
        'category' => $categoryid, 'format' => 'topics', 'numsections' => count($case['sections']), 'visible' => 1,
        'showgrades' => 0, 'enablecompletion' => 0, 'newsitems' => 0, 'summary' => '', 'summaryformat' => FORMAT_HTML]);
}
$context = context_course::instance($course->id);

// Guest access: anyone may look, nobody needs an account.
$guest = enrol_get_plugin('guest');
$instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'guest']);
if (!$instance) {
    $guest->add_instance($course, ['status' => ENROL_INSTANCE_ENABLED]);
} else if ($instance->status != ENROL_INSTANCE_ENABLED) {
    $guest->update_status($instance, ENROL_INSTANCE_ENABLED);
}
if (!empty($case['tags'])) {
    core_tag_tag::set_item_tags('core', 'course', $course->id, $context, $case['tags']);
}
if (!empty($case['image'])) {
    $files = get_file_storage();
    $files->delete_area_files($context->id, 'course', 'overviewfiles', 0);
    $files->create_file_from_pathname(['contextid' => $context->id, 'component' => 'course', 'filearea' => 'overviewfiles',
        'itemid' => 0, 'filepath' => '/', 'filename' => basename($case['image'])],
        $imagepath);
}
foreach ($case['hide'] ?? [] as $shortname) {
    if ($id = $DB->get_field('course', 'id', ['shortname' => $shortname])) {
        course_change_visibility($id, false);
    }
}

// The "Cover loop" and "Frame" course fields, created once in a "Portfolio" category; hidden from course listings.
$handler = \core_course\customfield\course_handler::create();
$fields = [
    'coverloop' => ['Cover loop (video URL)', 'An MP4 or WebM loop for this course\'s frame in the catalogue. Use a file hosted outside Moodle (GitHub Pages). The course image is the still fallback.'],
    'coverframe' => ['Frame', 'The number of the traced frame this course hangs in on the catalogue wall (01 to 15). Empty: the wall picks one by position.'],
];
foreach ($fields as $shortname => [$name, $description]) {
    if ($DB->record_exists('customfield_field', ['shortname' => $shortname])) {
        continue;
    }
    $categoryid = $DB->get_field('customfield_category', 'id', ['component' => 'core_course', 'area' => 'course',
        'name' => 'Portfolio']) ?: $handler->create_category('Portfolio');
    $field = \core_customfield\field_controller::create(0, (object) ['type' => 'text'],
        \core_customfield\category_controller::create($categoryid));
    $handler->save_field_configuration($field, (object) ['name' => $name, 'shortname' => $shortname,
        'description' => $description, 'descriptionformat' => FORMAT_HTML,
        'configdata' => ['required' => 0, 'uniquevalues' => 0, 'locked' => 0, 'visibility' => 0, 'defaultvalue' => '',
            'displaysize' => 60, 'maxlength' => 1333, 'ispassword' => 0, 'link' => '', 'linktarget' => '']]);
}
$handler->instance_form_save((object) ['id' => $course->id, 'customfield_coverloop' => $case['cover'] ?? '',
    'customfield_coverframe' => isset($case['frame']) ? sprintf('%02d', $case['frame']) : '']);

$update = (object) ['id' => $course->id, 'fullname' => $case['fullname'], 'format' => 'topics',
    'numsections' => count($case['sections'])];
if (!empty($case['summary'])) {
    $update->summary = implode('', array_map(fn($p) => html_writer::tag('p', s($p)), $case['summary']));
    $update->summaryformat = FORMAT_HTML;
}
update_course($update);
$course = get_course($course->id);

// Empty every section: activities and section files go, the blocks below are the whole page.
$modinfo = get_fast_modinfo($course);
foreach ($modinfo->get_cms() as $cm) {
    course_delete_module($cm->id);
}
$fs = get_file_storage();
course_create_sections_if_missing($course, range(0, count($case['sections'])));
foreach ($DB->get_records('course_sections', ['course' => $course->id], 'section DESC') as $section) {
    $fs->delete_area_files($context->id, 'course', 'section', $section->id);
    if ($section->section > count($case['sections'])) {
        course_delete_section($course, $section, true);
    }
}

$blocks = array_merge([['name' => '', 'html' => $case['intro'] ?? '']], $case['sections']);
foreach ($blocks as $i => $block) {
    $section = $DB->get_record('course_sections', ['course' => $course->id, 'section' => $i], '*', MUST_EXIST);
    course_update_section($course, $section, ['name' => $block['name'] ?: null, 'summary' => $block['html'],
        'summaryformat' => FORMAT_HTML, 'visible' => 1]);
}
rebuild_course_cache($course->id, true);
echo "Course {$course->id} ({$case['shortname']}) is now a case study with " . count($case['sections']) . " sections.\n";
