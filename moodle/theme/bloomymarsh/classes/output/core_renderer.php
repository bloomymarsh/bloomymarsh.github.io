<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace theme_bloomymarsh\output;

/**
 * Small helpers the visitor-facing templates call as {{output.*}}.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class core_renderer extends \theme_boost\output\core_renderer {
    /**
     * True for people only looking around (not logged in, or the guest account).
     *
     * @return bool
     */
    public function is_visitor(): bool {
        return theme_bloomymarsh_is_visitor();
    }

    /**
     * "Hello, Name" from the name given at the door; plain text, the template escapes it.
     *
     * @return string
     */
    public function visitor_greeting(): string {
        $name = theme_bloomymarsh_visitor_name();
        return $name === null ? get_string('hellovisitor', 'theme_bloomymarsh') : get_string('hello', 'theme_bloomymarsh', $name);
    }

    /**
     * Marks visitor pages so the stylesheet can take the LMS chrome away.
     *
     * @param string|array $additionalclasses
     * @return string
     */
    public function body_attributes($additionalclasses = []) {
        if (!is_array($additionalclasses)) {
            $additionalclasses = explode(' ', $additionalclasses);
        }
        if ($this->is_visitor()) {
            $additionalclasses[] = 'bm-visitor';
            if (strpos($this->page->pagetype, 'course-view') === 0) {
                // The reference's Next button: walk the course one section at a time.
                $this->page->requires->js_init_code('(function(next) {
                    var s = [].slice.call(document.querySelectorAll(".course-section"))
                        .filter(function(e) { return e.offsetParent; });
                    s.slice(0, -1).forEach(function(e, i) {
                        var a = document.createElement("a");
                        a.className = "bm-pill bm-next";
                        a.href = "#" + s[i + 1].id;
                        a.textContent = next;
                        e.appendChild(a);
                    });
                })(' . json_encode(get_string('next', 'theme_bloomymarsh')) . ');');
            }
        }
        return parent::body_attributes($additionalclasses);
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
    public function name_door(): string {
        $type = $this->page->pagetype;
        $content = $type === 'site-index' || str_starts_with($type, 'course-view-') || preg_match('/^mod-[a-z0-9_]+-view$/', $type);
        if (!$content || !theme_bloomymarsh_is_visitor() || theme_bloomymarsh_visitor_name() !== null) {
            return '';
        }
        $form = \html_writer::tag('form',
            \html_writer::tag('label', get_string('yourname', 'theme_bloomymarsh'), ['for' => 'bm-name', 'class' => 'bm-door-label',
                'id' => 'bm-door-title']) .
            \html_writer::empty_tag('input', ['type' => 'text', 'name' => 'name', 'id' => 'bm-name', 'maxlength' => 40,
                'required' => 'required', 'autocomplete' => 'given-name', 'class' => 'bm-input', 'autofocus' => 'autofocus',
                'aria-describedby' => 'bm-door-note']) .
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()]) .
            // Back to this page after the name, and which project they landed on (for the analytics).
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'return', 'value' => $this->page->url->out(false)]) .
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'course', 'value' => $this->page->course->id]) .
            \html_writer::tag('button', get_string('enter', 'theme_bloomymarsh'), ['type' => 'submit', 'class' => 'bm-pill']) .
            \html_writer::tag('p', $this->door_note(), ['id' => 'bm-door-note', 'class' => 'bm-door-note']),
            ['method' => 'post', 'action' => (new \core\url('/theme/bloomymarsh/enter.php'))->out(false), 'class' => 'bm-door-form']);
        return \html_writer::tag('dialog', $form, ['class' => 'bm-door', 'id' => 'bm-door', 'open' => 'open',
            'aria-labelledby' => 'bm-door-title']);
    }

    /**
     * Adds the name entrance (a modal dialog) at the top of the page. (Boost prints the end-of-body
     * HTML inside its footer popover, which visitors' pages hide.)
     *
     * @return string
     */
    public function standard_top_of_body_html() {
        $door = $this->name_door();
        if ($door) {
            $this->page->requires->js_init_code('(function(d) { if (d && d.showModal) { d.close(); d.showModal(); } })' .
                '(document.getElementById("bm-door"));');
        }
        return parent::standard_top_of_body_html() . $door;
    }

    /**
     * The portfolio landing page.
     *
     * @return string
     */
    public function portfolio_url(): string {
        return theme_bloomymarsh_portfolio_url();
    }

    /**
     * The catalogue (site home).
     *
     * @return string
     */
    public function catalogue_url(): string {
        return (new \core\url('/'))->out(false);
    }
}
