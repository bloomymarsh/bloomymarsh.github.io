<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Scheduled tasks for local_bmdemo.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$tasks = [
    ['classname' => '\local_bmdemo\task\cleanup', 'blocking' => 0, 'minute' => '17', 'hour' => '*',
        'day' => '*', 'month' => '*', 'dayofweek' => '*'],
];
