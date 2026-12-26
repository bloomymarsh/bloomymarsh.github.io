<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmreact;

use html_writer;

/**
 * The "Do you think...?" block under a case study: like button, question, answers.
 * Plain forms, so it works without JavaScript.
 *
 * @package   local_bmreact
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class widget {
    /**
     * The block for one course.
     *
     * @param \stdClass $course
     * @return string
     */
    public static function render(\stdClass $course): string {
        global $SESSION, $PAGE;
        $str = fn($k, $a = null) => get_string($k, 'local_bmreact', $a);
        $action = new \core\url('/local/bmreact/react.php');
        $hidden = fn(array $fields) => implode('', array_map(fn($k, $v) => html_writer::empty_tag('input',
            ['type' => 'hidden', 'name' => $k, 'value' => $v]), array_keys($fields), $fields));
        $base = ['course' => $course->id, 'sesskey' => sesskey()];

        $likes = api::likes($course->id);
        $liked = api::liked($course->id);
        $like = html_writer::tag('form', $hidden($base + ['action' => 'like']) .
            html_writer::tag('button', html_writer::span('♥', 'bm-heart', ['aria-hidden' => 'true']) .
                html_writer::span($liked ? $str('liked') : $str('like'), 'bm-like-label'),
                ['type' => 'submit', 'class' => 'bm-like', 'aria-pressed' => $liked ? 'true' : 'false',
                 'title' => $liked ? $str('unlike') : $str('like')]) .
            html_writer::span($likes == 1 ? $str('likes1') : $str('likes', $likes), 'bm-like-count'),
            ['method' => 'post', 'action' => $action->out(false), 'class' => 'bm-like-form']);

        $prompt = get_config('local_bmreact', 'prompt') ?: $str('defaultprompt');
        $draft = $SESSION->local_bmreact_draft ?? [];
        unset($SESSION->local_bmreact_draft);
        $doorname = function_exists('theme_bloomymarsh_visitor_name') ? (string) theme_bloomymarsh_visitor_name() : '';
        $showname = !empty($draft['showname']);
        $form = html_writer::tag('form', $hidden($base + ['action' => 'post', 'token' => api::form_token($course->id)]) .
            html_writer::label($str('message'), 'bm-message', true, ['class' => 'visually-hidden']) .
            html_writer::tag('textarea', s($draft['message'] ?? ''), ['id' => 'bm-message', 'name' => 'message',
                'rows' => 4, 'maxlength' => 1000, 'minlength' => 2, 'required' => 'required', 'placeholder' => $prompt]) .
            // Hidden from people; bots that fill every field are dropped.
            html_writer::div(html_writer::label('Website', 'bm-website') .
                html_writer::empty_tag('input', ['type' => 'text', 'id' => 'bm-website', 'name' => 'website',
                    'tabindex' => '-1', 'autocomplete' => 'off']), 'bm-trap', ['aria-hidden' => 'true']) .
            html_writer::div(
                html_writer::checkbox('showname', 1, $showname, $str('showname'), ['id' => 'bm-showname']) .
                html_writer::label($str('name'), 'bm-name', true, ['class' => 'visually-hidden']) .
                html_writer::empty_tag('input', ['type' => 'text', 'id' => 'bm-name', 'name' => 'name', 'maxlength' => 40,
                    'value' => $draft['name'] ?? $doorname, 'placeholder' => $str('name')]), 'bm-identity') .
            html_writer::tag('p', html_writer::span(s($showname && ($draft['name'] ?? '') !== '' ? $str('postas_name', $draft['name']) :
                $str('postas_anon')), '', ['id' => 'bm-postas-who', 'aria-live' => 'polite']) . ' ' . $str('postas_hint'),
                ['class' => 'bm-hint', 'id' => 'bm-postas']) .
            html_writer::tag('button', $str('post'), ['type' => 'submit', 'class' => 'bm-post']),
            ['method' => 'post', 'action' => $action->out(false), 'class' => 'bm-post-form', 'aria-describedby' => 'bm-postas']);

        $list = '';
        foreach (api::posts($course->id) as $post) {
            $list .= html_writer::tag('li',
                html_writer::tag('p', nl2br(s($post->message)), ['class' => 'bm-post-text']) .
                html_writer::tag('p', s($post->name !== '' ? $post->name : $str('anonymous')) . ' · ' .
                    userdate($post->timecreated, get_string('strftimedate', 'langconfig')), ['class' => 'bm-post-meta']));
        }
        $list = $list ? html_writer::tag('ul', $list, ['class' => 'bm-posts']) : html_writer::tag('p', $str('noposts'), ['class' => 'bm-hint']);

        $review = '';
        if (has_capability('local/bmreact:moderate', \context_system::instance())) {
            global $DB;
            $n = $DB->count_records('local_bmreact_post', ['status' => 0]);
            $review = html_writer::link(new \core\url('/local/bmreact/moderate.php'), $str('pending', $n), ['class' => 'bm-review']);
        }

        // Says, as they type, exactly how the post will be signed.
        $PAGE->requires->js_init_code('(function(anon, named) {
            var box = document.getElementById("bm-showname"), name = document.getElementById("bm-name"),
                who = document.getElementById("bm-postas-who");
            if (!box || !name || !who) { return; }
            var say = function() {
                var n = name.value.trim();
                who.textContent = box.checked && n ? named.replace("{name}", n) : anon;
            };
            box.addEventListener("change", say);
            name.addEventListener("input", say);
            say();
        })(' . json_encode($str('postas_anon')) . ', ' . json_encode($str('postas_name', '{name}')) . ');');

        return html_writer::tag('section',
            html_writer::tag('h3', $str('doyouthink'), ['class' => 'sectionname']) . $like .
            html_writer::tag('h4', s($prompt)) . $form . $list . $review,
            ['class' => 'bm-react', 'id' => 'bm-react', 'aria-label' => $str('doyouthink')]);
    }
}
