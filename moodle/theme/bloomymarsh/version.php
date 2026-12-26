<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Bloomy Marsh: the portfolio's project library, a Boost child theme.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$plugin->component = 'theme_bloomymarsh';
$plugin->version   = 2026122700;
$plugin->requires  = 2026100200; // Moodle 5.3.
$plugin->maturity  = MATURITY_BETA;
$plugin->release   = '0.1';
$plugin->dependencies = ['theme_boost' => 2026100500];
