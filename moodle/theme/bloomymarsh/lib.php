<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Theme functions.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

/**
 * Boost's SCSS, then ours.
 *
 * @param theme_config $theme
 * @return string
 */
function theme_bloomymarsh_get_main_scss_content($theme) {
    global $CFG;
    return file_get_contents($CFG->dirroot . '/theme/boost/scss/preset/default.scss') . "\n" .
        file_get_contents(__DIR__ . '/scss/bloomymarsh.scss');
}

/**
 * Where the portfolio lives: the site root by default, as Moodle sits at /projects on the same domain.
 *
 * @return string
 */
function theme_bloomymarsh_portfolio_url(): string {
    return get_config('theme_bloomymarsh', 'portfoliourl') ?: '/';
}

/**
 * True for people only looking around: not logged in, or the guest account.
 *
 * @return bool
 */
function theme_bloomymarsh_is_visitor(): bool {
    return !isloggedin() || isguestuser();
}

/**
 * The name a visitor gave at the door, kept only in their session.
 *
 * @return string|null
 */
function theme_bloomymarsh_visitor_name(): ?string {
    global $SESSION;
    return $SESSION->theme_bloomymarsh_name ?? null;
}
