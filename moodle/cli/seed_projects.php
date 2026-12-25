<?php
// Creates (or updates) one Moodle course per portfolio project, from
// moodle/projects.json, which is generated from the portfolio's own text.
// Each course: summary + course image, a "Summary" section with the
// project's description and recording, a "Links" section with its links,
// tags for the catalogue, and guest access switched on.
//
// Each project's "category" names its course category (created when missing; Moodle's untouched
// default "Category 1" is renamed to the first one instead of being left empty).
//
// Courses that already exist are only moved into their category and order; their content is
// left alone, so edits made in Moodle survive. Pass --update to rewrite them from projects.json.
//
// Usage (as the web server user, from anywhere):
//   php moodle/cli/seed_projects.php --moodle=/path/to/moodle --portfolio=/path/to/bloomymarsh.github.io [--update]
// Prints the slug → course id mapping for js/moodle-config.js.

define('CLI_SCRIPT', true);

$opts = getopt('', ['moodle:', 'portfolio:', 'update']);
$update = isset($opts['update']);
if (empty($opts['moodle']) || empty($opts['portfolio'])) {
    fwrite(STDERR, "Usage: php seed_projects.php --moodle=DIR --portfolio=DIR\n");
    exit(1);
}
$portfolio = rtrim($opts['portfolio'], '/');
require(rtrim($opts['moodle'], '/') . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->dirroot . '/course/modlib.php');
require_once($CFG->libdir . '/resourcelib.php');

\core\session\manager::set_user(get_admin());
$projects = json_decode(file_get_contents($portfolio . '/moodle/projects.json'), true, 512, JSON_THROW_ON_ERROR);
$fs = get_file_storage();

/** The course category with this name, created when missing. */
function seed_category(string $name): core_course_category {
    global $DB;
    if ($id = $DB->get_field('course_categories', 'id', ['name' => $name, 'parent' => 0], IGNORE_MULTIPLE)) {
        return core_course_category::get($id);
    }
    $default = core_course_category::get_default();
    if ($default->name === 'Category 1') { // Moodle's own default, never renamed: reuse it
        $default->update(['name' => $name]);
        return core_course_category::get($default->id);
    }
    return core_course_category::create(['name' => $name, 'parent' => 0]);
}

/** Adds a portfolio file to a Moodle file area (cleared by the caller first). */
function seed_file(int $contextid, string $component, string $area, int $itemid, string $path): string {
    global $fs;
    $fs->create_file_from_pathname(['contextid' => $contextid, 'component' => $component, 'filearea' => $area,
        'itemid' => $itemid, 'filepath' => '/', 'filename' => basename($path)], $path);
    return basename($path);
}

$map = [];
$order = [];
foreach ($projects as $p) {
    $category = seed_category($p['category'] ?? 'Projects');
    $sort = $order[$category->id] = ($order[$category->id] ?? 0) + 1;
    $course = $DB->get_record('course', ['shortname' => $p['slug']]);
    if ($course && !$update) {
        if ($course->category != $category->id) {
            move_courses([$course->id], $category->id);
        }
        $DB->set_field('course', 'sortorder', $category->id * 10000 + $sort, ['id' => $course->id]);
        $map[$p['slug']] = (int) $course->id;
        continue;
    }
    $summary = '';
    foreach ($p['summary'] as $para) {
        $summary .= html_writer::tag('p', s($para));
    }
    $meta = html_writer::tag('p', s($p['meta']), ['class' => 'project-meta']);

    $data = (object) [
        'fullname' => $p['title'], 'shortname' => $p['slug'], 'category' => $category->id,
        'summary' => $summary . $meta, 'summaryformat' => FORMAT_HTML,
        'format' => 'topics', 'numsections' => 2, 'coursedisplay' => COURSE_DISPLAY_SINGLEPAGE,
        'visible' => 1, 'showgrades' => 0, 'enablecompletion' => 0, 'newsitems' => 0,
    ];
    if ($course) {
        $data->id = $course->id;
        update_course($data);
    } else {
        $course = create_course($data);
    }
    $course = get_course($course->id);
    $context = context_course::instance($course->id);

    core_tag_tag::set_item_tags('core', 'course', $course->id, $context, $p['tags']);
    $fs->delete_area_files($context->id, 'course', 'overviewfiles', 0);
    if (!empty($p['image'])) {
        seed_file($context->id, 'course', 'overviewfiles', 0, $portfolio . '/' . $p['image']);
    }

    // Guest access: anyone may look at the project, nobody needs an account.
    $guest = enrol_get_plugin('guest');
    $instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'guest']);
    if (!$instance) {
        $guest->add_instance($course, ['status' => ENROL_INSTANCE_ENABLED]);
    } else if ($instance->status != ENROL_INSTANCE_ENABLED) {
        $guest->update_status($instance, ENROL_INSTANCE_ENABLED);
    }

    // Section 1, "Summary": the description and, where there is one, the recording.
    $section = $DB->get_record('course_sections', ['course' => $course->id, 'section' => 1], '*', MUST_EXIST);
    $media = '';
    $fs->delete_area_files($context->id, 'course', 'section', $section->id);
    if (!empty($p['video'])) {
        $video = seed_file($context->id, 'course', 'section', $section->id, $portfolio . '/' . $p['video']);
        $poster = $p['image'] ? seed_file($context->id, 'course', 'section', $section->id, $portfolio . '/' . $p['image']) : null;
        $media = html_writer::tag('video', html_writer::empty_tag('source', ['src' => '@@PLUGINFILE@@/' . $video, 'type' => 'video/mp4']),
            ['controls' => 'controls', 'muted' => 'muted', 'loop' => 'loop', 'playsinline' => 'playsinline',
             'poster' => $poster ? '@@PLUGINFILE@@/' . $poster : null, 'class' => 'project-media']);
    }
    course_update_section($course, $section, ['name' => 'Summary', 'summary' => $media . $summary . $meta,
        'summaryformat' => FORMAT_HTML]);

    // Section 2, "Links": each of the project's links as a URL activity (replaced on every run).
    $links = $DB->get_record('course_sections', ['course' => $course->id, 'section' => 2], '*', MUST_EXIST);
    course_update_section($course, $links, ['name' => 'Links', 'summary' => '', 'summaryformat' => FORMAT_HTML,
        'visible' => $p['links'] ? 1 : 0]); // no links: no empty "Links" heading
    foreach (get_fast_modinfo($course)->get_section_info(2)->get_sequence_cm_infos() as $cm) {
        course_delete_module($cm->id);
    }
    foreach ($p['links'] as $link) {
        create_module((object) [
            'modulename' => 'url', 'course' => $course->id, 'section' => 2, 'visible' => 1,
            'name' => $link['name'], 'externalurl' => $link['url'], 'display' => RESOURCELIB_DISPLAY_NEW,
            'introeditor' => ['text' => '', 'format' => FORMAT_HTML, 'itemid' => 0],
        ]);
    }

    $DB->set_field('course', 'sortorder', $category->id * 10000 + $sort, ['id' => $course->id]);
    $map[$p['slug']] = (int) $course->id;
}
fix_course_sortorder();
echo json_encode($map, JSON_PRETTY_PRINT), "\n";
