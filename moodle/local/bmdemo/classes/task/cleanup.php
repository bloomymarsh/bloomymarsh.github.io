<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmdemo\task;

/**
 * Deletes expired demo learners.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class cleanup extends \core\task\scheduled_task {
    /**
     * Task name.
     *
     * @return string
     */
    public function get_name(): string {
        return get_string('cleanup', 'local_bmdemo');
    }

    /**
     * Run it.
     */
    public function execute(): void {
        mtrace('Deleted demo learners: ' . \local_bmdemo\demo::cleanup());
    }
}
