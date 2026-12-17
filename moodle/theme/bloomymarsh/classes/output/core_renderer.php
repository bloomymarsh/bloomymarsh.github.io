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
