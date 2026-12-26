<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmreact\privacy;

use core_privacy\local\metadata\collection;

/**
 * Describes the data kept. Likes and posts belong to browsers, not Moodle accounts.
 *
 * @package   local_bmreact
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
        $collection->add_database_table('local_bmreact_like', ['vhash' => 'privacy:metadata:local_bmreact_like:vhash'],
            'privacy:metadata:local_bmreact_like');
        $collection->add_database_table('local_bmreact_post', ['name' => 'privacy:metadata:local_bmreact_post:name',
            'message' => 'privacy:metadata:local_bmreact_post:message', 'vhash' => 'privacy:metadata:local_bmreact_post:vhash'],
            'privacy:metadata:local_bmreact_post');
        return $collection;
    }
}
