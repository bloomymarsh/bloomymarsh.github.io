<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Public course catalogue: a read-only JSON list of the courses anyone may see.
 *
 * @package   local_bmcatalogue
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$plugin->component = 'local_bmcatalogue';
$plugin->version   = 2026121800;
$plugin->requires  = 2026100200; // Moodle 5.3.
$plugin->maturity  = MATURITY_BETA;
$plugin->release   = '0.1';
