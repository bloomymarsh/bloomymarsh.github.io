<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmanalytics\privacy;

use core_privacy\local\metadata\collection;

/**
 * Describes the visitor data kept. Records belong to browsers, not Moodle accounts.
 *
 * @package   local_bmanalytics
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
        $collection->add_database_table('local_bma_visitor', ['name' => 'privacy:metadata:local_bma_visitor:name',
            'vidhash' => 'privacy:metadata:local_bma_visitor:vidhash'], 'privacy:metadata:local_bma_visitor');
        $collection->add_database_table('local_bma_session', ['started' => 'privacy:metadata:local_bma_session:started',
            'engaged' => 'privacy:metadata:local_bma_session:engaged'], 'privacy:metadata:local_bma_session');
        $collection->add_database_table('local_bma_event', ['type' => 'privacy:metadata:local_bma_event:type',
            'value' => 'privacy:metadata:local_bma_event:value', 'timecreated' => 'privacy:metadata:local_bma_event:timecreated'],
            'privacy:metadata:local_bma_event');
        return $collection;
    }
}
