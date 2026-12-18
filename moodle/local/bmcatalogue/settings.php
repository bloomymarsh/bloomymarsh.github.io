<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Settings for local_bmcatalogue.
 *
 * @package   local_bmcatalogue
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_bmcatalogue', get_string('pluginname', 'local_bmcatalogue'));
    $settings->add(new admin_setting_configtextarea('local_bmcatalogue/allowedorigins',
        get_string('allowedorigins', 'local_bmcatalogue'), get_string('allowedorigins_desc', 'local_bmcatalogue'),
        'https://bloomymarsh.github.io'));
    $ADMIN->add('localplugins', $settings);
}
