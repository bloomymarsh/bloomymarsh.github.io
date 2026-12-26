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
    /** The rectangular traced frames the wall cycles through (02, 06 and 10 are round and not used). */
    const FRAMES = [1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15];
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
            ['class' => 'bm-wall']);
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
        $fields = \core_course\customfield\course_handler::create()->export_instance_data_object($course->id, true);
        // The "Frame" course field pins a frame; otherwise the wall picks one by position.
        $n = sprintf('%02d', (int) ($fields->coverframe ?? 0));
        if ($n === '00' || !is_readable(__DIR__ . "/../../../pix/frames/frame{$n}.svg")) {
            $n = sprintf('%02d', self::FRAMES[$i % count(self::FRAMES)]);
        }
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
        // The "Cover loop" course field (Course settings > Portfolio): a video played in the frame, the image as its still.
        $loop = (string) ($fields->coverloop ?? '');
        // https only on an https site (no mixed content); a plain-http site is a local test copy.
        $scheme = str_starts_with($CFG->wwwroot, 'https:') ? 'https' : 'https?';
        if (preg_match('~^' . $scheme . '://[^\s"\'<>]+\.(mp4|webm)(\?[^\s"\'<>]*)?$~i', $loop)) {
            $pic = html_writer::tag('video', '', ['src' => $loop, 'poster' => $image ?: null, 'muted' => 'muted', 'loop' => 'loop',
                'playsinline' => 'playsinline', 'preload' => 'none', 'aria-hidden' => 'true', 'class' => 'bm-pic', 'data-bm' => 'loop',
                'style' => "-webkit-mask-image:url('$opening');mask-image:url('$opening')"]);
        }
        // Or a YouTube video: its player, muted and looping, over the course image. "t=" picks where it starts.
        if (preg_match('~^https://(?:www\.youtube\.com/watch\?(?:[^#]*&)?v=|youtu\.be/)([\w-]{11})(?:[?&#].*?\bt=(\d+))?~', $loop, $m)) {
            $src = 'https://www.youtube-nocookie.com/embed/' . $m[1] . '?' . http_build_query(['autoplay' => 1, 'mute' => 1,
                'loop' => 1, 'playlist' => $m[1], 'controls' => 0, 'disablekb' => 1, 'playsinline' => 1, 'rel' => 0,
                'iv_load_policy' => 3, 'start' => (int) ($m[2] ?? 0)]);
            $pic = html_writer::span($pic . html_writer::tag('iframe', '', ['src' => $src, 'title' => $title, 'loading' => 'lazy',
                'tabindex' => '-1', 'aria-hidden' => 'true', 'allow' => 'autoplay; encrypted-media',
                'referrerpolicy' => 'strict-origin-when-cross-origin']), 'bm-pic bm-yt',
                ['style' => "-webkit-mask-image:url('$opening');mask-image:url('$opening')"]);
        }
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

    /** Sort and filter; the page works without it. */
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
    // Cover loops play while on screen, unless the visitor asked for less motion; otherwise the still shows.
    var loops = document.querySelectorAll('video[data-bm=loop]');
    if (loops.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var seen = new IntersectionObserver(function(entries) {
            entries.forEach(function(e) {
                if (e.isIntersecting) { e.target.muted = true; e.target.play().catch(function() {}); } else { e.target.pause(); }
            });
        });
        loops.forEach(function(v) { seen.observe(v); });
    }
})();
JS;
}
