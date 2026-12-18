<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmdemo\privacy;

use core_privacy\local\metadata\collection;

/**
 * Describes the demo learner records.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class provider implements \core_privacy\local\metadata\provider {
    /**
     * Data stored by this plugin.
     *
     * @param collection $collection
     * @return collection
     */
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_bmdemo_user', [
            'iphash' => 'privacy:metadata:local_bmdemo_user:iphash',
            'timecreated' => 'privacy:metadata:local_bmdemo_user:timecreated',
            'expires' => 'privacy:metadata:local_bmdemo_user:expires',
        ], 'privacy:metadata:local_bmdemo_user');
        return $collection;
    }
}
