<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace theme_bloomymarsh\output\core;

use core_course_list_element;
use core_tag_tag;
use html_writer;

/**
 * The catalogue: every course hung on a museum wall in a hand-drawn frame.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class course_renderer extends \core_course_renderer {
    /** Number of traced frames in pix/frames. */
    const FRAMES = 15;
    /** The filter's types, in menu order; a course belongs to one when a tag contains the word. */
    const TYPES = ['game', 'curriculum', 'podcast', 'paper'];

    /**
     * Site home: the wall, then the name entrance for visitors who have not given one.
     *
     * @return string
     */
    public function frontpage() {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');

        $courses = \core_course_category::top()->get_courses(['recursive' => true, 'sort' => ['sortorder' => 1]]);
        $cards = '';
        $i = 0;
        foreach ($courses as $course) {
            if (!$course->visible && !has_capability('moodle/course:viewhiddencourses', \context_course::instance($course->id))) {
                continue;
            }
            $cards .= $this->wall_card($course, $i++);
        }

        $str = fn($k) => get_string($k, 'theme_bloomymarsh');
        $sort = html_writer::select(['' => $str('sortaz'), 'za' => $str('sortza'), 'new' => $str('sortnew'),
            'old' => $str('sortold')], 'bm-sort', '', false, ['id' => 'bm-sort', 'data-bm' => 'sort', 'class' => 'bm-select']);
        $types = ['' => $str('filterall')];
        foreach (self::TYPES as $type) {
            $types[$type] = $str('type' . $type);
        }
        $filter = html_writer::select($types, 'bm-filter', '', false,
            ['id' => 'bm-filter', 'data-bm' => 'filter', 'class' => 'bm-select']);
        $tools = html_writer::div(
            html_writer::label(get_string('sortby', 'theme_bloomymarsh'), 'bm-sort', false, ['class' => 'visually-hidden']) .
            html_writer::div($sort, 'bm-box') .
            html_writer::label(get_string('filter', 'theme_bloomymarsh'), 'bm-filter', false, ['class' => 'visually-hidden']) .
            html_writer::div($filter, 'bm-box'), 'bm-tools');

        $this->page->requires->js_init_code(self::WALL_JS);
        return html_writer::tag('section',
            html_writer::tag('h2', get_string('myportfolio', 'theme_bloomymarsh'), ['class' => 'bm-heading']) .
            $tools . html_writer::tag('ul', $cards, ['class' => 'bm-grid', 'data-bm' => 'grid']),
            ['class' => 'bm-wall']) . $this->name_door();
    }

    /**
     * One framed card.
     *
     * @param core_course_list_element $course
     * @param int $i position on the wall, picks the frame
     * @return string
     */
    protected function wall_card(core_course_list_element $course, int $i): string {
        global $CFG;
        $n = sprintf('%02d', $i % self::FRAMES + 1);
        [$w, $h] = self::frame_size($n);
        $context = \context_course::instance($course->id);
        $title = format_string($course->get_formatted_name(), true, ['context' => $context]);

        $image = '';
        foreach ($course->get_course_overviewfiles() as $file) {
            if ($file->is_valid_image()) {
                $image = \moodle_url::make_file_url("$CFG->wwwroot/pluginfile.php", '/' . $file->get_contextid() . '/' .
                    $file->get_component() . '/' . $file->get_filearea() . $file->get_filepath() . $file->get_filename())->out(false);
                break;
            }
        }
        $opening = $this->image_url("frames/frame{$n}-opening", 'theme')->out(false);
        // shortcut: a course without a picture shows the empty frame, the way the wall in the mockup does.
        $pic = $image ? html_writer::empty_tag('img', ['src' => $image, 'alt' => '', 'class' => 'bm-pic', 'loading' => 'lazy',
            'style' => "-webkit-mask-image:url('$opening');mask-image:url('$opening')"]) : '';
        $frame = html_writer::span($pic . html_writer::empty_tag('img', ['src' => $this->image_url("frames/frame{$n}", 'theme'),
            'alt' => '', 'class' => 'bm-ink', 'width' => $w, 'height' => $h]), 'bm-frame', ['style' => "--w:$w;--h:$h"]);

        $tags = array_values(array_map(fn($t) => $t->get_display_name(false), core_tag_tag::get_item_tags('core', 'course', $course->id)));
        $summary = content_to_text(file_rewrite_pluginfile_urls($course->summary, 'pluginfile.php', $context->id,
            'course', 'summary', null), $course->summaryformat);
        $summary = shorten_text(trim(preg_replace('/\s+/', ' ', $summary)), 140);

        // The filter's types come from the course's tags: a tag containing the word ("Card game",
        // "Research paper") puts the course under that type. Tags are edited in Moodle.
        $types = array_values(array_filter(self::TYPES, fn($type) => (bool) array_filter($tags,
            fn($t) => preg_match('/\\b' . $type . 's?\\b/iu', $t))));
        return html_writer::tag('li',
            html_writer::link(new \core\url('/course/view.php', ['id' => $course->id]),
                $frame . html_writer::span($title, 'bm-title'), ['class' => 'bm-card-link']) .
            ($tags ? html_writer::tag('p', s(implode(', ', $tags)), ['class' => 'bm-meta']) : '') .
            html_writer::tag('p', s($summary), ['class' => 'bm-desc']),
            ['class' => 'bm-card', 'data-title' => \core_text::strtolower($title),
                // "most recent": the course start date (Course settings), else when it was made
                'data-date' => $course->startdate ?: $course->timecreated, 'data-types' => json_encode($types)]);
    }

    /**
     * The traced frame's size, read from its SVG.
     *
     * @param string $n frame number, two digits
     * @return int[] [width, height]
     */
    protected static function frame_size(string $n): array {
        $head = file_get_contents(__DIR__ . "/../../../pix/frames/frame{$n}.svg", false, null, 0, 200);
        preg_match('/width="(\d+)" height="(\d+)"/', $head, $m);
        return [(int)$m[1], (int)$m[2]];
    }

    /**
     * What the entrance says is done with the name: depends on whether visitor analytics is installed.
     *
     * @return string
     */
    protected function door_note(): string {
        if (class_exists('\\local_bmanalytics\\tracker')) {
            return get_string('doornote', 'local_bmanalytics', \local_bmanalytics\tracker::retention_days());
        }
        return get_string('namenote', 'theme_bloomymarsh');
    }

    /**
     * The name entrance, for visitors who have not given a name yet.
     *
     * @return string
     */
    protected function name_door(): string {
        if (!theme_bloomymarsh_is_visitor() || theme_bloomymarsh_visitor_name() !== null) {
            return '';
        }
        $form = html_writer::tag('form',
            html_writer::tag('label', get_string('yourname', 'theme_bloomymarsh'), ['for' => 'bm-name', 'class' => 'bm-door-label',
                'id' => 'bm-door-title']) .
            html_writer::empty_tag('input', ['type' => 'text', 'name' => 'name', 'id' => 'bm-name', 'maxlength' => 40,
                'required' => 'required', 'autocomplete' => 'given-name', 'class' => 'bm-input', 'autofocus' => 'autofocus',
                'aria-describedby' => 'bm-door-note']) .
            html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()]) .
            html_writer::tag('button', get_string('enter', 'theme_bloomymarsh'), ['type' => 'submit', 'class' => 'bm-pill']) .
            html_writer::tag('p', $this->door_note(), ['id' => 'bm-door-note', 'class' => 'bm-door-note']),
            ['method' => 'post', 'action' => (new \core\url('/theme/bloomymarsh/enter.php'))->out(false), 'class' => 'bm-door-form']);
        return html_writer::tag('dialog', $form, ['class' => 'bm-door', 'id' => 'bm-door', 'open' => 'open',
            'aria-labelledby' => 'bm-door-title']);
    }

    /** Sort, filter, and the door as a modal; the page works without it. */
    const WALL_JS = <<<'JS'
(function() {
    var grid = document.querySelector('[data-bm=grid]');
    var sort = document.querySelector('[data-bm=sort]');
    var filter = document.querySelector('[data-bm=filter]');
    if (grid && sort && filter) {
        var cards = Array.prototype.slice.call(grid.children);
        var apply = function() {
            var by = sort.value, type = filter.value;
            cards.slice().sort(function(a, b) {
                var t = a.dataset.title.localeCompare(b.dataset.title);
                if (by === 'za') { return -t; }
                if (by === 'new') { return (b.dataset.date - a.dataset.date) || t; }
                if (by === 'old') { return (a.dataset.date - b.dataset.date) || t; }
                return t;
            }).forEach(function(c) {
                c.hidden = !!type && JSON.parse(c.dataset.types).indexOf(type) < 0;
                grid.appendChild(c);
            });
        };
        sort.addEventListener('change', apply);
        filter.addEventListener('change', apply);
        apply();
    }
    var door = document.getElementById('bm-door');
    if (door && door.showModal) {
        door.close();
        door.showModal();
    }
})();
JS;
}
