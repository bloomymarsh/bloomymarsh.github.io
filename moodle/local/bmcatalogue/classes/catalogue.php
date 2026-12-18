<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmcatalogue;

use core_course_category;
use moodle_url;

/**
 * Builds the public list of courses.
 *
 * @package   local_bmcatalogue
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class catalogue {
    /**
     * Courses the current user may see, in Moodle's own order. Run it as a visitor who is not
     * logged in, so hidden courses and hidden categories stay out.
     *
     * @return array list of plain arrays, ready for json_encode
     */
    public static function courses(): array {
        $list = [];
        foreach (core_course_category::top()->get_courses(['recursive' => true, 'summary' => true,
                'sort' => ['sortorder' => 1]]) as $course) {
            $category = core_course_category::get($course->category, IGNORE_MISSING);
            if (!$category || !$category->is_uservisible() || !$course->visible) {
                continue;
            }
            $image = null;
            foreach ($course->get_course_overviewfiles() as $file) {
                if ($file->is_valid_image()) {
                    $image = moodle_url::make_pluginfile_url($file->get_contextid(), 'course', 'overviewfiles', null,
                        $file->get_filepath(), $file->get_filename())->out(false);
                    break;
                }
            }
            $context = \context_course::instance($course->id);
            $list[] = [
                'id' => (int)$course->id,
                'shortname' => format_string($course->shortname, true, ['context' => $context, 'escape' => false]),
                'fullname' => format_string($course->fullname, true, ['context' => $context, 'escape' => false]),
                'summary' => shorten_text(trim(content_to_text($course->summary, $course->summaryformat)), 300),
                'category' => $category->get_formatted_name(['escape' => false]),
                'image' => $image,
                'url' => (new moodle_url('/course/view.php', ['id' => $course->id]))->out(false),
            ];
        }
        return $list;
    }
}
